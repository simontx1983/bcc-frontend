"use client";

/**
 * Validator team hooks, member side, read half (contract §4.37).
 *
 *   - `useValidatorTeam(pageId)`: the team screen's only source.
 *   - `useMyValidatorTeams()`: the signed-in member's active teams, as a
 *     server-cursor list.
 *
 * Retry: a permission boundary, a route the server doesn't have yet and
 * an unknown page can't succeed on a second attempt, so they're not
 * retried; a rate limit waits; anything else keeps the single retry.
 */

import {
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
  type QueryKey,
} from "@tanstack/react-query";

import { isAdminToolUnavailable } from "@/lib/api/admin-errors";
import {
  isCode,
  isPermissionDenial,
  rateLimitedRetryDelay,
  retryRateLimitedRead,
} from "@/lib/api/errors";
import type {
  BccApiError,
  FeedPagination,
  MyValidatorTeamsResponse,
  ValidatorTeamResponse,
} from "@/lib/api/types";
import { getMyValidatorTeams, getValidatorTeam } from "@/lib/api/validator-team-endpoints";

const TEAM_ROOT = ["me", "validator-team"] as const;
const MY_VALIDATOR_TEAMS_QUERY_KEY = ["me", "validator-teams"] as const;

function nextTeamCursor(page: { pagination: FeedPagination }): string | undefined {
  return page.pagination.has_more && page.pagination.next_cursor !== null
    ? page.pagination.next_cursor
    : undefined;
}

function retryTeamRead(failureCount: number, err: unknown): boolean {
  if (isPermissionDenial(err) || isAdminToolUnavailable(err) || isCode(err, "bcc_not_found")) {
    return false;
  }
  return retryRateLimitedRead(failureCount, err);
}

export function useValidatorTeam(pageId: number) {
  return useQuery<ValidatorTeamResponse, BccApiError>({
    queryKey: [...TEAM_ROOT, pageId, "members"],
    queryFn: ({ signal }) => getValidatorTeam(pageId, signal),
    // Team changes are rare; a short window only covers another member's edit.
    staleTime: 15_000,
    retry: retryTeamRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

export function useMyValidatorTeams(options: { enabled?: boolean } = {}) {
  return useInfiniteQuery<MyValidatorTeamsResponse, BccApiError, InfiniteData<MyValidatorTeamsResponse>, QueryKey, string | null>({
    queryKey: MY_VALIDATOR_TEAMS_QUERY_KEY,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => getMyValidatorTeams({ limit: 25, ...(pageParam !== null ? { cursor: pageParam } : {}) }, signal),
    getNextPageParam: nextTeamCursor,
    enabled: options.enabled ?? true,
    staleTime: 15_000,
    retry: retryTeamRead,
    retryDelay: rateLimitedRetryDelay,
  });
}
