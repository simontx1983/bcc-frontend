"use client";

/**
 * A group list's results while a name search is set (/communities and
 * Explore's group tabs), read in the browser (useCommunitySearch). The page
 * stays server-rendered: header, tabs, filters and the list without a query. A search is rate-limited per
 * viewer, and the server's requests all come from the frontend's host, so
 * a signed-out search made there would share one limit with everyone.
 *
 * Same layout as the server-rendered list (GroupListResults), from the same
 * parts (CommunitiesResults): the list's description and the count, then
 * the results and the pager. Its states:
 *   - loading, or waiting for the viewer to be known: the card-grid skeleton;
 *   - rate-limited: a 429 is retried after a pause, and the directories'
 *     throttle notice says so meanwhile;
 *   - failed: an inline note with Retry, the filters still above it;
 *   - no match: the page's empty state, rendered on the server.
 *
 * Halls without My communities read GET /halls and show HallsTabPanel's
 * list; everything else reads GET /groups.
 */

import type { ReactNode } from "react";

import { CardGridSkeleton } from "@/components/cards/CardGridSkeleton";
import { COMMUNITIES_COUNTED, CommunitiesResultSummary, communitiesFailureCopy, type CountedNoun } from "@/components/communities/CommunitiesResults";
import { CommunityCardGrid } from "@/components/communities/CommunityCardGrid";
import { groupListHref, type GroupListPath } from "@/components/communities/group-list-url";
import { HallsTabPanel, hallsFailureCopy } from "@/components/communities/HallsTabPanel";
import { DirectoryThrottleNotice, isDirectoryThrottled } from "@/components/directory/DirectoryGrid";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { PagerNav } from "@/components/ui/PagerNav";
import { PagerNavLinks } from "@/components/ui/PagerNavLinks";
import { useGroupsDiscoverySearch, useHallsSearch } from "@/hooks/useCommunitySearch";
import type { GroupKind } from "@/lib/api/types";

const PAGE_SIZE = 24;

export interface CommunitySearchResultsProps {
  /** The trimmed name search; never empty here. */
  q: string;
  /** The list's own path, for the pager's links. */
  path: GroupListPath;
  chain: string | null;
  mineOnly: boolean;
  page: number;
  /** GET /groups' `kind`: the kind of group the list holds; null for every kind (My communities). */
  kind: GroupKind | null;
  /** Halls without My communities: GET /halls and HallsTabPanel's list. */
  hallsListing: boolean;
  /** The list's description, rendered on the server; or null. */
  lede: ReactNode;
  /** The page's empty state for a search with no match, rendered on the server. */
  empty: ReactNode;
  /** What the count counts; communities when absent. */
  counted?: CountedNoun | undefined;
  /** For a search the URL doesn't hold: its pages turn here, not by link. */
  onPageChange?: (page: number) => void;
}

export function CommunitySearchResults(props: CommunitySearchResultsProps) {
  return props.hallsListing ? <HallsSearch {...props} /> : <GroupsSearch {...props} />;
}

function GroupsSearch({ q, path, chain, mineOnly, page, kind, lede, empty, counted, onPageChange }: CommunitySearchResultsProps) {
  const query = useGroupsDiscoverySearch({
    q,
    ...(kind !== null ? { kind } : {}),
    mine: mineOnly,
    ...(chain !== null ? { chain } : {}),
    page,
    page_size: PAGE_SIZE,
  });
  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination ?? null;

  return (
    <>
      <CommunitiesResultSummary lede={lede} total={pagination?.total} q={q} counted={counted} />
      <section aria-labelledby="community-results-heading" className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        <h2 id="community-results-heading" className="sr-only">{(counted ?? COMMUNITIES_COUNTED).results}</h2>
        <DirectoryThrottleNotice throttled={isDirectoryThrottled(query)} />
        {/* isPending, not isLoading: while the viewer is still unknown the
            read waits (useCommunitySearch), and a waiting query is pending
            but not loading. It shows the skeleton, never the empty state. */}
        {query.isPending ? (
          <CardGridSkeleton ariaLabel="Loading search results" />
        ) : query.isError ? (
          <div className="bcc-panel mx-auto max-w-md p-6 text-center">
            <LoadFailure message={communitiesFailureCopy(query.error)} onRetry={() => void query.refetch()} />
          </div>
        ) : items.length === 0 ? (
          empty
        ) : (
          <CommunityCardGrid cards={items.map((item) => item.card)} />
        )}
      </section>
      {pagination !== null && pagination.total_pages > 1 && (
        <section className="mx-auto max-w-[1440px] px-6 sm:px-8">
          {onPageChange !== undefined ? (
            <PagerNav page={pagination.page} totalPages={pagination.total_pages} onPageChange={onPageChange} />
          ) : (
            <PagerNavLinks
              page={pagination.page}
              totalPages={pagination.total_pages}
              hrefFor={(target) => groupListHref(path, { chain, page: target, mine: mineOnly, q })}
            />
          )}
        </section>
      )}
    </>
  );
}

function HallsSearch({ q, chain, page, lede, onPageChange }: CommunitySearchResultsProps) {
  const query = useHallsSearch({ q, ...(chain !== null ? { chain } : {}), page, page_size: PAGE_SIZE });

  if (query.data !== undefined) {
    const { pagination } = query.data;
    // HallsTabPanel's own pager is links: left out for a search they can't hold.
    const result = onPageChange === undefined ? query.data : { ...query.data, pagination: { ...pagination, total_pages: 1 } };
    return (
      <>
        <CommunitiesResultSummary lede={lede} total={pagination.total} q={q} />
        <HallsTabPanel chain={chain} load={{ result, fetchError: null }} q={q} />
        {onPageChange !== undefined && pagination.total_pages > 1 && (
          <section className="mx-auto max-w-[1440px] px-6 sm:px-8">
            <PagerNav page={pagination.page} totalPages={pagination.total_pages} onPageChange={onPageChange} />
          </section>
        )}
      </>
    );
  }
  return (
    <>
      <CommunitiesResultSummary lede={lede} total={undefined} q={q} />
      <section aria-labelledby="hall-results-heading" className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
        <h2 id="hall-results-heading" className="sr-only">Hall results</h2>
        <DirectoryThrottleNotice throttled={isDirectoryThrottled(query)} />
        {query.isError ? (
          <div className="bcc-panel mx-auto max-w-md p-6 text-center">
            <LoadFailure message={hallsFailureCopy(query.error)} onRetry={() => void query.refetch()} />
          </div>
        ) : (
          <CardGridSkeleton ariaLabel="Loading search results" />
        )}
      </section>
    </>
  );
}
