"use client";

/**
 * useValidatorTeamsEntry — whether to show "Validator teams" in the You
 * menu (avatar menu and phone Menu).
 *
 * True for a member who holds a verified validator claim, sits on an
 * active team, OR has a waiting invitation to one. No new route and no
 * flag on the session or the badges poll: it asks three existing routes,
 * the ones the dashboard and the invites page already read:
 *   - `me/validator-pages` (claims),
 *   - `me/validator-teams` (active teams),
 *   - `me/team-invites` (pending, unexpired invitations).
 *
 * Any row of `me/validator-pages` shows the entry: an owner row is a
 * verified operator claim (ClaimRepository::listVerifiedValidatorPagesForUser
 * filters on role `operator` and status `verified`), and a team-member row
 * (v1.NEXT) is an active team seat, which `me/validator-teams` reports as
 * well. Any row of `me/team-invites` is a waiting invite:
 * the server lists only the viewer's pending, unexpired invitations
 * (contract §4.37).
 *
 * A teams or invites page can come back empty with `has_more` true (page
 * privacy can hide rows from a page; contract §4.37), so while every page
 * loaded so far is empty, and nothing else has already shown the entry,
 * the next page of that list is fetched: at most MAX_EMPTY_PAGES pages
 * per list, and never after an error. The two lists follow independently,
 * so the worst case is ten pages of each, one at a time, after the three
 * first reads.
 *
 * Cost: nothing until `enabled` is true, and the menus pass the moment
 * they open, so no page load pays for it. After that, one GET of each of
 * the three routes per menu open: claims cached for five minutes, teams
 * and invites for the shared 15 s, and the teams and invites reads are
 * the same cached queries the dashboard and the invites page use. While
 * any answer is pending, or if a read fails, the entry is decided by the
 * answers that did arrive: it is never shown on a guess.
 */

import { useQuery, type InfiniteData, type UseInfiniteQueryResult } from "@tanstack/react-query";
import { useEffect } from "react";

import { getMeValidatorPagesAsClient, type MeValidatorPagesResponse } from "@/lib/api/me-validator-pages-endpoints";
import type { BccApiError } from "@/lib/api/types";
import { MY_PAGES_QUERY_KEY } from "@/hooks/my-pages-query-key";
import { useMyTeamInvites, useMyValidatorTeams } from "@/hooks/useValidatorTeam";

const CLAIMS_STALE_MS = 5 * 60_000;
/** A stop for a server that keeps sending empty pages. */
const MAX_EMPTY_PAGES = 10;

type RowPage = { items: readonly unknown[] };

function hasRows(query: UseInfiniteQueryResult<InfiniteData<RowPage>, BccApiError>): boolean {
  return (query.data?.pages ?? []).some(page => page.items.length > 0);
}

/** While `active`, fetch the next page of a list whose loaded pages are all empty. */
function useFollowEmptyPages(query: UseInfiniteQueryResult<InfiniteData<RowPage>, BccApiError>, active: boolean): void {
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = query;
  const pageCount = query.data?.pages.length ?? 0;
  const keepLooking = active && hasNextPage && !isFetchingNextPage && !isError && pageCount < MAX_EMPTY_PAGES;
  useEffect(() => {
    if (keepLooking) void fetchNextPage();
  // `pageCount` re-runs this after each page lands, even if a batched render
  // never showed `isFetchingNextPage` flip.
  }, [keepLooking, pageCount, fetchNextPage]);
}

/** The signed-in member's claimed validator pages, for the questions a client asks. */
export function useMyValidatorClaims(enabled: boolean) {
  return useQuery<MeValidatorPagesResponse, BccApiError>({
    queryKey: MY_PAGES_QUERY_KEY,
    queryFn: ({ signal }) => getMeValidatorPagesAsClient(signal),
    enabled,
    staleTime: CLAIMS_STALE_MS,
    retry: false,
  });
}

export function useValidatorTeamsEntry(enabled: boolean): boolean {
  const claims = useMyValidatorClaims(enabled);
  const teams = useMyValidatorTeams({ enabled });
  const invites = useMyTeamInvites({ enabled });

  const holdsAClaim = (claims.data?.items.length ?? 0) > 0;
  const onATeam = hasRows(teams);
  const hasAnInvite = hasRows(invites);
  const shown = enabled && (holdsAClaim || onATeam || hasAnInvite);

  // Once any source has shown the entry, no list is followed further.
  useFollowEmptyPages(teams, enabled && !shown);
  useFollowEmptyPages(invites, enabled && !shown);
  return shown;
}
