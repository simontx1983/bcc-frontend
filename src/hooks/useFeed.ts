"use client";

/**
 * useFeed / useHotFeed — cursor-paginated feed hooks.
 *
 * Built on TanStack `useInfiniteQuery` so "load more" is a single
 * `fetchNextPage()` call, and React Query handles dedup + cache
 * coherence across pages.
 *
 * Backend cursor contract (§F3, locked):
 *   pagination: { next_cursor: string | null, has_more: boolean }
 *
 * `getNextPageParam` returns the cursor when `has_more` is true, or
 * `undefined` when exhausted (TanStack's signal to stop offering
 * a next page).
 *
 * Stale time aligns to the server's `Cache-Control: max-age=15 / 60`:
 * the hot feed (ranked, time-sensitive, max-age=15) stays at 30s, while
 * the tag feeds (max-age=60) use 60s; the home tabs keep theirs longer, see
 * useFeed. Feeds
 * carry no `refetchInterval`, so staleTime only governs refetch on
 * remount/navigation — a longer window cuts redundant back-nav fetches
 * without making anything feel stale.
 */

import { useEffect } from "react";

import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from "@tanstack/react-query";

import { anonSeedQueryOptions, type AnonSeed } from "@/lib/api/anon-seed";
import {
  getFeed,
  getFeedItemByIdAsClient,
  getHotFeed,
  getHotFeedPeek,
  getPageFeed,
  getTagFeed,
  type FeedQueryParams,
} from "@/lib/api/feed-endpoints";
import { isArticleSummary } from "@/lib/blog/article-body";
import type { BccApiError, FeedItem, FeedResponse, FeedScope } from "@/lib/api/types";

const PAGE_SIZE = 20;

/** Root keys — exported so other code can invalidate the namespace. */
export const FEED_QUERY_KEY_ROOT = ["feed"] as const;
export const HOT_FEED_QUERY_KEY = ["feed", "hot"] as const;

/**
 * Single-item cache key — the `/post/[id]` detail view's reactive slot.
 * Separate namespace from `["feed", …]` so it isn't swept by feed
 * invalidations; the stoke/reaction cache helpers patch it explicitly
 * (see useFeedCache) so the detail view's rail stays in sync with the
 * feed row.
 */
export const FEED_ITEM_QUERY_KEY_ROOT = ["feedItem"] as const;
export const FEED_ITEM_QUERY_KEY = (id: string) => [...FEED_ITEM_QUERY_KEY_ROOT, id] as const;

/**
 * useFeedItem — reactive read of one post for the permalink detail view.
 *
 * The `/post/[id]` server page fetches the item and passes it as
 * `initialData`, so this renders instantly with no client fetch and no
 * loading flash. Its real job is to give the detail view a React Query
 * cache entry that mutations (Stoke, comments) can patch — the old
 * static server prop couldn't reflect a toggle, which is why the rail
 * looked dead in the detail view. `staleTime` keeps the SSR snapshot
 * authoritative for a minute rather than refetching on mount.
 *
 * `initialData` is ignored when the entry already exists. For an article
 * that entry can hold the summary only, so an article handed in with its
 * text puts that body into the entry. Only the body: a Stoke made
 * meanwhile stays, and the entry keeps its age.
 */
export function useFeedItem(id: string, initialData: FeedItem) {
  const queryClient = useQueryClient();
  const query = useQuery<FeedItem, BccApiError>({
    queryKey: FEED_ITEM_QUERY_KEY(id),
    queryFn: ({ signal }) => getFeedItemByIdAsClient(id, signal),
    initialData,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (isArticleSummary(initialData)) return;
    const key = FEED_ITEM_QUERY_KEY(id);
    const held = queryClient.getQueryState<FeedItem>(key);
    if (held?.data === undefined || !isArticleSummary(held.data)) return;
    queryClient.setQueryData<FeedItem>(
      key,
      { ...held.data, body: initialData.body },
      { updatedAt: held.dataUpdatedAt },
    );
  }, [id, initialData, queryClient]);

  return query;
}

/**
 * The permalink's recovery read: the cache slot for the viewer's Retry
 * after the SERVER render of `/post/[id]` or `/u/[handle]/post/[shortcode]`
 * answered 503 `bcc_unavailable` (F-275, contract "Feed read failure").
 *
 * Keyed on the ROUTE id, not FEED_ITEM_QUERY_KEY: that id may be a
 * shortcode, and the item's own `id` is not known until a read succeeds.
 * PostDetail seeds the real detail entry from the result, exactly as it
 * does from the server page's item.
 */
export const FEED_ITEM_RECOVERY_QUERY_KEY = (routeId: string) =>
  ["feedItem", "recovery", routeId] as const;

/**
 * useFeedItemRecovery — the viewer's own retry of a permalink read the
 * server could not make.
 *
 *   - `enabled: false`: the server render already made the first attempt,
 *     so mounting the failure state must not fire a second read by itself.
 *     The Retry control is the only trigger (`refetch()` runs a disabled
 *     query).
 *   - `retry: false`: that press IS the retry. One press, one read.
 */
export function useFeedItemRecovery(routeId: string) {
  return useQuery<FeedItem, BccApiError>({
    queryKey: FEED_ITEM_RECOVERY_QUERY_KEY(routeId),
    queryFn: ({ signal }) => getFeedItemByIdAsClient(routeId, signal),
    enabled: false,
    retry: false,
  });
}

export function useHotFeed() {
  return useInfiniteQuery<
    FeedResponse,
    BccApiError,
    InfiniteData<FeedResponse>,
    QueryKey,
    string | null
  >({
    queryKey: HOT_FEED_QUERY_KEY,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      getHotFeed(buildParams(pageParam), signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.has_more ? lastPage.pagination.next_cursor : undefined,
    staleTime: 30_000,
  });
}

/** Distinct from HOT_FEED_QUERY_KEY — a 3-item peek is a different
 * shape/cache lifetime than the paginated feed and shouldn't collide
 * with (or get invalidated alongside) it. */
export const HOT_FEED_PEEK_QUERY_KEY = ["feed", "hot", "peek"] as const;

/** The peek as the server read it, with how old the shared copy is
 * (`lib/api/anon-seed`), so staleness is counted from the read and not from
 * when the page opened. */
export type HotFeedPeekSeed = AnonSeed<FeedResponse>;

/**
 * useHotFeedPeek — the guest landing page's bounded "on the floor now"
 * section (handover Item 1). A plain `useQuery` (not `useInfiniteQuery`)
 * for a small fixed slice — `useHotFeed` always pages at PAGE_SIZE=20
 * with cursor pagination, which is the wrong shape for 3 static cards
 * with no load-more.
 *
 * Posts people WROTE, only (`authored_only`, contract §4 `GET /feed/hot`):
 * the server's allowlist keeps "Started watching N cards" and the other
 * platform-written items off a surface headed "right now" (credibility
 * audit 2026-12-03, #1). The flag shipped server-side without a caller,
 * so the strip went on showing them (second pass 2026-12-08, #3). The
 * paginated hot feed (`useHotFeed`) keeps its full shape: there the
 * automatic items are part of the stream.
 *
 * The authored page can come back short, or empty — the server filters a
 * candidate page and does not read more — and `LandingFloorPeek` omits
 * the section when it is empty rather than padding it.
 *
 * `seed` is the server's read for a signed-out visitor: the posts render in
 * the HTML and the browser doesn't ask again until they are stale. Without
 * it the hook loads in the browser, as it always did.
 */
export function useHotFeedPeek(count: number, seed?: HotFeedPeekSeed) {
  return useQuery<FeedResponse, BccApiError>({
    queryKey: [...HOT_FEED_PEEK_QUERY_KEY, count],
    queryFn: ({ signal }) => getHotFeedPeek(count, signal),
    staleTime: 30_000,
    ...anonSeedQueryOptions(seed),
  });
}

export function useFeed(scope: FeedScope) {
  return useInfiniteQuery<
    FeedResponse,
    BccApiError,
    InfiniteData<FeedResponse>,
    QueryKey,
    string | null
  >({
    queryKey: [...FEED_QUERY_KEY_ROOT, scope],
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      getFeed(scope, buildParams(pageParam), signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.has_more ? lastPage.pagination.next_cursor : undefined,
    // Coming back from a post shows the list as it was left: every loaded
    // page is kept, and none is read again, for ten minutes. The two go
    // together: a kept list that counts as stale is read again page by page.
    // A reload shows the newest posts; a new post, a block and the other
    // changes that invalidate this key refresh it at once.
    staleTime: 10 * 60_000,
    gcTime: 10 * 60_000,
  });
}

/**
 * useTagFeed — cursor-paginated feed of posts carrying a PeepSo hashtag.
 * Mirrors useFeed exactly; the only differences are the queryKey
 * (namespaced by tag), the queryFn target (getTagFeed), and the
 * `enabled` guard so an empty tag never fires a request.
 */
export function useTagFeed(tag: string) {
  return useInfiniteQuery<
    FeedResponse,
    BccApiError,
    InfiniteData<FeedResponse>,
    QueryKey,
    string | null
  >({
    queryKey: [...FEED_QUERY_KEY_ROOT, "tag", tag],
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      getTagFeed(tag, buildParams(pageParam), signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.has_more ? lastPage.pagination.next_cursor : undefined,
    staleTime: 60_000,
    enabled: tag.length > 0,
  });
}

/**
 * usePageFeed — everyday posts on one validator page, newest first
 * (`GET /pages/:id/feed`). Public, so it reads the same for a signed-out
 * visitor. Mirrors useGroupFeed's envelope and stale window.
 *
 * The key sits UNDER `["feed"]`, the same way the hot feed does, and that
 * is the point: useCreatePost's invalidation, the Stoke and helpful-mark
 * patches, post deletion and the block sweeps all walk that root, so this
 * feed is covered by every one of them without a second namespace for each
 * to remember.
 */
export const PAGE_FEED_QUERY_KEY_ROOT = [...FEED_QUERY_KEY_ROOT, "page"] as const;

export function usePageFeed(pageId: number) {
  return useInfiniteQuery<
    FeedResponse,
    BccApiError,
    InfiniteData<FeedResponse>,
    QueryKey,
    string | null
  >({
    queryKey: [...PAGE_FEED_QUERY_KEY_ROOT, pageId],
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      getPageFeed(pageId, buildParams(pageParam), signal),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.has_more ? lastPage.pagination.next_cursor : undefined,
    staleTime: 30_000,
    enabled: pageId > 0,
  });
}

function buildParams(cursor: string | null): FeedQueryParams {
  return {
    cursor,
    limit: PAGE_SIZE,
  };
}
