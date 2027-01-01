"use client";

/**
 * Stoke mutation hooks.
 *
 * Mirrors useReactions.ts's optimistic-update pattern (snapshot → patch
 * → restore-on-error → overwrite-with-server-on-success), reusing its
 * generic cache-walking helpers directly since the infinite-query
 * lookup-by-id is reaction-shape-agnostic.
 *
 * One stoke per person (X-"like" model) — `viewer_has_stoked` is a
 * boolean toggle, not a counter. The optimistic patch flips the
 * viewer's own fill state and nudges the public `stoke_count` by one,
 * guarded so a double-fire (e.g. a stale re-render) can't double-apply.
 * `heat_stage` is NOT guessed optimistically — it's a server-computed
 * velocity aggregate, so the rail keeps rendering the pre-mutation
 * stage until the server response (or the next refetch) lands.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { removeStoke, setStoke } from "@/lib/api/stoke-endpoints";
import {
  cancelFeedReads,
  patchFeedItem,
  restoreFeed,
  snapshotFeed,
} from "@/hooks/useFeedCache";
import { undoForThisViewer, type UndoContext } from "@/hooks/undoForThisViewer";
import type { BccApiError, FeedReactions, FeedItem } from "@/lib/api/types";

export function useStokeMutation() {
  const queryClient = useQueryClient();

  return useMutation<FeedReactions, BccApiError, string, UndoContext>({
    mutationFn: (feedId) => setStoke(feedId),

    onMutate: async (feedId) => {
      await cancelFeedReads(queryClient, feedId);
      const before = snapshotFeed(queryClient, feedId);
      patchFeedItem(queryClient, feedId, (item) => applyOptimisticStoke(item));
      return { undo: undoForThisViewer(() => restoreFeed(queryClient, before)) };
    },

    onSuccess: (serverState, feedId) => {
      patchFeedItem(queryClient, feedId, () => serverState);
    },

    onError: (_err, _feedId, context) => {
      context?.undo();
    },
  });
}

export function useUnstokeMutation() {
  const queryClient = useQueryClient();

  return useMutation<FeedReactions, BccApiError, string, UndoContext>({
    mutationFn: (feedId) => removeStoke(feedId),

    onMutate: async (feedId) => {
      await cancelFeedReads(queryClient, feedId);
      const before = snapshotFeed(queryClient, feedId);
      patchFeedItem(queryClient, feedId, (item) => applyOptimisticUnstoke(item));
      return { undo: undoForThisViewer(() => restoreFeed(queryClient, before)) };
    },

    onSuccess: (serverState, feedId) => {
      patchFeedItem(queryClient, feedId, () => serverState);
    },

    onError: (_err, _feedId, context) => {
      context?.undo();
    },
  });
}

function applyOptimisticStoke(item: FeedItem): FeedReactions {
  const prev = item.reactions;
  if (prev.viewer_has_stoked === true) {
    return prev;
  }
  return {
    ...prev,
    viewer_has_stoked: true,
    stoke_count: (prev.stoke_count ?? 0) + 1,
  };
}

function applyOptimisticUnstoke(item: FeedItem): FeedReactions {
  const prev = item.reactions;
  if (prev.viewer_has_stoked !== true) {
    return prev;
  }
  return {
    ...prev,
    viewer_has_stoked: false,
    stoke_count: Math.max(0, (prev.stoke_count ?? 0) - 1),
  };
}
