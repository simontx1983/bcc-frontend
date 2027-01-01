/**
 * The group lists' URLs: the one place that reads them and writes them, for
 * the server pages and the browser-side search (CommunitySearchResults)
 * alike. A plain module, so client components can import it too.
 *
 * Four lists (the owner, 2026-12-18: Explore has every group BCC creates,
 * Communities every group members make):
 *   - /communities                     member-made groups (`kind=user`), with
 *                                      the All / My communities scope;
 *   - /explore                         Explore ▸ Chain Halls (GET /halls);
 *   - /explore/validator-communities   Explore ▸ Validators Communities,
 *                                      delegator groups (`kind=validator`);
 *   - /explore/creators                Explore ▸ NFT Collections, one
 *                                      community per collection (`kind=nft`).
 *
 * Each list's URL holds its chain, name search, scope (Communities only)
 * and page. Page 1 is left off, so each list has one address. A name search
 * that holds a whole address is left off too (GroupListSearch keeps it).
 *
 * Chain Halls names those keys apart (`hall_chain`, `hall_q`, `hall_page`):
 * /explore was the validator list's address until 2026-12-18, and an old
 * validator link keeps its plain `chain`, `q` and `page`, which
 * explore/page.tsx forwards to /explore/validators. So a Halls filter never
 * looks like an old validator link.
 */

import type { Route } from "next";

import { COMMUNITY_CHAIN_CATALOG } from "@/lib/communities/chain-catalog";
import { holdsWholeAddress } from "@/lib/directory/whole-address";

export type GroupListPath =
  | "/communities"
  | "/explore"
  | "/explore/validator-communities"
  | "/explore/creators";

/** A list's own query keys for its chain, name search and page. */
export interface GroupListKeys {
  readonly chain: string;
  readonly q: string;
  readonly page: string;
}

const GROUP_LIST_KEYS: GroupListKeys = { chain: "chain", q: "q", page: "page" };
const HALL_LIST_KEYS: GroupListKeys = { chain: "hall_chain", q: "hall_q", page: "hall_page" };

export function groupListKeys(path: GroupListPath): GroupListKeys {
  return path === "/explore" ? HALL_LIST_KEYS : GROUP_LIST_KEYS;
}

export function groupListHref(
  path: GroupListPath,
  {
    chain = null,
    q = "",
    page,
    mine = false,
  }: { chain?: string | null | undefined; q?: string | undefined; page?: number | undefined; mine?: boolean | undefined } = {},
): Route {
  const keys = groupListKeys(path);
  const parts: string[] = [];
  if (mine) parts.push("mine=1");
  if (chain !== null && chain !== "") parts.push(`${keys.chain}=${encodeURIComponent(chain)}`);
  if (q !== "" && !holdsWholeAddress(q)) parts.push(`${keys.q}=${encodeURIComponent(q)}`);
  if (page !== undefined && page > 1) parts.push(`${keys.page}=${page}`);
  return (parts.length === 0 ? path : `${path}?${parts.join("&")}`) as Route;
}

/**
 * The API's limit for a name search, in characters (contract §4.7.4 /
 * §4.7: longer is a 400). The field stops typing at it, and the page cuts a
 * longer `q` from an edited link down to it, so the search runs on what the
 * field shows.
 */
export const GROUP_SEARCH_MAX_LENGTH = 100;

/** A query value as one string: the first of a repeated one. */
function single(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * The name search in a list's URL, trimmed and cut to the API's limit.
 * ⚠ Cut in characters (code points), never UTF-16 units: the API counts
 * characters, and a cut through an emoji leaves half of it, which
 * encodeURIComponent refuses (URIError) when the page builds its links.
 */
export function readGroupSearch(raw: string | string[] | undefined): string {
  const q = single(raw);
  return typeof q === "string" ? Array.from(q.trim()).slice(0, GROUP_SEARCH_MAX_LENGTH).join("") : "";
}

/** The page in a list's URL; anything that isn't a page number is page 1. */
export function readGroupPage(raw: string | string[] | undefined): number {
  const value = single(raw);
  if (typeof value !== "string") return 1;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return n;
}

/**
 * The chain in a list's URL, as an allowed slug, or null. Unknown slugs
 * collapse to null so a stale link can't bypass the dropdown — the server
 * already returns empty for unknown chains, but normalizing here keeps the
 * active-filter UI honest.
 */
export function readGroupChain(raw: string | string[] | undefined): string | null {
  const value = single(raw);
  if (typeof value !== "string" || value === "") return null;
  const match = COMMUNITY_CHAIN_CATALOG.find((opt) => opt.slug === value);
  return match !== undefined ? match.slug : null;
}

/**
 * A Hall list's chain, kept as sent: a Hall exists for every indexed chain,
 * not only the dropdown's, so an old link's unknown chain is kept (the API
 * answers empty for one it doesn't have).
 */
export function readHallChain(raw: string | string[] | undefined): string | null {
  const value = single(raw);
  return typeof value === "string" && value !== "" ? value : null;
}
