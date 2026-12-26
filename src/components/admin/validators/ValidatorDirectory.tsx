"use client";

/**
 * ValidatorDirectory — every validator page, its ownership state, and who
 * owns it. Read-only: each row's title links to the page view
 * (/admin/validators/<page_id>), where owners are linked and revoked.
 * A row whose owner the server has locked for staff
 * (`owner.locked_for_staff === true`) carries a Locked marker.
 *
 * Filters (all server-side, via useAdminValidatorDirectory):
 *   - chain tabs, one per entry in the response's `chains` facet, plus
 *     "All chains"; each shows its page total;
 *   - state chips (All / Unclaimed / Wallet Verified / Verified by BCC /
 *     Conflict) with counts from the selected chain's facet entry;
 *   - a search box, debounced 200ms (the ModerationQueue beat).
 *
 * The filters live in the URL (`?chain=&state=&q=`), so opening a page and
 * going back, a reload and a shared link all keep them. They are written
 * with `history.replaceState`, which `useSearchParams` follows: no round
 * trip to the server, no extra step for Back. The page must render this
 * inside <Suspense>.
 *
 * The facet is remembered from the last answer, so the tabs and counts
 * stay on screen while a new filter set loads; the rows below show
 * skeletons until it lands.
 *
 * No business logic: the state, the owner's verification and "wallet
 * claim possible" are all server-decided. All chains shows the server's
 * unique `total_counts`; the only arithmetic here is a tab's total, the sum
 * of its own state counts.
 */

import type { Route } from "next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { AdminField } from "@/components/admin/validators/AdminField";
import {
  AdminEmptyState,
  AdminListSkeleton,
  AdminLoadMore,
} from "@/components/admin/validators/AdminListStates";
import {
  AdminReadFailure,
  adminReadFailureCopy,
} from "@/components/admin/validators/AdminReadFailure";
import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import {
  STATE_LABEL,
  STATE_ORDER,
  verificationLabel,
} from "@/components/admin/validators/labels";
import {
  LockedMarker,
  lockedForStaff,
  OWNER_RECORD_MISSING_COPY,
  OwnerRecordMissingMarker,
  ownerRecordMissing,
  StatePill,
} from "@/components/admin/validators/StatePill";
import { FilterChipRow } from "@/components/ui/FilterChipRow";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { TabRail } from "@/components/ui/TabRail";
import {
  useAdminValidatorDirectory,
  type AdminValidatorDirectoryFilters,
} from "@/hooks/useAdminValidators";
import { useRovingTabs } from "@/hooks/useRovingTabs";
import { isAdminDenial, isAdminToolUnavailable } from "@/lib/api/admin-errors";
import type {
  AdminValidatorDirectoryItem,
  AdminValidatorDirectoryResponse,
  AdminValidatorPageState,
  AdminValidatorStateCounts,
} from "@/lib/api/types";

const SUBJECT = "The validator directory";

/** Tab key for "no chain filter". `*` is never a chain slug. */
const ALL_CHAINS = "*";

/** The longest search word the server takes. */
const MAX_Q = 200;

/** The filters in the address. A value the server would refuse is no filter. */
function filtersFrom(params: Pick<URLSearchParams, "get">): AdminValidatorDirectoryFilters {
  const chain = params.get("chain") ?? "";
  const state = params.get("state");
  const q = (params.get("q") ?? "").trim();
  return {
    chain: /^[a-z0-9-]{1,100}$/.test(chain) ? chain : null,
    state: STATE_ORDER.find((known) => known === state) ?? null,
    q: q.length <= MAX_Q ? q : "",
  };
}

function writeFilters(patch: Partial<AdminValidatorDirectoryFilters>): void {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

const ZERO_COUNTS: AdminValidatorStateCounts = {
  unclaimed: 0,
  wallet_verified: 0,
  staff_verified: 0,
  conflict: 0,
};

function totalOf(counts: AdminValidatorStateCounts): number {
  return STATE_ORDER.reduce((sum, state) => sum + counts[state], 0);
}

/** The part of a directory answer the tabs and chips read. */
type DirectoryFacet = Pick<AdminValidatorDirectoryResponse, "chains" | "total_counts">;

/**
 * All chains reads the server's unique page totals. Adding up the chain
 * facets would count a page with validators on two chains twice.
 */
function countsFor(facet: DirectoryFacet, chain: string | null): AdminValidatorStateCounts {
  if (chain === null) return facet.total_counts;
  return facet.chains.find((c) => c.slug === chain)?.counts ?? ZERO_COUNTS;
}

export function ValidatorDirectory() {
  const filters = filtersFrom(useSearchParams());

  const [qDraft, setQDraft] = useState(filters.q);
  // The search word this box last put in the address. Any other word there
  // came from outside (the menu link, Back) and replaces the draft.
  const writtenQ = useRef(filters.q);
  useEffect(() => {
    if (filters.q === writtenQ.current) return;
    writtenQ.current = filters.q;
    setQDraft(filters.q);
  }, [filters.q]);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const next = qDraft.trim();
      if (next === writtenQ.current) return;
      writtenQ.current = next;
      writeFilters({ q: next });
    }, 200);
    return () => window.clearTimeout(id);
  }, [qDraft]);

  const query = useAdminValidatorDirectory(filters);

  const freshFacet = query.data?.pages[0];
  const [lastFacet, setLastFacet] = useState<DirectoryFacet | null>(null);
  useEffect(() => {
    if (freshFacet !== undefined) {
      setLastFacet({ chains: freshFacet.chains, total_counts: freshFacet.total_counts });
    }
  }, [freshFacet]);
  const facet: DirectoryFacet | null = freshFacet ?? lastFacet;

  const selectChain = useCallback((key: string) => {
    writeFilters({ chain: key === ALL_CHAINS ? null : key });
  }, []);
  const selectState = useCallback((state: AdminValidatorPageState | null) => {
    writeFilters({ state });
  }, []);
  const clearFilters = useCallback(() => {
    writeFilters({ chain: null, state: null, q: "" });
    // Also a word still too fresh to be in the address: its timer would
    // bring it back.
    setQDraft("");
  }, []);

  const tabs = useMemo(
    () =>
      facet === null
        ? []
        : [
            { key: ALL_CHAINS, label: "All chains", total: totalOf(countsFor(facet, null)) },
            ...facet.chains.map((c) => ({ key: c.slug, label: c.name, total: totalOf(c.counts) })),
          ],
    [facet],
  );
  const tabKeys = useMemo(() => tabs.map((t) => t.key), [tabs]);
  const { setRef, onKeyDown } = useRovingTabs<string>(tabKeys, selectChain);

  const idPrefix = useId();
  const searchId = `${idPrefix}-search`;
  const panelId = `${idPrefix}-panel`;
  const activeKey = filters.chain ?? ALL_CHAINS;
  const activeIndex = tabKeys.indexOf(activeKey);

  // An admin denial or a missing route is the server's answer for every
  // filter, so nothing else on this screen is usable.
  if (
    (query.isLoadingError || query.isRefetchError) &&
    (isAdminDenial(query.error) || isAdminToolUnavailable(query.error))
  ) {
    return (
      <AdminReadFailure error={query.error} subject={SUBJECT} onRetry={() => void query.refetch()} />
    );
  }

  const stateCounts = facet === null ? null : countsFor(facet, filters.chain);
  const stateOptions =
    stateCounts === null
      ? []
      : [
          { value: null, label: `All · ${totalOf(stateCounts)}` },
          ...STATE_ORDER.map((state) => ({
            value: state,
            label: `${STATE_LABEL[state]} · ${stateCounts[state]}`,
          })),
        ];

  const filtersActive = filters.chain !== null || filters.state !== null || filters.q !== "";

  let results: React.ReactNode;
  if (query.isPending) {
    results = <AdminListSkeleton label="Loading validator pages…" rowClassName="h-44" />;
  } else if (query.isLoadingError) {
    results = (
      <AdminReadFailure error={query.error} subject={SUBJECT} onRetry={() => void query.refetch()} />
    );
  } else {
    const items = query.data.pages.flatMap((page) => page.items);
    results = (
      <>
        {/* A failed REFRESH keeps the rows and offers the recovery beside them. */}
        {query.isRefetchError && (
          <div className="bcc-panel">
            <LoadFailure
              message={adminReadFailureCopy(query.error, SUBJECT)}
              onRetry={() => void query.refetch()}
            />
          </div>
        )}

        {/* "Nothing here" is a claim about the server; a failed read doesn't support it. */}
        {items.length === 0 ? (
          query.isError ? null : filtersActive ? (
            <AdminEmptyState
              eyebrow="NO MATCHES"
              heading="No validator pages match."
              body="Try another chain or state, or clear the search."
              action={{ label: "CLEAR FILTERS", onClick: clearFilters }}
            />
          ) : (
            <AdminEmptyState
              eyebrow="EMPTY DIRECTORY"
              heading="No validator pages yet."
              body="Validator pages show up here once they are indexed."
            />
          )
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <DirectoryRow key={item.page_id} item={item} />
            ))}
          </ul>
        )}

        {/* Cursor safety: while the NEXT page is failed, Load more is
            withdrawn so it cannot skip the page that failed. Retry
            re-requests that same page. */}
        {query.isFetchNextPageError ? (
          <AdminReadFailure
            error={query.error}
            subject={SUBJECT}
            onRetry={() => void query.fetchNextPage()}
          />
        ) : (
          query.hasNextPage && (
            <AdminLoadMore
              loading={query.isFetchingNextPage}
              onLoadMore={() => void query.fetchNextPage()}
            />
          )
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {tabs.length > 0 && (
        <TabRail activeKey={activeKey}>
          <div
            role="tablist"
            aria-label="Chains"
            // Scrolls below `sm` (bleeding to the page container's px-6
            // edge), wraps from `sm` up so no chain hides past the edge.
            className="-mx-6 flex items-center gap-x-1 overflow-x-auto border-b border-bcc-border px-6 sm:mx-0 sm:flex-wrap sm:px-0"
          >
            {tabs.map((tab, index) => {
              const active = tab.key === activeKey;
              return (
                <button
                  key={tab.key}
                  ref={setRef(tab.key)}
                  type="button"
                  role="tab"
                  id={`${idPrefix}-tab-${index}`}
                  aria-selected={active}
                  {...(active ? { "aria-controls": panelId } : {})}
                  // A chain from an old link may have no tab: Tab still
                  // has to reach the row.
                  tabIndex={active || (activeIndex < 0 && index === 0) ? 0 : -1}
                  onClick={() => selectChain(tab.key)}
                  onKeyDown={(e) => onKeyDown(e, index)}
                  className="bcc-tab shrink-0"
                >
                  {tab.label}
                  <span className="bcc-tab-count">{tab.total}</span>
                </button>
              );
            })}
          </div>
        </TabRail>
      )}

      <div
        className="flex flex-col gap-4"
        {...(tabs.length > 0
          ? {
              role: "tabpanel",
              id: panelId,
              ...(activeIndex >= 0 ? { "aria-labelledby": `${idPrefix}-tab-${activeIndex}` } : {}),
            }
          : {})}
      >
        <section aria-label="Directory filters" className="bcc-panel flex flex-col gap-5 p-5">
          {stateOptions.length > 0 && (
            <FilterChipRow
              label="STATE"
              options={stateOptions}
              selected={filters.state}
              onSelect={selectState}
            />
          )}
          <div className="flex flex-col gap-2">
            <label
              htmlFor={searchId}
              className="bcc-mono text-[10px] tracking-[0.2em] text-bcc-text-secondary"
            >
              SEARCH
            </label>
            <input
              id={searchId}
              type="search"
              value={qDraft}
              maxLength={MAX_Q}
              onChange={(e) => setQDraft(e.target.value)}
              placeholder="Search validator pages…"
              className="bcc-mono min-h-[44px] w-full bg-bcc-input-bg px-3 py-2 text-sm text-bcc-text placeholder:text-bcc-text-placeholder focus:outline-none ring-1 ring-bcc-input-border focus:ring-2 focus:ring-bcc-accent"
            />
          </div>
        </section>

        {results}
      </div>
    </div>
  );
}

function DirectoryRow({ item }: { item: AdminValidatorDirectoryItem }) {
  // Checked before `owner`: a flagged row shows no owner, whatever it carries.
  const recordMissing = ownerRecordMissing(item);
  return (
    <li className="bcc-panel flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="bcc-stencil min-w-0 break-words text-xl text-bcc-text">
          <Link href={`/admin/validators/${item.page_id}` as Route} className="hover:underline">
            {item.title}
          </Link>
        </h2>
        <span className="flex flex-wrap items-center gap-2">
          {recordMissing && <OwnerRecordMissingMarker />}
          {!recordMissing && lockedForStaff(item.owner) && <LockedMarker />}
          <StatePill state={item.state} />
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <AdminField label="Chain">{item.chain.name}</AdminField>
        <AdminField label="Wallet claim possible">
          {item.wallet_claim_possible ? "Yes" : "No"}
        </AdminField>
        <AdminField
          label={item.operator_addresses.length > 1 ? "Operator addresses" : "Operator address"}
          wide
        >
          {item.operator_addresses.length === 0 ? (
            <span className="font-serif italic text-bcc-text-secondary">None on record</span>
          ) : (
            <ul className="flex flex-col gap-1">
              {item.operator_addresses.map((address) => (
                <li key={address}>
                  <code className="bcc-mono block break-all text-[11px] text-bcc-text">
                    {address}
                  </code>
                </li>
              ))}
            </ul>
          )}
        </AdminField>
        <AdminField label="Owner" wide>
          {recordMissing ? (
            <span className="flex flex-col gap-1">
              <span className="font-serif italic text-bcc-text-secondary">Owner record missing</span>
              <span className="text-[12px] text-bcc-text-secondary">{OWNER_RECORD_MISSING_COPY}</span>
            </span>
          ) : item.owner === null ? (
            <span className="font-serif italic text-bcc-text-secondary">No owner</span>
          ) : (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <AdminUserChip user={item.owner.user} />
              <span className="bcc-mono text-[10px] tracking-[0.16em] text-bcc-text-secondary">
                VIA {verificationLabel(item.owner.verification).toUpperCase()}
              </span>
            </span>
          )}
        </AdminField>
      </dl>

      {item.uncovered_validator_count > 0 && (
        <p className="bcc-mono text-[11px] tracking-[0.12em] text-bcc-text-secondary">
          Uncovered validators: {item.uncovered_validator_count}
        </p>
      )}
    </li>
  );
}
