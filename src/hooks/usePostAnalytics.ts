"use client";

/**
 * F-324 — the author's stats for one post. Fetched only while `enabled`
 * (the stats disclosure is open), so a closed panel, and every feed, costs
 * nothing.
 *
 * Keyed by the viewer (`useViewerScope`), so one viewer's stats can never
 * be served from the cache to another, whatever the cache holds; sign-out
 * also clears the cache with every other viewer query. While identity is
 * unavailable (`null`), nothing is requested.
 */

import { useQuery } from "@tanstack/react-query";

import { useViewerScope } from "@/hooks/useViewerScope";
import { getMyPostAnalytics } from "@/lib/api/post-analytics-endpoints";
import { BccApiError, type PostAnalytics } from "@/lib/api/types";

export const POST_ANALYTICS_QUERY_KEY_ROOT = ["me", "post-analytics"] as const;

/** One minute: the stats panel is a look, not a live counter. */
export const POST_ANALYTICS_STALE_MS = 60_000;

export function usePostAnalytics(actId: number | null, { enabled }: { enabled: boolean }) {
  const scope = useViewerScope();
  return useQuery<PostAnalytics, BccApiError>({
    queryKey: [...POST_ANALYTICS_QUERY_KEY_ROOT, scope, actId],
    queryFn: ({ signal }) => getMyPostAnalytics(actId as number, signal),
    enabled: enabled && actId !== null && scope !== null,
    staleTime: POST_ANALYTICS_STALE_MS,
    // A 404 (not this viewer's post), 401 or 429 won't change on a quick
    // retry; anything else gets one more try before the Retry button.
    retry: (failureCount, error) =>
      !(error instanceof BccApiError && [401, 404, 429].includes(error.status)) && failureCount < 1,
  });
}
