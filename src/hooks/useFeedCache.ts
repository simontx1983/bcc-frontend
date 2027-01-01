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
 *   3. restoreFeed   → put that one item back on error, through
 *      undoForThisViewer
 *
 * Cache scope: every list under `FEED_PAGE_ROOTS` is scanned. The viewer
 * probably has only a few cached at a time (feed tabs, a community, a
 * profile); per-mutation cost is bounded.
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
 * (useMarkHelpful).
 *
 * A post can also sit inside another one: a repost carries its original in
 * `repost_of`, and a plain repost's card IS that original. So the walkers
 * reach the nested copy too (`updatePost`), or a Stoke on such a card would
 * be stored and never show.
 */

import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import { isPlainRepost } from "@/components/feed/postBody";
import { FEED_ITEM_QUERY_KEY, FEED_ITEM_QUERY_KEY_ROOT, FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { GROUP_FEED_QUERY_KEY_ROOT } from "@/hooks/useGroupFeed";
import { PROFILE_POSTS_QUERY_KEY_ROOT } from "@/hooks/useProfilePosts";
import { USER_ACTIVITY_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import { writeFeedListKeepingAge } from "@/hooks/writeFeedListKeepingAge";
import type {
  ColdStartResponse,
  FeedItem,
  FeedReactions,
  FeedResponse,
  RepostState,
} from "@/lib/api/types";

/**
 * Every infinite-query namespace that carries FeedResponse pages: the
 * feeds, the group/Hall streams (`["groups","feed"]`, useGroupFeed), the
 * profile walls (`["users","activity", handle]`, useUserActivity) and the
 * posts from others on a profile (`["users","profile-posts"]`). The same
 * post can be listed in all of them. One left out keeps showing the post as
 * it was: a button that doesn't change, a rollback that doesn't happen, or
 * a deleted post that can still be tapped.
 */
export const FEED_PAGE_ROOTS = [
  FEED_QUERY_KEY_ROOT,
  GROUP_FEED_QUERY_KEY_ROOT,
  USER_ACTIVITY_QUERY_KEY_ROOT,
  PROFILE_POSTS_QUERY_KEY_ROOT,
] as const;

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

/** `items` mapped, or the same array when `mapItem` changed none of them. */
function mapChanged(items: FeedItem[], mapItem: (item: FeedItem) => FeedItem): FeedItem[] {
  const next = items.map(mapItem);
  return next.some((item, i) => item !== items[i]) ? next : items;
}

/** `update` on the post with `feedId`: the item itself, or the original it carries. */
function updatePost(item: FeedItem, feedId: string, update: (item: FeedItem) => FeedItem): FeedItem {
  if (item.id === feedId) return update(item);
  const original = item.repost_of;
  return original != null && original.id === feedId ? { ...item, repost_of: update(original) } : item;
}

/** Is this the post with `feedId`, or a repost carrying it? */
function holdsPost(item: FeedItem, feedId: string): boolean {
  return item.id === feedId || item.repost_of?.id === feedId;
}

/**
 * Replace the post with `feedId` by `update(item)` in every cached feed
 * list under `roots`, and on the cold-start cards, also where it is the
 * original inside a repost. A query key matches by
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
    mapChanged(items, (item) => updatePost(item, feedId, update))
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
 * Stop every read that could answer over an optimistic patch: the lists the
 * post can be in, and its detail entry. A read that loads for the first time
 * goes on: there is nothing to protect yet, and React Query doesn't start a
 * stopped first read again, so its list would never come.
 */
export async function cancelFeedReads(queryClient: QueryClient, feedId: string): Promise<void> {
  await Promise.all(
    [...FEED_PAGE_ROOTS, FEED_ITEM_QUERY_KEY(feedId)].map((queryKey) =>
      queryClient.cancelQueries({ queryKey, predicate: (query) => query.state.data !== undefined })
    )
  );
}

/**
 * Snapshot every place the target item lives (the lists in
 * `FEED_PAGE_ROOTS` plus the single-post detail cache), so an optimistic
 * patch is fully restorable on error. The cold-start entry is captured too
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
      if (cachedItems(data).some((item) => holdsPost(item, feedId))) {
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
  context: SetMutationContext
): void {
  const { feedId } = context;
  for (const { queryKey, data } of context.snapshots) {
    // By row: the copy inside a repost is the server's own, and need not
    // equal the post's row in the same list.
    const rows = new Map(cachedItems(data).map((item) => [item.id, item]));
    mapCachedFeedItems(queryClient, [queryKey], (items) =>
      mapChanged(items, (item) => {
        const row = rows.get(item.id);
        const before = row?.id === feedId ? row : row?.repost_of;
        return before == null ? item : updatePost(item, feedId, () => before);
      })
    );
  }
  queryClient.setQueryData(context.single.queryKey, context.single.data);
}

/**
 * Apply `update` (returns the new `reactions` block) to the matching item
 * everywhere it's cached: every list in `FEED_PAGE_ROOTS`, as snapshotFeed
 * captures them, AND the `["feedItem", id]` detail cache. Patching both is what keeps the detail
 * view's rail live and in sync with the feed row after a Stoke.
 */
export function patchFeedItem(
  queryClient: QueryClient,
  feedId: string,
  update: (item: FeedItem) => FeedReactions
): void {
  updateFeedItemInLists(queryClient, FEED_PAGE_ROOTS, feedId, (item) => ({
    ...item,
    reactions: update(item),
  }));

  queryClient.setQueryData<FeedItem>(FEED_ITEM_QUERY_KEY(feedId), (old) =>
    old === undefined ? old : { ...old, reactions: update(old) }
  );
}

/**
 * Write the server's answer to a repost or quote into every cached copy of
 * its original: the post itself, the reposts of it (their figures are the
 * original's) and the copy they carry, in the lists and in every detail
 * entry. Posts that have nothing to do with it keep their reference, so
 * their memoized cards skip.
 */
export function patchRepostState(queryClient: QueryClient, state: RepostState): void {
  const { root_feed_id: root, repost_count, quote_count, viewer_has_reposted } = state;
  const figures = { repost_count, quote_count, viewer_has_reposted };
  const patch = (item: FeedItem): FeedItem =>
    holdsPost(item, root) ? { ...updatePost(item, root, (post) => ({ ...post, ...figures })), ...figures } : item;

  mapCachedFeedItems(queryClient, FEED_PAGE_ROOTS, (items) => mapChanged(items, patch));
  queryClient.setQueriesData<FeedItem>({ queryKey: FEED_ITEM_QUERY_KEY_ROOT }, (old) =>
    old === undefined ? old : patch(old)
  );
}

/**
 * The card after its original is gone, as the server sends it from then on:
 * the quote keeps its words, and nothing is said about the original.
 */
function withoutOriginal(quote: FeedItem): FeedItem {
  const refused = { allowed: false, unlock_hint: null };
  return {
    ...quote,
    repost_of: null,
    repost_of_unavailable: true,
    repost_count: null,
    quote_count: null,
    viewer_has_reposted: false,
    permissions: { ...quote.permissions, can_repost: refused, can_quote: refused },
  };
}

/**
 * Drop the item from every cached listing, the cold-start cards included,
 * and clear its `["feedItem", id]` detail cache. A plain repost of it goes
 * with it; a quote stays, without its original. Used once the server has
 * confirmed a delete, so there is nothing to snapshot.
 */
export function removeFeedItem(queryClient: QueryClient, feedId: string): void {
  const isGone = (item: FeedItem) =>
    item.id === feedId || (item.repost_of?.id === feedId && isPlainRepost(item));
  const detach = (item: FeedItem) => (item.repost_of?.id === feedId ? withoutOriginal(item) : item);

  mapCachedFeedItems(queryClient, FEED_PAGE_ROOTS, (items) =>
    mapChanged(items.some(isGone) ? items.filter((item) => !isGone(item)) : items, detach)
  );
  queryClient.removeQueries({ queryKey: FEED_ITEM_QUERY_KEY(feedId) });
  queryClient.setQueriesData<FeedItem>({ queryKey: FEED_ITEM_QUERY_KEY_ROOT }, (old) =>
    old === undefined ? old : detach(old)
  );
}

/** The posts in one cached entry; none for a shape the walkers leave alone. */
function cachedItems(data: unknown): FeedItem[] {
  if (isInfiniteFeedData(data)) return data.pages.flatMap((page) => page.items);
  return isColdStartData(data) ? data.hot_posts : [];
}
