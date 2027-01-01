/**
 * Reads the public index (contract §4.33) for the sitemap routes (F-518).
 *
 * All or nothing per section. A section is either every path the server
 * listed or a failure: a 503, a rate limit, a network error, or a guard
 * tripping on ANY page fails the whole section, so a sitemap never ships
 * a partial list. The routes turn that into a 503, and a crawler keeps its
 * last good copy, which is the contract's rule for the client.
 *
 * A route the server doesn't have (`rest_no_route`, a backend without
 * F-518) is "not deployed": the routes answer 404, which is what the app
 * did before it had a sitemap.
 *
 * Cost: a full section is many upstream pages, so a good result is cached
 * for SITEMAP_CACHE_SECONDS in Next's Data Cache, shared across requests.
 * A failure throws inside the cache and so is never cached.
 *
 * One more section is the app's own (F-674): its fixed public pages, read
 * from STATIC_PATHS below. It leaves out a list page that is empty right now
 * (lib/seo/empty-pages, the rule that page's own robots tag follows). It never
 * reads the public index, so it costs no `sitemap_index` throttle, and a
 * failed count keeps the page in, so it is never unavailable.
 *
 * That section also lists the NFT collections whose page carries our
 * introduction (lib/communities/nft-introductions): the server's own list
 * holds open communities only, and these are closed. Here the rule is the
 * other way round: a page is listed only while a fresh and whole read of the
 * public list has it (`introducedCollectionPaths`), so a hidden one never
 * stays in because a read failed. The fixed pages don't depend on it.
 * The routes' indexable-environment gate applies to it as to the rest.
 */

import * as Sentry from "@sentry/nextjs";
import type { Route } from "next";
import { unstable_cache } from "next/cache";

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { retryAfterSeconds } from "@/lib/api/errors";
import { getGroupsDiscoveryAnonSeed } from "@/lib/api/groups-discovery-endpoints";
import { getSitemapPage, SITEMAP_SECTIONS, type SitemapSection } from "@/lib/api/sitemap-endpoints";
import { BccApiError, type GroupDiscoveryItem } from "@/lib/api/types";
import { communityPath } from "@/lib/communities/community-path";
import { nftIntroduction } from "@/lib/communities/nft-introductions";
import { LEGAL_ROUTES } from "@/lib/legal/config";
import { isEmptyListPage } from "@/lib/seo/empty-pages";
import { STAKING_CHAIN_PAGES, STAKING_CHAIN_SLUGS, stakingPagePath } from "@/lib/staking/chain-pages";

/** How long a good section (and the index probe) is reused. */
export const SITEMAP_CACHE_SECONDS = 300;

/** The app's own section: /sitemaps/static.xml. */
export const STATIC_SECTION = "static";

/**
 * The fixed public pages, as the app serves them. Not listed, on purpose:
 * /welcome (served at "/", its canonical), /search (not indexed), the
 * auth pages, and /t/{tag} (query-like, unbounded).
 */
export const STATIC_PATHS: readonly Route[] = [
  "/",
  "/for-validators",
  "/education",
  ...STAKING_CHAIN_SLUGS.map((slug) => stakingPagePath(STAKING_CHAIN_PAGES[slug])),
  "/what-is-staking",
  "/what-is-a-validator",
  "/unstaking-times",
  "/how-to-choose-a-validator",
  "/staking-risks",
  "/what-is-a-crypto-wallet",
  "/keep-your-wallet-safe",
  "/what-your-wallet-asks",
  "/which-wallet-for-which-chain",
  "/who-we-are",
  "/contact",
  "/explore",
  "/explore/validators",
  "/explore/validator-communities",
  "/explore/creators",
  "/explore/projects",
  "/communities",
  "/members",
  "/members/mentors",
  LEGAL_ROUTES.terms,
  LEGAL_ROUTES.privacy,
  LEGAL_ROUTES.cookies,
];

/** Every file the index lists: the app's own section, then the backend's. */
export const SITEMAP_FILES = [STATIC_SECTION, ...SITEMAP_SECTIONS] as const;

export type SitemapFile = (typeof SITEMAP_FILES)[number];

/** Most upstream pages one section may take; past it, fail rather than truncate. */
export const MAX_SCAN_PAGES = 200;

/** sitemaps.org: one sitemap file holds at most 50,000 URLs. */
export const MAX_URLS_PER_SITEMAP = 50_000;

export type IndexRead<T> =
  | { kind: "ok"; value: T }
  | { kind: "not_deployed" }
  | { kind: "unavailable"; retryAfterSeconds: number | null };

class NotDeployed extends Error {
  override readonly name = "NotDeployed";
}

class Unavailable extends Error {
  override readonly name = "Unavailable";
  readonly retryAfterSeconds: number | null;
  constructor(message: string, retryAfter: number | null = null) {
    super(message);
    this.retryAfterSeconds = retryAfter;
  }
}

function classify(err: unknown): Error {
  if (err instanceof BccApiError && err.code === "rest_no_route") {
    return new NotDeployed("sitemap route not on this server");
  }
  return new Unavailable("sitemap read failed", retryAfterSeconds(err));
}

/** A path the app serves: one leading slash, nothing that could leave the origin. */
function isAppPath(path: unknown): path is string {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !/[\s\\]/.test(path);
}

function report(message: string, extra: Record<string, unknown>): void {
  Sentry.captureMessage(`[sitemap] ${message}`, { level: "warning", extra });
}

async function scanSection(section: SitemapSection): Promise<string[]> {
  const paths: string[] = [];
  let after = 0;
  for (let page = 0; page < MAX_SCAN_PAGES; page++) {
    let res;
    try {
      res = await getSitemapPage(section, after);
    } catch (err) {
      throw classify(err);
    }
    for (const item of res.items) {
      if (isAppPath(item.path)) {
        paths.push(item.path);
      } else {
        report("skipped a path that is not an app path", { section, after });
      }
    }
    if (paths.length > MAX_URLS_PER_SITEMAP) {
      report("section is over one sitemap's URL limit", { section, count: paths.length });
      throw new Unavailable("section over the URL limit");
    }
    if (res.next_after === null) return paths;
    if (!Number.isInteger(res.next_after) || res.next_after <= after) {
      report("next_after did not advance", { section, after, next_after: res.next_after });
      throw new Unavailable("next_after did not advance");
    }
    after = res.next_after;
  }
  report("section scan hit the page guard", { section, pages: MAX_SCAN_PAGES });
  throw new Unavailable("section scan hit the page guard");
}

async function probe(): Promise<true> {
  try {
    await getSitemapPage("members", 0, 1);
    return true;
  } catch (err) {
    throw classify(err);
  }
}

// The section name is an argument, so it is part of the cache key.
const cachedSection = unstable_cache(scanSection, ["bcc-sitemap-section-v1"], {
  revalidate: SITEMAP_CACHE_SECONDS,
});

const cachedProbe = unstable_cache(probe, ["bcc-sitemap-probe-v1"], {
  revalidate: SITEMAP_CACHE_SECONDS,
});

async function settle<T>(read: () => Promise<T>): Promise<IndexRead<T>> {
  try {
    return { kind: "ok", value: await read() };
  } catch (err) {
    if (err instanceof NotDeployed) return { kind: "not_deployed" };
    if (err instanceof Unavailable) return { kind: "unavailable", retryAfterSeconds: err.retryAfterSeconds };
    return { kind: "unavailable", retryAfterSeconds: null };
  }
}

/** The server's cap on a list page, and the pages its 500 newest groups fill (groups-discovery-endpoints). */
const GROUP_LIST_PAGE_SIZE = 50;
const GROUP_LIST_MAX_PAGES = 10;

/**
 * Every public NFT collection, or an error: one page read while the list
 * fits on it. The list is whole when it holds as many different groups as
 * the server counts. A copy older than SITEMAP_CACHE_SECONDS is a failed
 * read: the shared cache only serves one that old while the API is not
 * answering.
 */
async function publicNftCollections(): Promise<GroupDiscoveryItem[]> {
  const found = new Map<number, GroupDiscoveryItem>();
  for (let page = 1; page <= GROUP_LIST_MAX_PAGES; page++) {
    const { data, ageMs } = await getGroupsDiscoveryAnonSeed(
      { kind: "nft", page, page_size: GROUP_LIST_PAGE_SIZE },
      ANON_SSR_REVALIDATE_SECONDS,
    );
    if (ageMs > SITEMAP_CACHE_SECONDS * 1000) throw new Unavailable("the saved copy is too old");
    for (const item of data.items) found.set(item.group_id, item);
    if (found.size === data.pagination.total) return [...found.values()];
    if (data.items.length < GROUP_LIST_PAGE_SIZE) break;
  }
  throw new Unavailable("the list is not whole");
}

/** The pages of the NFT collections that carry our introduction; none when the list can't be trusted. */
async function introducedCollectionPaths(): Promise<string[]> {
  try {
    return (await publicNftCollections())
      .filter((item) => item.privacy !== "secret" && nftIntroduction({ ...item, id: item.group_id }) !== null)
      .map((item) => communityPath(item.slug));
  } catch (err) {
    report("left out the NFT collections", { reason: err instanceof Unavailable ? err.message : "the read failed" });
    return [];
  }
}

/** The fixed pages that have something on them, then the NFT collections with an introduction. */
async function staticPaths(): Promise<string[]> {
  const [empty, collections] = await Promise.all([
    Promise.all(STATIC_PATHS.map((path) => isEmptyListPage(path))),
    introducedCollectionPaths(),
  ]);
  return [...STATIC_PATHS.filter((_path, i) => empty[i] !== true), ...collections];
}

/** Every path in one section, or why there is none to give. */
export function readSection(section: SitemapFile): Promise<IndexRead<string[]>> {
  if (section === STATIC_SECTION) return settle(staticPaths);
  return settle(() => cachedSection(section));
}

/** Whether this backend serves the public index at all (one cheap page). */
export function probeIndex(): Promise<IndexRead<true>> {
  return settle(() => cachedProbe());
}
