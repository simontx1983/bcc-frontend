/**
 * A group list's results: what /communities and Explore's group tabs show
 * below their filters. The list without a name search is read on the server
 * (loadGroupList); a name search is read in the browser
 * (CommunitySearchResults), with the viewer's own session. A search is
 * rate-limited per viewer, and the server's requests all come from the
 * frontend's host, so a signed-out search made there would share one limit
 * with every other visitor.
 *
 * Halls read GET /halls and show HallsTabPanel's list; every other kind
 * reads GET /groups with that `kind` (contract §4.7.4), and My communities
 * with none: every group the member is in.
 *
 * Pagination: backend offset pagination (page/page_size, max 50/page). The
 * candidate pool is server-capped at 500 before sort+pagination — v1 scale
 * is well under this.
 *
 * Auth: anon allowed. The bearer is forwarded when present: `mine=1` needs
 * it, and each Hall carries the viewer's membership.
 *
 * Cards: every discovery item arrives with a full §L5 `card` view-model
 * (card_kind "community"), so the grid composes CardFactory directly.
 * Click-through lives in the card's OPEN cell (card.links.self,
 * server-resolved); JOIN wiring lives in CommunityCardGrid.
 */

import type { ReactNode } from "react";

import { COMMUNITIES_COUNTED, CommunitiesResultSummary, communitiesFailureCopy, type CountedNoun } from "@/components/communities/CommunitiesResults";
import { CommunityCardGrid } from "@/components/communities/CommunityCardGrid";
import { CommunitySearchResults } from "@/components/communities/CommunitySearchResults";
import { groupListHref, type GroupListPath } from "@/components/communities/group-list-url";
import { HallsTabPanel, loadHalls, type HallsLoad } from "@/components/communities/HallsTabPanel";
import { PagerNavLinks } from "@/components/ui/PagerNavLinks";
import { getGroupsDiscovery } from "@/lib/api/groups-discovery-endpoints";
import type { GroupKind, GroupsDiscoveryResponse } from "@/lib/api/types";

const PAGE_SIZE = 24;

/** One server read of a group list: the Halls' or the groups'. */
export interface GroupListLoad {
  /** GET /halls' read, for the Hall list; null otherwise. */
  halls: HallsLoad | null;
  /** GET /groups' read; null when it wasn't made or failed. */
  result: GroupsDiscoveryResponse | null;
  /** Copy for a failed GET /groups read (keyed on the error code), or null. */
  fetchError: string | null;
}

interface GroupListQuery {
  /** The kind of group listed; null for every kind (My communities). */
  kind: GroupKind | null;
  /** My communities: only the viewer's own groups. */
  mine: boolean;
  chain: string | null;
  page: number;
  /** The trimmed name search; when set, nothing is read here (see above). */
  q: string;
  token: string | null;
}

/**
 * The list's server read. Nothing while a name search is set: that one is
 * read in the browser.
 */
export async function loadGroupList({ kind, mine, chain, page, q, token }: GroupListQuery): Promise<GroupListLoad> {
  if (q !== "") return { halls: null, result: null, fetchError: null };
  if (isHallListing(kind, mine)) {
    return { halls: await loadHalls({ chain, page, token }), result: null, fetchError: null };
  }
  try {
    const result = await getGroupsDiscovery(
      { ...(kind !== null ? { kind } : {}), mine, ...(chain !== null ? { chain } : {}), page, page_size: PAGE_SIZE },
      token,
    );
    return { halls: null, result, fetchError: null };
  } catch (err) {
    return { halls: null, result: null, fetchError: communitiesFailureCopy(err) };
  }
}

/** How many the whole list holds, when the server read said; undefined otherwise. */
export function groupListTotal(load: GroupListLoad): number | undefined {
  if (load.halls !== null) return load.halls.result?.pagination.total;
  return load.fetchError === null ? load.result?.pagination.total : undefined;
}

/**
 * The server read worked and listed nothing: on a later page, that page is
 * past the end. False while a name search is set (nothing is read here) and
 * when the read failed.
 */
export function listedNothing(load: GroupListLoad): boolean {
  if (load.halls !== null) return load.halls.result !== null && load.halls.result.items.length === 0;
  return load.result !== null && load.result.items.length === 0;
}

/** Halls without My communities: GET /halls and HallsTabPanel's list. */
function isHallListing(kind: GroupKind | null, mine: boolean): boolean {
  return kind === "hall" && !mine;
}

export function GroupListResults({
  path,
  kind,
  mineOnly,
  chain,
  q,
  page,
  load,
  lede,
  empty,
  counted,
}: {
  path: GroupListPath;
  /** The kind of group listed; null for every kind (My communities). */
  kind: GroupKind | null;
  mineOnly: boolean;
  chain: string | null;
  q: string;
  page: number;
  load: GroupListLoad;
  /** What the list is, above the count; or null. */
  lede: ReactNode;
  /** The list's empty state (a Hall list draws its own). */
  empty: ReactNode;
  /** What the count counts; communities when absent. */
  counted?: CountedNoun | undefined;
}) {
  if (q !== "") {
    return (
      <CommunitySearchResults
        q={q}
        path={path}
        chain={chain}
        mineOnly={mineOnly}
        page={page}
        kind={kind}
        hallsListing={isHallListing(kind, mineOnly)}
        lede={lede}
        empty={empty}
        counted={counted}
      />
    );
  }

  const items = load.result?.items ?? [];
  const pagination = load.result?.pagination ?? null;

  return (
    <>
      <CommunitiesResultSummary lede={lede} total={groupListTotal(load)} q={q} counted={counted} />

      {load.halls !== null ? <HallsTabPanel chain={chain} load={load.halls} q={q} /> : (
        <section aria-labelledby="community-results-heading" className="mx-auto mt-6 max-w-[1440px] px-6 sm:px-8">
          <h2 id="community-results-heading" className="sr-only">{(counted ?? COMMUNITIES_COUNTED).results}</h2>
          {load.fetchError !== null ? (
            <p role="alert" className="bcc-mono text-bcc-text-error">
              {load.fetchError}
            </p>
          ) : items.length === 0 ? (
            empty
          ) : (
            <CommunityCardGrid cards={items.map((item) => item.card)} />
          )}
        </section>
      )}

      {load.halls === null && pagination !== null && pagination.total_pages > 1 && (
        <section className="mx-auto max-w-[1440px] px-6 sm:px-8">
          <PagerNavLinks
            page={pagination.page}
            totalPages={pagination.total_pages}
            hrefFor={(target) => groupListHref(path, { chain, page: target, mine: mineOnly, q })}
          />
        </section>
      )}
    </>
  );
}

/**
 * The shape every group list's empty state takes: a label, a heading, a
 * line of guidance and, when there is one, a way out.
 */
export function GroupListEmptyState({
  label,
  title,
  body,
  action,
}: {
  label: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="bcc-panel mx-auto max-w-xl p-8 text-center">
      <p className="bcc-mono text-bcc-text-safety">{label}</p>
      <h2 className="bcc-stencil mt-2 text-3xl text-bcc-text">{title}</h2>
      <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">{body}</p>
      {action !== undefined && <p className="mt-5">{action}</p>}
    </div>
  );
}
