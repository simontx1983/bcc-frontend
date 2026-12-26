"use client";

/**
 * Empties this window's feed lists when a member was blocked in another
 * window of the same browser (`feed-lists-channel`). It sits in Providers,
 * not in the feed: Home keeps its lists while a post is open, when no feed
 * is on screen. Signed-in viewers only. Renders nothing.
 */

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { onAskedToEmptyFeeds } from "@/lib/feed-lists-channel";

export function FeedListsBridge() {
  const { status } = useSession();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (status !== "authenticated") return;
    // The same reset as useBlockUser makes in its own window.
    return onAskedToEmptyFeeds(() => {
      void queryClient.resetQueries({ queryKey: FEED_QUERY_KEY_ROOT });
    });
  }, [status, queryClient]);

  return null;
}
