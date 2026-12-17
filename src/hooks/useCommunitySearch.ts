"use client";

/**
 * The Communities name search, read from the browser: groups through
 * GET /groups (§4.7.4) and Halls through GET /halls (§4.7), both with `q`
 * (v1.239).
 *
 * A name search is rate-limited per viewer (signed out: per network). The
 * /communities page is server-rendered, and the server's requests all come
 * from the frontend's host, so a signed-out search made there would share
 * one limit with every other visitor. The list without a query stays
 * server-rendered; only a search runs here, with the viewer's own session.
 *
 * A 429 is retried after a pause (retryRateLimitedRead), as the Explore
 * and Validators search does, so a brief limit reads as "trying again",
 * not a failure.
 *
 * Both answers depend on who is asking: `mine=1` lists the viewer's own
 * communities, and every Hall carries the viewer's membership. So the
 * viewer's scope (useViewerScope) is part of each key, and nothing is read
 * while it is unknown (null), as with the other viewer-dependent reads.
 * The session boundary already clears the cache when the viewer changes;
 * the scope in the key makes that guarantee hold here on its own.
 */

import { useQuery } from "@tanstack/react-query";

import { useViewerScope } from "@/hooks/useViewerScope";
import { rateLimitedRetryDelay, retryRateLimitedRead } from "@/lib/api/errors";
import {
  getGroupsDiscoveryAsClient,
  type GroupsDiscoveryQueryParams,
} from "@/lib/api/groups-discovery-endpoints";
import { getHallsAsClient, type HallsQueryParams } from "@/lib/api/halls-endpoints";
import type { BccApiError, GroupsDiscoveryResponse, HallsResponse } from "@/lib/api/types";

const COMMUNITY_SEARCH_QUERY_KEY_ROOT = ["communities", "search"] as const;

/** Groups matching a name, with the page's type, membership and chain filters. */
export function useGroupsDiscoverySearch(params: GroupsDiscoveryQueryParams) {
  const q = params.q ?? "";
  const scope = useViewerScope();
  return useQuery<GroupsDiscoveryResponse, BccApiError>({
    queryKey: [
      ...COMMUNITY_SEARCH_QUERY_KEY_ROOT,
      "groups",
      scope,
      q,
      params.kind ?? null,
      params.mine === true,
      params.chain ?? null,
      params.page ?? 1,
      params.page_size ?? null,
    ],
    queryFn: ({ signal }) => getGroupsDiscoveryAsClient(params, signal),
    enabled: q !== "" && scope !== null,
    retry: retryRateLimitedRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

/** Halls matching a name, with the page's chain filter. */
export function useHallsSearch(params: HallsQueryParams) {
  const q = params.q ?? "";
  const scope = useViewerScope();
  return useQuery<HallsResponse, BccApiError>({
    queryKey: [
      ...COMMUNITY_SEARCH_QUERY_KEY_ROOT,
      "halls",
      scope,
      q,
      params.chain ?? null,
      params.page ?? 1,
      params.page_size ?? null,
    ],
    queryFn: ({ signal }) => getHallsAsClient(params, signal),
    enabled: q !== "" && scope !== null,
    retry: retryRateLimitedRead,
    retryDelay: rateLimitedRetryDelay,
  });
}
