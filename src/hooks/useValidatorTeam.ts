"use client";

/**
 * Validator team hooks, member side (contract §4.37).
 *
 * Reads:
 *   - `useValidatorTeam(pageId)`: the team screen's only source.
 *   - `useMyValidatorTeams()`: the signed-in member's active teams, as a
 *     server-cursor list.
 *   - `useMyTeamInvites()`: the member's pending invites, the same way.
 *
 * Writes (the member's own side): accept and decline an invite, leave a
 * team, and set the public-visibility choice. An accept refreshes the
 * invites, that page's team, "my teams" and the pages the member runs; a
 * decline refreshes the invites; leaving marks the team, "my teams" and
 * the pages the member runs stale. A 409 or 404 on
 * an invite means it changed under the viewer, so the invites refresh then.
 *
 * Retry: a permission boundary, a route the server doesn't have yet and
 * an unknown page can't succeed on a second attempt, so they're not
 * retried; a rate limit waits; anything else keeps the single retry.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import { isAdminToolUnavailable, isCommittedValidatorResult } from "@/lib/api/admin-errors";
import {
  isCode,
  isPermissionDenial,
  rateLimitedRetryDelay,
  retryRateLimitedRead,
} from "@/lib/api/errors";
import type {
  BccApiError,
  DeclineTeamInviteResponse,
  FeedPagination,
  LeaveValidatorTeamResponse,
  MyTeamInvitesResponse,
  MyValidatorTeamsResponse,
  ValidatorTeamMembershipResponse,
  ValidatorTeamResponse,
  ValidatorTeamVisibility,
} from "@/lib/api/types";
import {
  acceptTeamInvite,
  declineTeamInvite,
  getMyTeamInvites,
  getMyValidatorTeams,
  getValidatorTeam,
  leaveValidatorTeam,
  setValidatorTeamVisibility,
} from "@/lib/api/validator-team-endpoints";
import { MY_PAGES_QUERY_KEY } from "@/hooks/my-pages-query-key";

const TEAM_ROOT = ["me", "validator-team"] as const;
const MY_VALIDATOR_TEAMS_QUERY_KEY = ["me", "validator-teams"] as const;
const MY_TEAM_INVITES_QUERY_KEY = ["me", "team-invites"] as const;

/** Prefix of every read about one page's team. */
function teamPageKey(pageId: number): QueryKey {
  return [...TEAM_ROOT, pageId];
}

function validatorTeamQueryKey(pageId: number): QueryKey {
  return [...teamPageKey(pageId), "members"];
}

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
    queryKey: validatorTeamQueryKey(pageId),
    queryFn: ({ signal }) => getValidatorTeam(pageId, signal),
    // Team changes are rare; a short window only covers another member's edit.
    staleTime: 15_000,
    retry: retryTeamRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

export function useMyValidatorTeams() {
  return useInfiniteQuery<MyValidatorTeamsResponse, BccApiError, InfiniteData<MyValidatorTeamsResponse>, QueryKey, string | null>({
    queryKey: MY_VALIDATOR_TEAMS_QUERY_KEY,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => getMyValidatorTeams({ limit: 25, ...(pageParam !== null ? { cursor: pageParam } : {}) }, signal),
    getNextPageParam: nextTeamCursor,
    staleTime: 15_000,
    retry: retryTeamRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

export function useMyTeamInvites(options: { enabled?: boolean; staleTime?: number; gcTime?: number } = {}) {
  return useInfiniteQuery<MyTeamInvitesResponse, BccApiError, InfiniteData<MyTeamInvitesResponse>, QueryKey, string | null>({
    queryKey: MY_TEAM_INVITES_QUERY_KEY,
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => getMyTeamInvites({ limit: 25, ...(pageParam !== null ? { cursor: pageParam } : {}) }, signal),
    getNextPageParam: nextTeamCursor,
    enabled: options.enabled ?? true,
    staleTime: options.staleTime ?? 15_000,
    ...(options.gcTime !== undefined ? { gcTime: options.gcTime } : {}),
    retry: retryTeamRead,
    retryDelay: rateLimitedRetryDelay,
  });
}

// ─────────────────────────────────────────────────────────────────────
// Writes: the member's own side
// ─────────────────────────────────────────────────────────────────────

function refreshInvites(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: MY_TEAM_INVITES_QUERY_KEY });
}

/**
 * Accept: my invites drop the row, that page's team now includes the viewer,
 * and the seat is a row in "my teams" and in the pages the member runs.
 */
export function useAcceptTeamInvite() {
  const queryClient = useQueryClient();
  const refreshSeat = (pageId: number) => {
    refreshInvites(queryClient);
    void queryClient.invalidateQueries({ queryKey: teamPageKey(pageId) });
    void queryClient.invalidateQueries({ queryKey: MY_VALIDATOR_TEAMS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: MY_PAGES_QUERY_KEY });
  };
  return useMutation<ValidatorTeamMembershipResponse, BccApiError, { membershipId: number; pageId: number }>({
    mutationFn: ({ membershipId }) => acceptTeamInvite(membershipId),
    onSuccess: (_res, { pageId }) => refreshSeat(pageId),
    onError: (err, { pageId }) => {
      if (isCode(err, "bcc_conflict") || isCode(err, "bcc_not_found")) refreshInvites(queryClient);
      if (isCommittedValidatorResult(err)) refreshSeat(pageId);
    },
  });
}

export function useDeclineTeamInvite() {
  const queryClient = useQueryClient();
  return useMutation<DeclineTeamInviteResponse, BccApiError, number>({
    mutationFn: (membershipId) => declineTeamInvite(membershipId),
    onSuccess: () => refreshInvites(queryClient),
    onError: (err) => {
      if (isCode(err, "bcc_conflict") || isCode(err, "bcc_not_found")) refreshInvites(queryClient);
    },
  });
}

/**
 * Leave. The viewer is no longer on the team, so its read would now be
 * refused: the cached roster is dropped (never refetched) and "my teams"
 * refreshes, and with it the list of pages the member runs, where a team
 * seat is a row too; the screen says the viewer has left. A 409 means the team
 * changed, and a saved leave can lose its answer: the seat may be gone then,
 * so all three refresh.
 */
export function useLeaveValidatorTeam(pageId: number) {
  const queryClient = useQueryClient();
  const refreshSeats = () => {
    void queryClient.invalidateQueries({ queryKey: MY_VALIDATOR_TEAMS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: MY_PAGES_QUERY_KEY });
  };
  return useMutation<LeaveValidatorTeamResponse, BccApiError, void>({
    mutationFn: () => leaveValidatorTeam(pageId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: teamPageKey(pageId) });
      refreshSeats();
    },
    onError: (err) => {
      if (isCode(err, "bcc_conflict") || isCommittedValidatorResult(err)) {
        void queryClient.invalidateQueries({ queryKey: teamPageKey(pageId) });
        refreshSeats();
      }
    },
  });
}

/**
 * The switch shows the server's answer, never the value asked for: the
 * saved `show_publicly` goes into the team read, then it refreshes.
 */
export function useSetValidatorTeamVisibility(pageId: number) {
  const queryClient = useQueryClient();
  return useMutation<ValidatorTeamVisibility, BccApiError, ValidatorTeamVisibility>({
    mutationFn: (body) => setValidatorTeamVisibility(pageId, body),
    onSuccess: (res) => {
      queryClient.setQueryData<ValidatorTeamResponse>(validatorTeamQueryKey(pageId), (prev) =>
        prev === undefined
          ? prev
          : {
              ...prev,
              viewer: { ...prev.viewer, show_publicly: res.show_publicly },
              items: prev.items.map((m) =>
                m.membership_id === prev.viewer.membership_id ? { ...m, show_publicly: res.show_publicly } : m,
              ),
            },
      );
      void queryClient.invalidateQueries({ queryKey: validatorTeamQueryKey(pageId) });
    },
    onError: (err) => {
      if (isCode(err, "bcc_conflict") || isCommittedValidatorResult(err)) {
        void queryClient.invalidateQueries({ queryKey: validatorTeamQueryKey(pageId) });
      }
    },
  });
}
