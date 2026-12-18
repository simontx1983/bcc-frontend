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

import { anonSeedQueryOptions, type AnonSeed } from "@/lib/api/anon-seed";
import { getTrendingHashtags, TRENDING_HASHTAGS_LIMIT } from "@/lib/api/hashtags-endpoints";
import type { TrendingHashtagsResponse } from "@/lib/api/types";

export const TRENDING_HASHTAGS_QUERY_KEY = ["hashtags", "trending"] as const;

/** The list as the server read it, with how old the shared copy is
 * (`lib/api/anon-seed`): staleness counts from when the copy was read, not
 * from when the page opened, and the browser trusts it for the copy's
 * window (300 s). */
export type TrendingHashtagsSeed = AnonSeed<TrendingHashtagsResponse>;

export function useTrendingHashtags(seed?: TrendingHashtagsSeed) {
  return useQuery<TrendingHashtagsResponse>({
    queryKey: TRENDING_HASHTAGS_QUERY_KEY,
    queryFn: ({ signal }) => getTrendingHashtags(TRENDING_HASHTAGS_LIMIT, signal),
    staleTime: 5 * 60_000,
    ...anonSeedQueryOptions(seed),
  });
}
