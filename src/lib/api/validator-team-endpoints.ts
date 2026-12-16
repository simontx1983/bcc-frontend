/**
 * Typed wrappers for the validator team routes on the member side
 * (contract §4.37), read half: the team roster and the signed-in
 * member's active teams.
 *
 * Every route is session-scoped and policy-gated server-side. These
 * wrappers don't pre-validate: what the viewer may do arrives as the
 * team read's `can`, and the server re-checks everything.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { MyValidatorTeamsResponse, ValidatorTeamResponse } from "@/lib/api/types";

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
