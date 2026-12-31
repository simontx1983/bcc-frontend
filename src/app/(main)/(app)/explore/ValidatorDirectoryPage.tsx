"use client";

/**
 * Explore ▸ Validators (/explore/validators, Site Structure A): everything
 * on screen. `validators/page.tsx` is its server half. This is the former
 * /validators page, moved; /validators and a bare /directory forward here
 * (src/lib/route-moves.ts). It was Explore's front door at the bare
 * /explore until Chain Halls took that (the owner, 2026-12-18). The other
 * tabs are sibling routes (./, ./validator-communities, ./projects,
 * ./creators).
 *
 * Validators carry an on-chain signal set (status, self-stake, …) the
 * other kinds don't, so this tab exposes those validator-only axes.
 *
 * It reuses the directory's data layer wholesale: the same useDirectory
 * hook (with `kind` locked to "validator") and DirectoryGrid. The only
 * validator-specific pieces are <ValidatorFilters> and the URL surface
 * here, which adds `status` + `min_self_stake` on top of the shared
 * chain/tier/sort/search/good-standing axes.
 *
 * URL searchParams are the single source of truth (sharable +
 * back-button navigable), mirroring the Projects and Creators tabs;
 * lib/directory/validator-list-url.ts reads and writes them. One exception:
 * a searched text that holds a whole address is searched, but kept only
 * here, so a reload forgets it.
 * `kind` is NOT in the URL — it's implied by the route and always sent
 * as "validator".
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";

import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { TIER_OPTIONS, filterOptionLabel } from "@/components/directory/DirectoryFilters";
import { SORT_OPTIONS, STATUS_OPTIONS, ValidatorFilters } from "@/components/directory/ValidatorFilters";
import { DirectoryResults } from "@/components/directory/DirectoryResults";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { FILTER_LABEL_CLASS, filterChipClass } from "@/components/ui/filter-kit";
import { SectionTabs } from "@/components/ui/SectionTabs";
import type { DirectoryFilters as Filters, DirectorySeed } from "@/hooks/useDirectory";
import {
  DEFAULT_VALIDATOR_FILTERS,
  parseValidatorFilters,
  validatorChainListName,
  validatorListHref,
  validatorListTitle,
} from "@/lib/directory/validator-list-url";
import { holdsWholeAddress } from "@/lib/directory/whole-address";
import { SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";
import { StakingPageLink } from "@/components/staking/StakingPageLink";
import { stakingPageHref } from "@/lib/staking/chain-pages";
import { VALIDATOR_CHAIN_CATALOG } from "@/lib/validators/chain-catalog";

import { EXPLORE_SECTION, EXPLORE_TABS } from "./explore-tabs";

const SEARCH_DEBOUNCE_MS = 300;

function ValidatorsPageContent({ seed }: { seed?: DirectorySeed }) {
  const searchParams = useSearchParams();

  const filtersFromUrl = useMemo<Filters>(() => parseValidatorFilters(searchParams), [searchParams]);

  // The searched text the URL leaves out ("" when it left nothing out).
  const [heldQ, setHeldQ] = useState("");
  const addressRef = useRef("");
  const writtenHrefRef = useRef<string | null>(null);

  /** What the list shows. A text in the URL wins: it is newer than a held one. */
  const applied = useMemo<Filters>(
    () => (filtersFromUrl.q === "" && heldQ !== "" ? { ...filtersFromUrl, q: heldQ } : filtersFromUrl),
    [filtersFromUrl, heldQ],
  );

  // Local filter state mirrors the applied filters but lets the search box
  // stay responsive while the URL update is debounced. Non-search axes write
  // the URL synchronously inside handleChange.
  const [filters, setFilters] = useState<Filters>(applied);

  useEffect(() => {
    setFilters(applied);
  }, [applied]);

  const lastAppliedQRef = useRef<string>(filtersFromUrl.q);

  const apply = useCallback((next: Filters) => {
    lastAppliedQRef.current = next.q;
    const text = next.q.trim();
    // A piece of the address, left over while somebody shortens or empties
    // the box, stays out as well.
    const staysOut = holdsWholeAddress(text) || (text !== "" && addressRef.current.includes(text));
    if (holdsWholeAddress(text)) addressRef.current = text;
    if (!staysOut) addressRef.current = "";
    // A text on its way to the URL gets there a moment later: until then the
    // held one stays, or the box would be empty in between.
    if (staysOut || text === "") setHeldQ(staysOut ? next.q : "");
    writtenHrefRef.current = pushFiltersToUrl(staysOut ? { ...next, q: "" } : next);
  }, []);

  // After every change of the URL.
  useEffect(() => {
    if (holdsWholeAddress(filtersFromUrl.q)) {
      // An old link: into the box, out of the URL.
      apply(filtersFromUrl);
      return;
    }
    // No address is searched any more, or a link led to another list, which
    // is not one of our own changes: nothing is held.
    const ownChange = `${window.location.pathname}${window.location.search}` === writtenHrefRef.current;
    if (addressRef.current === "" || !ownChange) setHeldQ("");
  }, [filtersFromUrl, apply]);

  useEffect(() => {
    if (filters.q === lastAppliedQRef.current) {
      return;
    }
    const t = window.setTimeout(() => apply(filters), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [filters, apply]);

  const handleChange = (next: Filters) => {
    setFilters(next);
    if (next.q === filters.q) apply(next);
  };

  const handleClearAll = () => {
    setFilters(DEFAULT_VALIDATOR_FILTERS);
    apply(DEFAULT_VALIDATOR_FILTERS);
  };

  // The server titled the tab for the address it was opened on. A filter
  // change rewrites the URL without asking the server (pushFiltersToUrl), so
  // the tab follows here, from the same function generateMetadata uses.
  const listTitle = validatorListTitle(filtersFromUrl);
  useEffect(() => {
    document.title = SITE_TITLE_TEMPLATE.replace("%s", listTitle);
  }, [listTitle]);

  // Drive the query off the applied filters so a typing user doesn't burn
  // API calls per keystroke. `kind` is always "validator" here.

  return (
    <div className="bcc-page-wide pb-24">
      <div className="max-sm:hidden">
        <RouteRail kicker={"FLOOR \u00a0//\u00a0 EXPLORE"} label={"FILE INDEX \u00a0//\u00a0 ALL VALIDATORS"} />
      </div>

      <SectionHeader
        eyebrow={EXPLORE_SECTION.eyebrow}
        title={validatorChainListName(filtersFromUrl) ?? EXPLORE_SECTION.title}
        lede={EXPLORE_SECTION.lede}
      />

      <SectionTabs label="Explore sections" tabs={EXPLORE_TABS} phoneMenu />

      {/* A chain list that has a "Staking on ..." page says so. */}
      {stakingPageHref(filtersFromUrl.chain) !== null && (
        <div className="mx-auto mt-3 max-w-[1560px] px-4 sm:px-7">
          <StakingPageLink chain={filtersFromUrl.chain} />
        </div>
      )}

      <ActiveFiltersStrip filters={filters} onChange={handleChange} onClearAll={handleClearAll} />

      {/* Filters in a bar above the grid, as Members has them (vibe audit
          #8): a 300px side panel left the grid one card wide at 1440. The
          sticky ActiveFiltersStrip above still says what's applied while
          the grid scrolls. */}
      <div className="mx-auto mt-5 flex max-w-[1560px] flex-col gap-5 px-4 sm:px-7">
        <ValidatorFilters value={filters} onChange={handleChange} />

        <section aria-labelledby="explore-results-heading">
          <h2 id="explore-results-heading" className="sr-only">Validator results</h2>
          <DirectoryResults
            filters={applied}
            // What the URL leaves out, the links below the list leave out too.
            pageHref={(page) => validatorListHref(filtersFromUrl, page)}
            linkQuery={filtersFromUrl.q}
            {...(seed !== undefined ? { seed } : {})}
          />
        </section>

        <ChainLinks current={filtersFromUrl.chain} />
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// ValidatorsRail — top status strip in the same vocabulary as the
// SiteHeader rail and the Explore tabs' FileRail.
// ──────────────────────────────────────────────────────────────────────

// ──────────────────────────────────────────────────────────────────────
// ActiveFiltersStrip — surfaces what's currently applied above the grid.
// `kind` is omitted (always validator here, so it isn't a removable
// filter). Exposed axes: chain, status, search, sort.
// ──────────────────────────────────────────────────────────────────────

function ActiveFiltersStrip({
  filters,
  onChange,
  onClearAll,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
  onClearAll: () => void;
}) {
  const hasAny =
    filters.q !== "" ||
    filters.sort !== "trust" ||
    filters.chain !== null ||
    filters.tier !== null ||
    (filters.status ?? null) !== null;

  if (!hasAny) return null;

  return (
    // Sticky so CLEAR ALL stays reachable without scrolling back to the
    // top. Anchors to the .bcc-col-center scroll container; top parks it
    // just under the fixed SiteHeader (z-200), and the opaque page-bg
    // keeps scrolling cards from bleeding through. Kept to a SINGLE line
    // (chips scroll horizontally, CLEAR ALL pinned) so the sticky band
    // stays short — a wrapping multi-row band would swallow the filter
    // panel's SEARCH field on short result sets.
    <div className="bcc-sticky-under-header sticky top-[var(--bcc-header-h)] z-10 mt-5 border-y border-dashed border-bcc-border bg-[var(--bcc-bg)]">
      <div className="mx-auto flex max-w-[1560px] items-center gap-3 px-4 py-2 sm:px-7">
        {/* Gives way on a phone, so one filter and its ✕ fit on the line. */}
        <span className="bcc-mono hidden shrink-0 text-bcc-text-secondary min-[400px]:inline">FILTER //</span>

        <div className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filters.chain !== null && (
            <FilterChip
              label={`CHAIN · ${filters.chain.toUpperCase()}`}
              onClear={() => onChange({ ...filters, chain: null })}
            />
          )}
          {filters.status !== undefined && filters.status !== null && (
            <FilterChip
              label={`STATUS · ${filterOptionLabel(STATUS_OPTIONS, filters.status).toUpperCase()}`}
              onClear={() => onChange({ ...filters, status: null })}
            />
          )}
          {filters.tier !== null && (
            <FilterChip
              label={filterOptionLabel(TIER_OPTIONS, filters.tier).toUpperCase()}
              onClear={() => onChange({ ...filters, tier: null })}
            />
          )}
          {filters.q !== "" && (
            <FilterChip
              label={`"${filters.q}"`}
              onClear={() => onChange({ ...filters, q: "" })}
            />
          )}
          {filters.sort !== "trust" && (
            <FilterChip
              label={`SORT · ${filterOptionLabel(SORT_OPTIONS, filters.sort).toUpperCase()}`}
              onClear={() => onChange({ ...filters, sort: "trust" })}
            />
          )}
        </div>

        {hasAny && (
          <button
            type="button"
            onClick={onClearAll}
            className="bcc-mono min-h-[44px] shrink-0 text-bcc-text-safety hover:underline"
          >
            CLEAR ALL
          </button>
        )}
      </div>
    </div>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={`Clear filter ${label}`}
      className="bcc-mono inline-flex min-h-[36px] shrink-0 items-center gap-2 whitespace-nowrap rounded-bcc-md border border-bcc-border px-2 py-1 text-bcc-text-secondary transition hover:border-safety hover:text-bcc-text-safety"
    >
      <span>{label}</span>
      <span aria-hidden className="text-bcc-text-muted">✕</span>
    </button>
  );
}

/**
 * Next keeps `useSearchParams` in step with `history.replaceState`. Going
 * through the router instead would ask the server for this page on every
 * filter change and hold the new results back until it answered.
 */
function pushFiltersToUrl(filters: Filters): string {
  const href = validatorListHref(filters);
  window.history.replaceState(null, "", href);
  return href;
}

/**
 * One link per chain's list. The CHAIN dropdown above does the same for a
 * visitor, but a search engine can't use a dropdown: these links are how it
 * reaches each chain's validators.
 */
function ChainLinks({ current }: { current: string | null }) {
  return (
    <nav aria-label="Validators by chain" className="flex flex-col gap-2">
      <p id="explore-chains-label" className={FILTER_LABEL_CLASS}>BROWSE BY CHAIN</p>
      <ChipScrollRow selected={current ?? ""} labelledBy="explore-chains-label">
        {VALIDATOR_CHAIN_CATALOG.map(({ slug, label }) => (
          <Link
            key={slug}
            href={validatorListHref({ ...DEFAULT_VALIDATOR_FILTERS, chain: slug })}
            prefetch={false}
            aria-current={slug === current ? "page" : undefined}
            className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(slug === current)}`}
          >
            {label}
          </Link>
        ))}
      </ChipScrollRow>
    </nav>
  );
}

export function ValidatorDirectoryPage({ seed }: { seed?: DirectorySeed }) {
  return (
    <Suspense>
      <ValidatorsPageContent {...(seed !== undefined ? { seed } : {})} />
    </Suspense>
  );
}
