"use client";

/**
 * The repost and quote writes.
 *
 * Not optimistic, unlike Stoke: each one makes or removes a real post on the
 * member's wall, so the card says "Reposted" only once the server has it.
 * Then the server's figures go into every cached copy of the original
 * (`patchRepostState`), and the lists that show the new post read again.
 *
 * "You already have one" (409) and "there is none to take back" (404) mean
 * that this screen is behind, for example after a tap on another device. The
 * posts are read again then, so the button shows what is true.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { FEED_ITEM_QUERY_KEY_ROOT, FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { FEED_PAGE_ROOTS, patchRepostState } from "@/hooks/useFeedCache";
import { HIGHLIGHTS_QUERY_KEY } from "@/hooks/useHighlights";
import { USER_ACTIVITY_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import { createQuoteRepost, createRepost, removeRepost } from "@/lib/api/repost-endpoints";
import type { BccApiError, QuoteRepostResponse, RepostState } from "@/lib/api/types";

export interface ToggleRepostVars {
  feedId: string;
  /** What the button said when it was pressed: true takes the repost back. */
  reposted: boolean;
}

export function useToggleRepost() {
  const queryClient = useQueryClient();
  return useMutation<RepostState, BccApiError, ToggleRepostVars>({
    mutationFn: ({ feedId, reposted }) => (reposted ? removeRepost(feedId) : createRepost(feedId)),
    onSuccess: (state) => {
      patchRepostState(queryClient, state);
      void queryClient.invalidateQueries({ queryKey: USER_ACTIVITY_QUERY_KEY_ROOT });
    },
    onError: (err, { reposted }) => {
      if (err.code !== (reposted ? "bcc_not_found" : "bcc_conflict")) return;
      for (const queryKey of [...FEED_PAGE_ROOTS, FEED_ITEM_QUERY_KEY_ROOT]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

export function useCreateQuoteRepost() {
  const queryClient = useQueryClient();
  return useMutation<QuoteRepostResponse, BccApiError, { feedId: string; body: string }>({
    mutationFn: ({ feedId, body }) => createQuoteRepost(feedId, body),
    onSuccess: (state) => {
      patchRepostState(queryClient, state);
      // A quote is a new post: the same lists as after any other (useCreatePost).
      for (const queryKey of [FEED_QUERY_KEY_ROOT, USER_ACTIVITY_QUERY_KEY_ROOT, HIGHLIGHTS_QUERY_KEY]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
