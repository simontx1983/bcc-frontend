/**
 * Typed wrappers for GET /hashtags/trending.
 *
 * `getTrendingHashtags` goes through `bccFetchAsClient` — the trending
 * block is a client-rendered sidebar widget on the same bcc/v1 API as the
 * feed (mirrors feed-endpoints.ts). NOT the bcc-search client; this is
 * PeepSo-hashtag data, a distinct feature from useTrendingSearches.
 *
 * `getTrendingHashtagsAnonSeed` is the server's read of the same list, for the
 * app shell's seed (`components/layout/right-rail-seed`).
 *
 * Server returns rows in trending order; the frontend renders them
 * as-is (no client-side ranking). `count` is presentation metadata
 * for the hover title only.
 */

import type { AnonSeed } from "@/lib/api/anon-seed";
import { bccFetchAnonSeed, bccFetchAsClient } from "@/lib/api/client";
import type { TrendingHashtagsResponse } from "@/lib/api/types";

/** How many the rail shows. The hook and the server seed read the same list. */
export const TRENDING_HASHTAGS_LIMIT = 8;

function trendingPath(limit: number): string {
  return `hashtags/trending?limit=${limit}`;
}

export function getTrendingHashtags(
  limit = TRENDING_HASHTAGS_LIMIT,
  signal?: AbortSignal
): Promise<TrendingHashtagsResponse> {
  return bccFetchAsClient<TrendingHashtagsResponse>(trendingPath(limit), { method: "GET", signal });
}

/**
 * ANONYMOUS server-side read of the same list. It takes no token: the
 * endpoint keeps no per-viewer state, so the answer goes into the shared
 * anonymous read cache and one copy serves every reader, signed in or out.
 * A seed (`anon-seed.ts`): the list, with how old the shared copy is.
 */
export function getTrendingHashtagsAnonSeed(
  limit: number,
  revalidate: number,
): Promise<AnonSeed<TrendingHashtagsResponse>> {
  return bccFetchAnonSeed<TrendingHashtagsResponse>(trendingPath(limit), revalidate);
}
