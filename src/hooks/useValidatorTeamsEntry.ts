"use client";

/**
 * useValidatorTeamsEntry — whether to show "Validator teams" in the You
 * menu (avatar menu and phone Menu).
 *
 * True for a member who holds a verified validator claim OR sits on an
 * active team. No new route and no flag on the session or the badges
 * poll: it asks the two existing routes the dashboard already reads,
 * `me/validator-pages` (claims) and `me/validator-teams` (teams).
 *
 * Cost: nothing until `enabled` is true, and the menus pass the moment
 * they open, so no page load pays for it. After that, one GET of each
 * route per menu open, the claims one cached for five minutes and the
 * teams one for the shared 15 s, and the teams read is the same cached
 * query the dashboard uses. While either answer is pending, or if a read
 * fails, the entry stays hidden: it is never shown on a guess.
 */

import { useQuery } from "@tanstack/react-query";

import { getMeValidatorPagesAsClient, type MeValidatorPagesResponse } from "@/lib/api/me-validator-pages-endpoints";
import type { BccApiError } from "@/lib/api/types";
import { useMyValidatorTeams } from "@/hooks/useValidatorTeam";

const CLAIMS_STALE_MS = 5 * 60_000;

export function useValidatorTeamsEntry(enabled: boolean): boolean {
  const teams = useMyValidatorTeams({ enabled });
  const claims = useQuery<MeValidatorPagesResponse, BccApiError>({
    queryKey: ["me", "validator-pages", "claims"],
    queryFn: ({ signal }) => getMeValidatorPagesAsClient(signal),
    enabled,
    staleTime: CLAIMS_STALE_MS,
    retry: false,
  });

  const onATeam = teams.data?.pages.some(page => page.items.length > 0) === true;
  const holdsAClaim = (claims.data?.items.length ?? 0) > 0;
  return enabled && (onATeam || holdsAClaim);
}
