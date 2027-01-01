"use client";

/**
 * useCachedFeedItemByPath — for `post/[id]/loading.tsx` and its shortcode
 * sibling: is the post the viewer is navigating to already sitting in the
 * React Query cache from the feed they just clicked off of?
 *
 * The obvious approach — look up `FEED_ITEM_QUERY_KEY(idFromUrl)` — only
 * works for the numeric `/post/[id]` dev-fallback route. The real
 * navigation path is `item.links.self`, which is the shortcode permalink
 * (`/u/[handle]/post/[shortcode]`, bcc-trust #82) — a value the URL alone
 * can't be turned back into a cache key. So instead this scans every
 * currently cached query for a `FeedItem` (or a feed list's items) whose
 * own `links.self` equals the current pathname — the same field every
 * feed surface already trusts for permalink construction, no shortcode
 * parsing required. It works for any current or future feed surface without
 * needing its query key added here.
 *
 * The scan also meets everything that isn't a post: notifications are a
 * list in pages too, and their rows have a `link`, not `links.self`. So
 * every entry and every row is checked before its address is read, and
 * anything else is passed over.
 */

import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";

import { isInfiniteFeedData } from "@/hooks/useFeedCache";
import type { FeedItem } from "@/lib/api/types";

/** The post with this address: the item itself, or the original it reposts. */
function postAt(item: FeedItem, pathname: string): FeedItem | null {
  if (item.links.self === pathname) return item;
  const original = item.repost_of;
  return isFeedItem(original) && original.links.self === pathname ? original : null;
}

/** Is a cached value, or a row in a cached list, a post with an address of its own? */
function isFeedItem(data: unknown): data is FeedItem {
  if (data === null || typeof data !== "object" || !("id" in data) || !("links" in data)) return false;
  const { links } = data;
  return links !== null && typeof links === "object" && "self" in links && typeof links.self === "string";
}

export function useCachedFeedItemByPath(): FeedItem | null {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  for (const [, data] of queryClient.getQueriesData({})) {
    if (isFeedItem(data)) {
      const hit = postAt(data, pathname);
      if (hit !== null) return hit;
      continue;
    }
    if (isInfiniteFeedData(data)) {
      for (const page of data.pages) {
        for (const item of page.items) {
          const hit = isFeedItem(item) ? postAt(item, pathname) : null;
          if (hit !== null) return hit;
        }
      }
    }
  }

  return null;
}
