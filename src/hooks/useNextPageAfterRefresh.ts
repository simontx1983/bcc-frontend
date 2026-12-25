"use client";

/**
 * useNextPageAfterRefresh — "Load more" for a cursor-paged feed: the next
 * page, after the refresh when one is running.
 *
 * React Query runs one read per list. A further page asked for during a
 * refresh drops the refresh, and with it the viewer's own new post. So the
 * page waits until the refresh has ended, well or not, or the limit has
 * passed.
 *
 * Shared by the home feed (FeedBody) and the group wall (GroupFeedSection),
 * so the two have one rule.
 *
 * Returns:
 *   - `loadMore`: for every way to a further page (button, sentinel, Retry,
 *     the empty-page run). It ignores repeats: `cancelRefetch: false` makes
 *     a second call join a read under way, so they send one request.
 *   - `isLoadingMore`: the page is loading or waits. The caller shows its
 *     loading state.
 */

import { useCallback, useEffect, useState } from "react";

/**
 * How long a further page waits for a refresh. Requests have no time limit
 * of their own, so without this one a refresh that hangs would block it.
 */
const REFRESH_WAIT_LIMIT_MS = 10_000;

/** React Query's own option: by default a further page drops the read under way. */
export interface NextPageOptions {
  cancelRefetch?: boolean;
}

interface NextPageInput {
  /**
   * The list on screen. The caller can stay mounted when the viewer changes
   * tab or channel, and a page asked for on one must not load on the next.
   */
  listKey: string;
  /** The loaded pages are being read again (React Query's `isRefetching`). */
  isRefreshing: boolean;
  isFetchingNextPage: boolean;
  canLoadMore: boolean;
  fetchNextPage: (options?: NextPageOptions) => unknown;
}

export function useNextPageAfterRefresh({
  listKey,
  isRefreshing,
  isFetchingNextPage,
  canLoadMore,
  fetchNextPage,
}: NextPageInput): { loadMore: () => void; isLoadingMore: boolean } {
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  if (waitingFor !== null && waitingFor !== listKey) setWaitingFor(null);
  const isWaiting = waitingFor === listKey;

  const loadMore = useCallback(() => {
    if (isFetchingNextPage || !canLoadMore) return;
    if (isRefreshing) setWaitingFor(listKey);
    else void fetchNextPage({ cancelRefetch: false });
  }, [isFetchingNextPage, canLoadMore, isRefreshing, listKey, fetchNextPage]);

  useEffect(() => {
    if (!isWaiting) return undefined;
    if (!isRefreshing) {
      setWaitingFor(null);
      loadMore();
      return undefined;
    }
    const limit = setTimeout(() => {
      setWaitingFor(null);
      void fetchNextPage();
    }, REFRESH_WAIT_LIMIT_MS);
    return () => clearTimeout(limit);
  }, [isWaiting, isRefreshing, loadMore, fetchNextPage]);

  return { loadMore, isLoadingMore: isFetchingNextPage || isWaiting };
}
