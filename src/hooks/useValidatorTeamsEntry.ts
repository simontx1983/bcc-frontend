"use client";

/**
 * useValidatorTeamsEntry — whether to show "Validator teams" in the You
 * menu (avatar menu and phone Menu).
 *
 * True for a member who holds a verified validator claim, sits on an
 * active team, OR has a waiting invitation to one. It asks two existing
 * routes, the second only when the first shows nothing:
 *   1. `me/validator-pages`: any row shows the entry. An owner row is a
 *      verified operator claim, a team-member row is an active team seat.
 *      Both this route and `me/validator-teams` list a seat only on a page
 *      the member may see, so the teams route has nothing to add here.
 *   2. `me/team-invites`, when the first answer has no row or failed: any
 *      row is a waiting invitation (the server lists only pending,
 *      unexpired ones, contract §4.37).
 *
 * An invites page can come back empty with `has_more` true (page privacy
 * can hide rows from a page; contract §4.37), so while every page loaded so
 * far is empty the next one is fetched: at most MAX_EMPTY_PAGES pages, one
 * at a time, and never after an error.
 *
 * Cost: nothing until `enabled` is true, and the menus pass the moment
 * they open, so no page load pays for it. Then one GET for a member who runs
 * a page, two for everybody else, and both answers are kept for five
 * minutes. A new invitation can therefore show in the menu up to five
 * minutes late; its notification doesn't wait. The invites page shares this
 * cached list and still asks again after 15 s. While an answer is pending,
 * or if a read fails, the entry is decided by the answer that did arrive:
 * it is never shown on a guess.
 */

import { useQuery, type InfiniteData, type UseInfiniteQueryResult } from "@tanstack/react-query";
import { useEffect } from "react";

import { getMeValidatorPagesAsClient, type MeValidatorPagesResponse } from "@/lib/api/me-validator-pages-endpoints";
import type { BccApiError } from "@/lib/api/types";
import { MY_PAGES_QUERY_KEY } from "@/hooks/my-pages-query-key";
import { useMyTeamInvites } from "@/hooks/useValidatorTeam";

const MENU_STALE_MS = 5 * 60_000;
/** The avatar menu unmounts when it closes; the app's default would drop its answers after two minutes. */
const MENU_KEPT_MS = MENU_STALE_MS;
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
    staleTime: MENU_STALE_MS,
    gcTime: MENU_KEPT_MS,
    retry: false,
  });
}

export function useValidatorTeamsEntry(enabled: boolean): boolean {
  const claims = useMyValidatorClaims(enabled);
  const runsAPage = (claims.data?.items.length ?? 0) > 0;
  // `isFetched` is true after a failure too: then the invitations still count.
  const invites = useMyTeamInvites({
    enabled: enabled && claims.isFetched && !runsAPage,
    staleTime: MENU_STALE_MS,
    gcTime: MENU_KEPT_MS,
  });
  const shown = enabled && (runsAPage || hasRows(invites));

  useFollowEmptyPages(invites, enabled && claims.isFetched && !shown);
  return shown;
}
