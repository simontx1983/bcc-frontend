"use client";

/**
 * Feed-cache surgical-patch helpers.
 *
 * Shared utilities for mutations that change a single feed item's
 * `reactions` block (currently Stoke) WITHOUT invalidating the whole
 * feed namespace — a full invalidation would refetch the infinite
 * query and lose the viewer's scroll position. The pattern a mutation
 * follows:
 *
 *   1. snapshotFeed  → capture every feed list that contains the target
 *      feed_id, and its detail cache (restorable on error)
 *   2. patchFeedItem → mutate the matching item's `reactions` block in
 *      place
 *   3. restoreFeed   → put that one item back on error
 *
 * Cache scope: all `["feed", ...]` infinite queries are scanned. The
 * viewer probably has at most 2-3 active at a time (different scope
 * tabs); per-mutation cost is bounded.
 *
 * Two entries under `["feed"]` are not feed lists in pages, so every
 * walker checks an entry's shape before it touches it
 * (`mapCachedFeedItems`):
 *   - The guest landing page's peek (`["feed","hot","peek", n]`,
 *     useHotFeedPeek) is a plain `FeedResponse`, and it can still be
 *     cached after its visitor signs in. The walkers leave it exactly as
 *     it is.
 *   - The Discover panel's cold-start entry (`["feed","cold-start"]`,
 *     useColdStart) is cached while an empty Floor shows the panel. Its
 *     `hot_posts` render as full post cards, so the walkers patch them in
 *     place like any other row (`isColdStartData`), and leave its halls
 *     and operators as they are. It is not refetched.
 *
 * These were extracted from the former reaction hooks. The reaction
 * rail was replaced by Stoke. `patchFeedItem` is reaction-shape-agnostic:
 * it locates an item by `id` and replaces its whole `reactions` block,
 * whatever it contains. The walker under it (`updateFeedItemInLists`)
 * also serves the comment count (useComments) and the helpful mark
 * (useMarkHelpful), each with its own roots.
 */

import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import { FEED_ITEM_QUERY_KEY, FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { GROUP_FEED_QUERY_KEY_ROOT } from "@/hooks/useGroupFeed";
import { USER_ACTIVITY_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import { writeFeedListKeepingAge } from "@/hooks/writeFeedListKeepingAge";
import type {
  ColdStartResponse,
  FeedItem,
  FeedReactions,
  FeedResponse,
} from "@/lib/api/types";

/**
 * Every infinite-query namespace that carries FeedResponse pages. The
 * group/Hall streams (`["groups","feed"]`, useGroupFeed) mirror the main
 * feed envelope exactly, so any snapshot that skips them leaves a
 * group-stream patch un-rolled-back on error.
 */
const FEED_PAGE_ROOTS = [FEED_QUERY_KEY_ROOT, GROUP_FEED_QUERY_KEY_ROOT] as const;

/**
 * Is a cached value a feed list in pages (`InfiniteData<FeedResponse>`)?
 * A query key prefix says where a value lives, not what shape it has (see
 * the peek above), so every walker checks this first, down to each page
 * having its `items`. It doesn't say that the rows are posts: other lists
 * come in pages too. useCachedFeedItemByPath scans the whole cache, so it
 * checks each row as well.
 */
export function isInfiniteFeedData(data: unknown): data is InfiniteData<FeedResponse> {
  if (data === null || typeof data !== "object" || !("pages" in data)) return false;
  const { pages } = data;
  return (
    Array.isArray(pages) &&
    pages.every(
      (page: unknown) =>
        page !== null && typeof page === "object" && "items" in page && Array.isArray(page.items)
    )
  );
}

/**
 * Is a cached value the Discover panel's cold-start entry
 * (`ColdStartResponse`, see above)? Checked by its whole shape: the three
 * arrays the panel reads.
 */
function isColdStartData(data: unknown): data is ColdStartResponse {
  if (data === null || typeof data !== "object") return false;
  const entry = data as Record<string, unknown>;
  return (
    Array.isArray(entry["hot_posts"]) &&
    Array.isArray(entry["halls"]) &&
    Array.isArray(entry["recent_operators"])
  );
}

/** Every cached shape a walker writes posts into. */
type CachedFeedData = InfiniteData<FeedResponse> | ColdStartResponse;

/**
 * Rewrite the posts of every cached feed list under `roots`, page by page,
 * and the cold-start entry's `hot_posts` when a root covers it. Anything
 * else under those roots, and a list `mapItems` changes nothing in, is left
 * exactly as it is. `mapItems` returns the same array for "no change".
 */
function mapCachedFeedItems(
  queryClient: QueryClient,
  roots: ReadonlyArray<readonly unknown[]>,
  mapItems: (items: FeedItem[]) => FeedItem[]
): void {
  for (const root of roots) {
    for (const query of queryClient.getQueryCache().findAll({ queryKey: root })) {
      const next = withMappedItems(query.state.data, mapItems);
      if (next !== undefined) writeFeedListKeepingAge(queryClient, query, next);
    }
  }
}

/** The entry with its posts mapped, or `undefined` when there is nothing to write. */
function withMappedItems(
  data: unknown,
  mapItems: (items: FeedItem[]) => FeedItem[]
): CachedFeedData | undefined {
  if (isInfiniteFeedData(data)) {
    const pages = data.pages.map((page) => {
      const items = mapItems(page.items);
      return items === page.items ? page : { ...page, items };
    });
    return pages.some((page, i) => page !== data.pages[i]) ? { ...data, pages } : undefined;
  }
  if (isColdStartData(data)) {
    const hotPosts = mapItems(data.hot_posts);
    return hotPosts === data.hot_posts ? undefined : { ...data, hot_posts: hotPosts };
  }
  return undefined;
}

/**
 * Replace the item with `feedId` by `update(item)` in every cached feed
 * list under `roots`, and on the cold-start cards. A query key matches by
 * prefix, so name each root once: `["feed"]` already covers
 * `["feed","hot"]`, and naming both would apply `update` twice there.
 */
export function updateFeedItemInLists(
  queryClient: QueryClient,
  roots: ReadonlyArray<readonly unknown[]>,
  feedId: string,
  update: (item: FeedItem) => FeedItem
): void {
  mapCachedFeedItems(queryClient, roots, (items) =>
    items.some((item) => item.id === feedId)
      ? items.map((item) => (item.id === feedId ? update(item) : item))
      : items
  );
}

export interface SetMutationContext {
  /** The post the mutation changes. */
  feedId: string;
  /** Snapshot of every feed page we touched, keyed by query key (JSON). */
  snapshots: Array<{ queryKey: readonly unknown[]; data: CachedFeedData | undefined }>;
  /**
   * Snapshot of the `["feedItem", id]` single-post cache (the `/post/[id]`
   * detail view). Present whether or not that query exists — `data` is
   * `undefined` when it doesn't, which restores cleanly to "no entry".
   */
  single: { queryKey: readonly unknown[]; data: FeedItem | undefined };
}

/**
 * Snapshot every place the target item lives — feed pages (main AND
 * group-stream namespaces) plus the single-post detail cache — so an
 * optimistic patch is fully restorable on error. Replaces the former
 * `snapshotMatchingPages` (feed-only), which left the detail view
 * un-rolled-back; the group namespace joined 2026-08-06 alongside the
 * helpful-mark group-stream patch. The cold-start entry is captured too
 * when one of its cards is the target, since the walkers patch it.
 */
export function snapshotFeed(
  queryClient: QueryClient,
  feedId: string
): SetMutationContext {
  const snapshots: SetMutationContext["snapshots"] = [];
  for (const root of FEED_PAGE_ROOTS) {
    const queries = queryClient.getQueriesData<CachedFeedData>({
      queryKey: root,
    });
    for (const [key, data] of queries) {
      if (cachedItems(data).some((item) => item.id === feedId)) {
        snapshots.push({ queryKey: key, data });
      }
    }
  }

  const singleKey = FEED_ITEM_QUERY_KEY(feedId);
  return {
    feedId,
    snapshots,
    single: { queryKey: singleKey, data: queryClient.getQueryData<FeedItem>(singleKey) },
  };
}

/**
 * Put the target post back as it was, in each list that still holds it.
 * Only that post, never the whole snapshot: the answer can arrive after the
 * list was emptied or read again (a block does both), and writing the old
 * list back would undo that.
 */
export function restoreFeed(
  queryClient: QueryClient,
  context: SetMutationContext | undefined
): void {
  if (context === undefined) return;
  const { feedId } = context;
  for (const { queryKey, data } of context.snapshots) {
    const before = cachedItems(data).find((item) => item.id === feedId);
    if (before !== undefined) {
      updateFeedItemInLists(queryClient, [queryKey], feedId, () => before);
    }
  }
  queryClient.setQueryData(context.single.queryKey, context.single.data);
}

/**
 * Apply `update` (returns the new `reactions` block) to the matching item
 * everywhere it's cached: every feed-namespace infinite query AND the
 * `["feedItem", id]` detail cache. Patching both is what keeps the detail
 * view's rail live and in sync with the feed row after a Stoke.
 */
export function patchFeedItem(
  queryClient: QueryClient,
  feedId: string,
  update: (item: FeedItem) => FeedReactions
): void {
  // Both page namespaces — same roots snapshotFeed captures. Before
  // 2026-08-06 only the main feed was patched, so a Stoke inside a
  // community stream recorded server-side but stayed visually inert
  // until refetch (the gap the helpful-mark patch fixed first).
  updateFeedItemInLists(queryClient, FEED_PAGE_ROOTS, feedId, (item) => ({
    ...item,
    reactions: update(item),
  }));

  queryClient.setQueryData<FeedItem>(FEED_ITEM_QUERY_KEY(feedId), (old) =>
    old === undefined ? old : { ...old, reactions: update(old) }
  );
}

/**
 * Every namespace a post can be listed in: the feed page roots above plus
 * the per-user profile walls (`["users","activity", handle]`, the same
 * FeedResponse envelope). A deleted post must leave all of them, otherwise
 * the stale row stays clickable and its detail route 404s.
 */
const FEED_LISTING_ROOTS = [...FEED_PAGE_ROOTS, USER_ACTIVITY_QUERY_KEY_ROOT] as const;

/**
 * Drop the item from every cached listing, the cold-start cards included,
 * and clear its `["feedItem", id]` detail cache. Used once the server has
 * confirmed a delete, so there is nothing to snapshot.
 */
export function removeFeedItem(queryClient: QueryClient, feedId: string): void {
  mapCachedFeedItems(queryClient, FEED_LISTING_ROOTS, (items) =>
    items.some((item) => item.id === feedId) ? items.filter((item) => item.id !== feedId) : items
  );
  queryClient.removeQueries({ queryKey: FEED_ITEM_QUERY_KEY(feedId) });
}

/** The posts in one cached entry; none for a shape the walkers leave alone. */
function cachedItems(data: unknown): FeedItem[] {
  if (isInfiniteFeedData(data)) return data.pages.flatMap((page) => page.items);
  return isColdStartData(data) ? data.hot_posts : [];
}
