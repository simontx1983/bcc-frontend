/**
 * Typed wrappers for the validator team routes on the member side
 * (contract §4.37): the team roster and the signed-in member's active
 * teams, and the member's own side: their invites (list, accept,
 * decline), leaving a team and the public-visibility choice.
 *
 * Every route is session-scoped and policy-gated server-side. These
 * wrappers don't pre-validate: what the viewer may do arrives as the
 * team read's `can`, and the server re-checks everything.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type {
  DeclineTeamInviteResponse,
  LeaveValidatorTeamResponse,
  MyTeamInvitesResponse,
  MyValidatorTeamsResponse,
  ValidatorTeamMembershipResponse,
  ValidatorTeamResponse,
  ValidatorTeamVisibility,
} from "@/lib/api/types";

/** Route 5: the page, the viewer's role and the members. */
export function getValidatorTeam(pageId: number, signal?: AbortSignal): Promise<ValidatorTeamResponse> {
  return bccFetchAsClient<ValidatorTeamResponse>(`me/validator-pages/${pageId}/team`, { method: "GET", signal });
}

interface ValidatorTeamListParams {
  cursor?: string;
  /** Server default 25, maximum 100. */
  limit?: number;
}

function teamListPath(path: string, params: ValidatorTeamListParams): string {
  const search = new URLSearchParams();
  if (params.cursor !== undefined && params.cursor !== "") search.set("cursor", params.cursor);
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  const query = search.toString();
  return query === "" ? path : `${path}?${query}`;
}

/** Active team memberships; ownership claims use their existing separate resource. */
export function getMyValidatorTeams(
  params: ValidatorTeamListParams = {},
  signal?: AbortSignal,
): Promise<MyValidatorTeamsResponse> {
  return bccFetchAsClient<MyValidatorTeamsResponse>(teamListPath("me/validator-teams", params), { method: "GET", signal });
}

/** The viewer's pending invites, in server cursor order. */
export function getMyTeamInvites(
  params: ValidatorTeamListParams = {},
  signal?: AbortSignal,
): Promise<MyTeamInvitesResponse> {
  return bccFetchAsClient<MyTeamInvitesResponse>(teamListPath("me/team-invites", params), { method: "GET", signal });
}

/** Accept an invite: the membership, now active. */
export function acceptTeamInvite(membershipId: number): Promise<ValidatorTeamMembershipResponse> {
  return bccFetchAsClient<ValidatorTeamMembershipResponse>(`me/team-invites/${membershipId}/accept`, { method: "POST" });
}

/** Decline an invite: no powers are acquired. */
export function declineTeamInvite(membershipId: number): Promise<DeclineTeamInviteResponse> {
  return bccFetchAsClient<DeclineTeamInviteResponse>(`me/team-invites/${membershipId}/decline`, { method: "POST" });
}

/** The viewer leaves the team (an owner claim is separate and cannot leave here). */
export function leaveValidatorTeam(pageId: number): Promise<LeaveValidatorTeamResponse> {
  return bccFetchAsClient<LeaveValidatorTeamResponse>(`me/validator-pages/${pageId}/team/leave`, { method: "POST" });
}

/** Whether the viewer shows on the public team list. Returns the saved value. */
export function setValidatorTeamVisibility(
  pageId: number,
  body: ValidatorTeamVisibility,
): Promise<ValidatorTeamVisibility> {
  return bccFetchAsClient<ValidatorTeamVisibility>(`me/validator-pages/${pageId}/team/visibility`, { method: "PATCH", body });
}
