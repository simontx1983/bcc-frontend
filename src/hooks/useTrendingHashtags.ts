"use client";

/**
 * useTrendingHashtags — the §F trending-hashtag sidebar widget hook.
 *
 * Plain `useQuery` (not infinite) — the widget shows a fixed top-N, no
 * pagination. staleTime 5m: trending counts regenerate on a slow cadence
 * server-side, so a 5-minute window avoids refetch churn on every
 * navigation while staying fresh enough for a sidebar accent.
 *
 * `seed` is the server's read of the same list (the (app) layout's, see
 * `components/layout/right-rail-seed`): the browser doesn't ask again until
 * it is stale. The list is the same for every viewer, so the seed is used
 * signed in or out. Without it the hook loads in the browser, as it always
 * did.
 */

import { useQuery } from "@tanstack/react-query";

import { getTrendingHashtags, TRENDING_HASHTAGS_LIMIT } from "@/lib/api/hashtags-endpoints";
import type { TrendingHashtagsResponse } from "@/lib/api/types";

export const TRENDING_HASHTAGS_QUERY_KEY = ["hashtags", "trending"] as const;

/** The list as the server read it. `updatedAt` is when the server's read
 * started, and staleness counts from it, not from when the page opened. The
 * read may be answered from the shared copy (300 s, served stale while it
 * refreshes), so the list can be older than its stamp. */
export interface TrendingHashtagsSeed {
  data: TrendingHashtagsResponse;
  updatedAt: number;
}

export function useTrendingHashtags(seed?: TrendingHashtagsSeed) {
  return useQuery<TrendingHashtagsResponse>({
    queryKey: TRENDING_HASHTAGS_QUERY_KEY,
    queryFn: ({ signal }) => getTrendingHashtags(TRENDING_HASHTAGS_LIMIT, signal),
    staleTime: 5 * 60_000,
    ...(seed !== undefined ? { initialData: seed.data, initialDataUpdatedAt: seed.updatedAt } : {}),
  });
}
