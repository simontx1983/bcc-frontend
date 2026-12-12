"use client";

/**
 * Hooks for delegator communities.
 *
 *   - useJoinValidatorGroupMutation   — mutation: POST /me/validator-groups/:id/join
 *   - useLeaveValidatorGroupMutation  — mutation: POST /me/validator-groups/:id/leave
 *   - useCreateDelegatorGroupMutation — mutation: POST /pages/:id/delegator-group
 *   - useUpdateDelegatorGroupMutation — mutation: PATCH /pages/:id/delegator-group
 *
 * None of these update anything optimistically: the join is a live
 * on-chain check, and every surface using them re-reads server truth on
 * success (router.refresh or its own query invalidation).
 */

import { useMutation, type UseMutationOptions } from "@tanstack/react-query";

import { humanizeCode } from "@/lib/api/errors";
import {
  createDelegatorGroup,
  joinValidatorGroup,
  leaveValidatorGroup,
  updateDelegatorGroup,
} from "@/lib/api/validator-groups-endpoints";
import { BccApiError } from "@/lib/api/types";
import { useGroupContentRefresh } from "@/hooks/groupContentCache";
import type {
  CreateDelegatorGroupRequest,
  DelegatorGroupResponse,
  JoinValidatorGroupResponse,
  LeaveValidatorGroupResponse,
  UpdateDelegatorGroupRequest,
} from "@/lib/api/types";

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
  return useMutation<JoinValidatorGroupResponse, BccApiError, number>({
    mutationFn: (groupId) => joinValidatorGroup(groupId),
    ...withRefresh,
  });
}

export function useLeaveValidatorGroupMutation(
  options: Omit<
    UseMutationOptions<LeaveValidatorGroupResponse, BccApiError, number>,
    "mutationFn"
  > = {}
) {
  const withRefresh = useGroupContentRefresh(options);
  return useMutation<LeaveValidatorGroupResponse, BccApiError, number>({
    mutationFn: (groupId) => leaveValidatorGroup(groupId),
    ...withRefresh,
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
    retry: false,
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
    retry: false,
  });
}

/**
 * §γ — copy for the verified join, shared by every surface that fires it.
 * "You don't delegate enough" and "couldn't verify" are different problems
 * with different next steps, so they must never read alike. The cooldown
 * shares `bcc_permission_denied` with too little delegation and is told apart
 * by `data.reason_code`. It covers a moderator's removal as well as a leave.
 */
export function humanizeValidatorJoinError(err: unknown): string {
  if (isJoinCooldown(err)) {
    // No "try again later": a moderator's removal never expires.
    return "You can't rejoin this group right now, because you recently left it or its moderators removed you.";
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

export function isJoinCooldown(err: unknown): boolean {
  return (
    err instanceof BccApiError &&
    err.code === "bcc_permission_denied" &&
    err.data?.["reason_code"] === "opt_out_active"
  );
}
