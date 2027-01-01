"use client";

/**
 * useDeletePostMutation — removes a post (own, or any post for a site
 * admin; server-enforced, see PostsService::deletePost).
 *
 * Unlike Stoke/Watch, this isn't applied optimistically — a delete is a
 * deliberate, confirmed action (the caller shows a confirm dialog first),
 * not a low-latency toggle, so there's no UX cost to waiting for the
 * server before the row disappears. On success the item is filtered out
 * of every cached listing (main feed, group/Hall streams, profile walls)
 * and the single-post detail cache is cleared — see removeFeedItem. The
 * Articles tab keeps its own list, which is read again.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deleteFeedItem } from "@/lib/api/feed-endpoints";
import { deleteProfilePost } from "@/lib/api/profile-posts-endpoints";
import { removeFeedItem } from "@/hooks/useFeedCache";
import { USER_BLOG_QUERY_KEY_ROOT } from "@/hooks/useUserBlog";
import type { BccApiError } from "@/lib/api/types";

export interface DeletePostArgs {
  feedId: string;
  /** The viewer's own disputed review, and they read what deleting it does. */
  endDispute?: boolean;
  /** A post on a profile (E-342): its bare number, for its own route. */
  profilePostId?: number;
}

export function useDeletePostMutation() {
  const queryClient = useQueryClient();

  return useMutation<unknown, BccApiError, DeletePostArgs>({
    mutationFn: ({ feedId, endDispute, profilePostId }) => {
      if (profilePostId !== undefined) return deleteProfilePost(profilePostId);
      return endDispute === true ? deleteFeedItem(feedId, { endDispute }) : deleteFeedItem(feedId);
    },

    onSuccess: (_result, { feedId }) => {
      removeFeedItem(queryClient, feedId);
      void queryClient.invalidateQueries({ queryKey: USER_BLOG_QUERY_KEY_ROOT });
    },
  });
}
