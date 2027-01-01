"use client";

/**
 * Hooks for delegator communities.
 *
 *   - useMyValidatorGroups            — query: joined / eligible / opted_out buckets
 *   - useJoinValidatorGroupMutation   — mutation: POST /me/validator-groups/:id/join
 *   - useLeaveValidatorGroupMutation  — mutation: POST /me/validator-groups/:id/leave
 *   - useCreateDelegatorGroupMutation — mutation: POST /pages/:id/delegator-group
 *   - useUpdateDelegatorGroupMutation — mutation: PATCH /pages/:id/delegator-group
 *
 * None of these update anything optimistically: the join is a live
 * on-chain check, and every surface using them re-reads server truth on
 * success (router.refresh or its own query invalidation). Join and leave
 * also invalidate the list query, so a row re-buckets (eligible → joined on
 * join, joined → opted_out on leave), as the holder hooks do.
 */

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { humanizeCode } from "@/lib/api/errors";
import {
  createDelegatorGroup,
  getMyValidatorGroups,
  joinValidatorGroup,
  leaveValidatorGroup,
  updateDelegatorGroup,
} from "@/lib/api/validator-groups-endpoints";
import { BccApiError } from "@/lib/api/types";
import { REMOVED_BY_MODERATOR } from "@/lib/copy/community-join";
import { useGroupContentRefresh } from "@/hooks/groupContentCache";
import type {
  CreateDelegatorGroupRequest,
  DelegatorGroupResponse,
  JoinValidatorGroupResponse,
  LeaveValidatorGroupResponse,
  MyValidatorGroupsResponse,
  UpdateDelegatorGroupRequest,
} from "@/lib/api/types";

export const VALIDATOR_GROUPS_QUERY_KEY = ["me", "validator-groups"] as const;

export function useMyValidatorGroups() {
  return useQuery<MyValidatorGroupsResponse, BccApiError>({
    queryKey: VALIDATOR_GROUPS_QUERY_KEY,
    queryFn: ({ signal }) => getMyValidatorGroups(signal),
    // Per-viewer and private (Cache-Control: no-store), and the route is
    // throttled 20/60s, so 30s of staleTime keeps a tab toggle from
    // refetching; join and leave invalidate it explicitly.
    staleTime: 30_000,
  });
}

interface CreateDelegatorGroupVariables {
  pageId: number;
  request: CreateDelegatorGroupRequest;
}

interface UpdateDelegatorGroupVariables {
  pageId: number;
  request: UpdateDelegatorGroupRequest;
}

export function useJoinValidatorGroupMutation(
  options: Omit<
    UseMutationOptions<JoinValidatorGroupResponse, BccApiError, number>,
    "mutationFn"
  > = {}
) {
  const withRefresh = useGroupContentRefresh(options);
  const queryClient = useQueryClient();
  return useMutation<JoinValidatorGroupResponse, BccApiError, number>({
    mutationFn: (groupId) => joinValidatorGroup(groupId),
    ...withRefresh,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: VALIDATOR_GROUPS_QUERY_KEY });
      return withRefresh.onSuccess?.(...args);
    },
  });
}

export function useLeaveValidatorGroupMutation(
  options: Omit<
    UseMutationOptions<LeaveValidatorGroupResponse, BccApiError, number>,
    "mutationFn"
  > = {}
) {
  const withRefresh = useGroupContentRefresh(options);
  const queryClient = useQueryClient();
  return useMutation<LeaveValidatorGroupResponse, BccApiError, number>({
    mutationFn: (groupId) => leaveValidatorGroup(groupId),
    ...withRefresh,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: VALIDATOR_GROUPS_QUERY_KEY });
      return withRefresh.onSuccess?.(...args);
    },
  });
}

export function useCreateDelegatorGroupMutation(
  options: Omit<
    UseMutationOptions<
      DelegatorGroupResponse,
      BccApiError,
      CreateDelegatorGroupVariables
    >,
    "mutationFn"
  > = {}
) {
  return useMutation<
    DelegatorGroupResponse,
    BccApiError,
    CreateDelegatorGroupVariables
  >({
    mutationFn: ({ pageId, request }) => createDelegatorGroup(pageId, request),
    ...options,
  });
}

export function useUpdateDelegatorGroupMutation(
  options: Omit<
    UseMutationOptions<
      DelegatorGroupResponse,
      BccApiError,
      UpdateDelegatorGroupVariables
    >,
    "mutationFn"
  > = {}
) {
  return useMutation<
    DelegatorGroupResponse,
    BccApiError,
    UpdateDelegatorGroupVariables
  >({
    mutationFn: ({ pageId, request }) => updateDelegatorGroup(pageId, request),
    ...options,
  });
}

/**
 * §γ — copy for the verified join, shared by every surface that fires it.
 * "You don't delegate enough" and "couldn't verify" are different problems
 * with different next steps, so they must never read alike. A moderator's
 * removal shares `bcc_permission_denied` with too little delegation and is
 * told apart by `data.reason_code`.
 */
export function humanizeValidatorJoinError(err: unknown): string {
  if (isModeratorRemoval(err)) {
    return REMOVED_BY_MODERATOR;
  }
  const minimum = joinMinimum(err);
  if (minimum !== null) {
    return `You don't delegate enough to this validator from a linked wallet — this community needs at least ${minimum}.`;
  }
  return humanizeCode(
    err,
    {
      bcc_permission_denied:
        "You don't delegate enough to this validator from a linked wallet.",
      bcc_upstream_unavailable:
        "Couldn't verify your delegation right now. Try again in a moment.",
      bcc_rate_limited: "Slow down — too many join attempts. Wait a minute.",
      bcc_unauthorized: "Sign in to join this group.",
      bcc_forbidden: "Your account can't join groups right now.",
    },
    "Couldn't join this group. Try again.",
  );
}

/**
 * The community's minimum, from `error.data.min_stake_display` (contract
 * v1.85) — never from `error.message`, which §γ forbids us rendering.
 *
 * Before v1.85 the figure travelled only in the message, so the card
 * surfaces could only say "you don't delegate enough" with no amount: the
 * one thing the viewer needed in order to act. Null whenever the server
 * could not name it, so the caller keeps its generic copy rather than
 * printing an empty gap.
 */
export function joinMinimum(err: unknown): string | null {
  if (!(err instanceof BccApiError) || err.code !== "bcc_permission_denied") {
    return null;
  }
  if (err.data?.["reason_code"] !== "not_eligible") {
    return null;
  }
  const value = err.data?.["min_stake_display"];
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * A removal or a ban: `opt_out_active` on a join is never the member's own
 * leave, which an explicit join overrides. It doesn't expire.
 */
export function isModeratorRemoval(err: unknown): boolean {
  return (
    err instanceof BccApiError &&
    err.code === "bcc_permission_denied" &&
    err.data?.["reason_code"] === "opt_out_active"
  );
}
