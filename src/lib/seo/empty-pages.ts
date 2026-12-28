/**
 * Public pages that are sometimes empty: they stay on the site, and stay out
 * of search until there is something on them.
 *
 * A fixed list page's robots tag and its line in /sitemaps/static.xml both
 * come from `isEmptyListPage`, so the two follow one rule. A page is empty
 * only when the server says so, in a count of exactly 0: a failed read or an
 * unknown count never hides a page. (For projects the server also says 0 when
 * it couldn't count, so that list can be left out until the next read.) It
 * comes back by itself, because the answer is read again: a list's count
 * every LIST_TOTAL_REVALIDATE_SECONDS, a hashtag's every
 * ANON_SSR_REVALIDATE_SECONDS.
 *
 * Off the indexable deployment nothing is read and nothing is added: the
 * root layout's "noindex, nofollow" stands there.
 */

import type { Metadata } from "next";

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getCardsListAnon } from "@/lib/api/cards-list-endpoints";
import { getTagFeedAnon } from "@/lib/api/feed-endpoints";
import { getGroupsDiscoveryAnon } from "@/lib/api/groups-discovery-endpoints";
import { getMembersAnon } from "@/lib/api/members-endpoints";
import { isIndexableEnvironment } from "@/lib/seo/indexing";

/**
 * A list's total only decides whether search engines may list the page. It
 * names nobody, and a list that gets its first entry can wait: an hour, or
 * at most two (see `lib/api/anon-read-cache`). Not for a hashtag, which can
 * become empty because a post was taken down.
 */
const LIST_TOTAL_REVALIDATE_SECONDS = 3600;

/** How many things each list holds for a signed-out visitor. */
const LIST_TOTALS = {
  "/explore/projects": async () =>
    (await getCardsListAnon({ kind: "project", per_page: 1 }, LIST_TOTAL_REVALIDATE_SECONDS)).pagination.total,
  "/explore/creators": async () =>
    (await getGroupsDiscoveryAnon({ kind: "nft", page_size: 1 }, LIST_TOTAL_REVALIDATE_SECONDS)).pagination.total,
  "/explore/validator-communities": async () =>
    (await getGroupsDiscoveryAnon({ kind: "validator", page_size: 1 }, LIST_TOTAL_REVALIDATE_SECONDS)).pagination.total,
  "/members/mentors": async () =>
    (await getMembersAnon({ mentors: true, perPage: 1 }, LIST_TOTAL_REVALIDATE_SECONDS)).pagination.total,
} as const satisfies Record<string, () => Promise<number>>;

export type ListPagePath = keyof typeof LIST_TOTALS;

async function answersYes(isEmpty: () => Promise<boolean>): Promise<boolean> {
  if (!isIndexableEnvironment()) return false;
  try {
    return await isEmpty();
  } catch {
    return false;
  }
}

/** True when the server says this list holds nothing. Any other fixed page is never empty. */
export function isEmptyListPage(path: string): Promise<boolean> {
  if (!Object.hasOwn(LIST_TOTALS, path)) return Promise.resolve(false);
  return answersYes(async () => (await LIST_TOTALS[path as ListPagePath]()) === 0);
}

/** True when the server has no post with this hashtag for a signed-out visitor. */
export function isEmptyTag(tag: string): Promise<boolean> {
  return answersYes(async () => {
    const { items, pagination } = await getTagFeedAnon(tag, 1, ANON_SSR_REVALIDATE_SECONDS);
    return items.length === 0 && pagination.has_more === false;
  });
}

/** Out of search results, but a crawler still follows the links on the page. */
export const EMPTY_PAGE_ROBOTS = { index: false, follow: true } as const;

/** A fixed list page's metadata, with the robots tag while the list is empty. */
export async function listPageMetadata(path: ListPagePath, metadata: Metadata): Promise<Metadata> {
  return (await isEmptyListPage(path)) ? { ...metadata, robots: EMPTY_PAGE_ROBOTS } : metadata;
}
