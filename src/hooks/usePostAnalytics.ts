"use client";

/**
 * F-324 — the author's stats for one post. Fetched only while `enabled`
 * (the stats disclosure is open), so a closed panel, and every feed, costs
 * nothing. Sign-out clears the cache with every other viewer query.
 */

import { useQuery } from "@tanstack/react-query";

import { getMyPostAnalytics } from "@/lib/api/post-analytics-endpoints";
import { BccApiError, type PostAnalytics } from "@/lib/api/types";

export const POST_ANALYTICS_QUERY_KEY_ROOT = ["me", "post-analytics"] as const;

/** One minute: the stats panel is a look, not a live counter. */
export const POST_ANALYTICS_STALE_MS = 60_000;

export function usePostAnalytics(actId: number | null, { enabled }: { enabled: boolean }) {
  return useQuery<PostAnalytics, BccApiError>({
    queryKey: [...POST_ANALYTICS_QUERY_KEY_ROOT, actId],
    queryFn: ({ signal }) => getMyPostAnalytics(actId as number, signal),
    enabled: enabled && actId !== null,
    staleTime: POST_ANALYTICS_STALE_MS,
    // A 404 (not this viewer's post), 401 or 429 won't change on a quick
    // retry; anything else gets one more try before the Retry button.
    retry: (failureCount, error) =>
      !(error instanceof BccApiError && [401, 404, 429].includes(error.status)) && failureCount < 1,
  });
}
