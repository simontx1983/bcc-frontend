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
 * Any row of `me/validator-pages` is a claim: the server lists only
 * verified operator claims (ClaimRepository::listVerifiedValidatorPagesForUser
 * filters on role `operator` and status `verified`), so there is nothing
 * left to filter here.
 *
 * A teams page can come back empty with `has_more` true (page privacy
 * can hide rows from a page; contract §4.37), so while the pages loaded
 * so far are all empty the next one is fetched, up to MAX_EMPTY_PAGES.
 *
 * Cost: nothing until `enabled` is true, and the menus pass the moment
 * they open, so no page load pays for it. After that, one GET of each
 * route per menu open, the claims one cached for five minutes and the
 * teams one for the shared 15 s, and the teams read is the same cached
 * query the dashboard uses. While either answer is pending, or if a read
 * fails, the entry stays hidden: it is never shown on a guess.
 */

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { getMeValidatorPagesAsClient, type MeValidatorPagesResponse } from "@/lib/api/me-validator-pages-endpoints";
import type { BccApiError } from "@/lib/api/types";
import { useMyValidatorTeams } from "@/hooks/useValidatorTeam";

const CLAIMS_STALE_MS = 5 * 60_000;
/** A stop for a server that keeps sending empty pages. */
const MAX_EMPTY_PAGES = 10;

export function useValidatorTeamsEntry(enabled: boolean): boolean {
  const teams = useMyValidatorTeams({ enabled });
  const claims = useQuery<MeValidatorPagesResponse, BccApiError>({
    queryKey: ["me", "validator-pages", "claims"],
    queryFn: ({ signal }) => getMeValidatorPagesAsClient(signal),
    enabled,
    staleTime: CLAIMS_STALE_MS,
    retry: false,
  });

  const loadedPages = teams.data?.pages ?? [];
  const pageCount = loadedPages.length;
  const onATeam = loadedPages.some(page => page.items.length > 0);
  const { hasNextPage, isFetchingNextPage, isError, fetchNextPage } = teams;
  const keepLooking = enabled && !onATeam && hasNextPage && !isFetchingNextPage && !isError && loadedPages.length < MAX_EMPTY_PAGES;
  useEffect(() => {
    if (keepLooking) void fetchNextPage();
  // `pageCount` re-runs this after each page lands, even if a batched render
  // never showed `isFetchingNextPage` flip.
  }, [keepLooking, pageCount, fetchNextPage]);
  const holdsAClaim = (claims.data?.items.length ?? 0) > 0;
  return enabled && (onATeam || holdsAClaim);
}
