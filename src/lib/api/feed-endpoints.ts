/**
 * Typed wrappers for /feed and /feed/hot.
 *
 * Both wrappers go through `bccFetchAsClient` — the feed is the
 * Floor's main client-rendered surface (infinite-scroll, mutation
 * targets) so server-side prefetching isn't a contract requirement
 * yet. When SSR-hydration lands, add a `bccFetch`-based variant.
 *
 * Cursor pagination per §F3: each response carries
 * `pagination: { next_cursor, has_more }` and the next request
 * passes the same cursor back as the `cursor` query param.
 */

import type { AnonSeed } from "@/lib/api/anon-seed";
import { bccFetch, bccFetchAnonSeed, bccFetchAsClient } from "@/lib/api/client";
import type { FeedItem, FeedResponse, FeedScope } from "@/lib/api/types";

export interface FeedQueryParams {
  /** Opaque cursor from the previous page's `pagination.next_cursor`. */
  cursor?: string | null;
  /** Items per page. Server caps at 50; default 20. */
  limit?: number;
  /**
   * `/feed/hot` only (contract §4 `GET /feed/hot`, `authored_only`):
   * return only posts a person wrote (`status`, `photo`, `gif`, `review`,
   * `blog_excerpt`, `announcement`), never the items the platform writes
   * on a member's behalf (`watch_batch`, `page_claim`, `dispute_signed`).
   * Sent as `authored_only=1`; omitted (the default) the request is
   * byte-identical to the one before the flag existed. The server refuses
   * it with a cursor, so callers pass it only on a first page.
   */
  authored_only?: boolean;
}

/**
 * GET /feed/hot — the §F2 zero-follow trending feed. Anonymous-OK.
 * Used as the home-page default for unauthenticated visitors and as
 * the implicit fallback for logged-in users with no follows.
 */
export function getHotFeed(
  params: FeedQueryParams = {},
  signal?: AbortSignal
): Promise<FeedResponse> {
  const path = `feed/hot${buildQueryString(params)}`;
  return bccFetchAsClient<FeedResponse>(path, { method: "GET", signal });
}

/** The landing page's peek: a first page of posts people wrote, no cursor. */
function hotFeedPeekPath(count: number): string {
  return `feed/hot${buildQueryString({ limit: count, authored_only: true })}`;
}

/** The peek, read in the browser as whoever is signed in. */
export function getHotFeedPeek(count: number, signal?: AbortSignal): Promise<FeedResponse> {
  return bccFetchAsClient<FeedResponse>(hotFeedPeekPath(count), { method: "GET", signal });
}

/**
 * ANONYMOUS server-side read of the same peek, so the posts are in the
 * landing page's HTML. It takes no token: the answer goes into a Data Cache
 * entry every signed-out reader shares. A seed (`anon-seed.ts`): the posts,
 * with how old the shared copy is.
 */
export function getHotFeedPeekAnonSeed(count: number, revalidate: number): Promise<AnonSeed<FeedResponse>> {
  return bccFetchAnonSeed<FeedResponse>(hotFeedPeekPath(count), revalidate);
}

/**
 * GET /feed — auth-required personalized feed across the three §N6
 * scopes (for_you / following / signals). Server applies the §F1
 * ranking based on the viewer's follow graph + reputation.
 *
 * `no-store`: the server lets the browser keep an answer for 15 seconds, so
 * a read made to show a change (your own new post, a block, a reload) could
 * get the list from before it. useFeed decides when to read, so every read
 * it asks for goes to the server.
 */
export function getFeed(
  scope: FeedScope,
  params: FeedQueryParams = {},
  signal?: AbortSignal
): Promise<FeedResponse> {
  const search = paramSearch(params);
  search.set("scope", scope);
  const path = `feed?${search.toString()}`;
  return bccFetchAsClient<FeedResponse>(path, { method: "GET", signal, cache: "no-store" });
}

function tagFeedPath(tag: string, params: FeedQueryParams): string {
  const search = paramSearch(params);
  search.set("tag", tag);
  return `feed/tag?${search.toString()}`;
}

/**
 * GET /feed/tag — posts carrying a given PeepSo hashtag. Same response
 * shape as /feed (FeedResponse + cursor pagination). The `tag` carries
 * no leading "#" — callers strip it before passing.
 */
export function getTagFeed(
  tag: string,
  params: FeedQueryParams = {},
  signal?: AbortSignal
): Promise<FeedResponse> {
  return bccFetchAsClient<FeedResponse>(tagFeedPath(tag, params), { method: "GET", signal });
}

/**
 * ANONYMOUS server-side read of the same feed's first posts. It takes no
 * token: the answer goes into a Data Cache entry every signed-out reader
 * shares.
 */
export function getTagFeedAnon(tag: string, limit: number, revalidate: number): Promise<FeedResponse> {
  return bccFetch<FeedResponse>(tagFeedPath(tag, { limit }), { method: "GET", token: null, revalidate });
}

/**
 * GET /pages/:id/feed — everyday posts on one validator page, newest
 * first. Anonymous-OK; same envelope and cursor as /groups/:id/feed.
 *
 * 404 `bcc_not_found` unless the id is a published validator page, so
 * callers mount this only behind the card's `page_stream` block.
 */
export function getPageFeed(
  pageId: number,
  params: FeedQueryParams = {},
  signal?: AbortSignal
): Promise<FeedResponse> {
  const path = `pages/${pageId}/feed${buildQueryString(params)}`;
  return bccFetchAsClient<FeedResponse>(path, { method: "GET", signal });
}

/**
 * GET /feed/:id — single-item permalink read. Anonymous-OK, backs the
 * `/post/[id]` detail page + its intercepting modal. Server-safe (uses
 * `bccFetch` directly) so `generateMetadata` and the SSR page body can
 * both call it during render — same pattern as `getCardEntity`.
 *
 * 404 contract: backend returns `bcc_not_found` (status 404) when the
 * id doesn't resolve OR isn't visible to this viewer. Callers branch on
 * the BccApiError status to delegate to Next's `notFound()`.
 */
export function getFeedItemById(
  id: string,
  token: string | null,
  opts?: { signal?: AbortSignal; revalidate?: number }
): Promise<FeedItem> {
  return bccFetch<FeedItem>(`feed/${encodeURIComponent(id)}`, {
    method: "GET",
    token,
    ...(opts?.signal !== undefined ? { signal: opts.signal } : {}),
    ...(opts?.revalidate !== undefined ? { revalidate: opts.revalidate } : {}),
  });
}

/**
 * Client twin of `getFeedItemById` — reads the session bearer itself via
 * `bccFetchAsClient`. Backs `useFeedItem`, which the `/post/[id]` page
 * seeds with SSR `initialData`; this refetch path only fires when that
 * cache entry goes stale in the browser (e.g. a background revalidate),
 * so the detail view stays a live, mutation-patchable cache entry rather
 * than a frozen server prop.
 */
export function getFeedItemByIdAsClient(
  id: string,
  signal?: AbortSignal
): Promise<FeedItem> {
  return bccFetchAsClient<FeedItem>(`feed/${encodeURIComponent(id)}`, {
    method: "GET",
    ...(signal !== undefined ? { signal } : {}),
  });
}

/**
 * DELETE /feed/:id — delete a post. Own post for any signed-in viewer;
 * any post for a site admin (server-enforced — see PostsService::
 * deletePost; the `can_delete` permission on the item is UX sugar for
 * showing the menu item, never the actual gate).
 *
 * `endDispute`: as in `removeReview`, for the card of the viewer's own review.
 */
export function deleteFeedItem(
  id: string,
  { endDispute = false }: { endDispute?: boolean } = {},
): Promise<{ ok: true; feed_id: string }> {
  return bccFetchAsClient<{ ok: true; feed_id: string }>(`feed/${encodeURIComponent(id)}`, {
    method: "DELETE",
    ...(endDispute ? { body: { end_dispute: true } } : {}),
  });
}

// ─────────────────────────────────────────────────────────────────────

function paramSearch(params: FeedQueryParams): URLSearchParams {
  const search = new URLSearchParams();
  if (params.cursor !== undefined && params.cursor !== null && params.cursor !== "") {
    search.set("cursor", params.cursor);
  }
  if (params.limit !== undefined) {
    search.set("limit", String(params.limit));
  }
  if (params.authored_only === true) {
    search.set("authored_only", "1");
  }
  return search;
}

function buildQueryString(params: FeedQueryParams): string {
  const search = paramSearch(params);
  const qs = search.toString();
  return qs === "" ? "" : `?${qs}`;
}
