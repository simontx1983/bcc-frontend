"use client";

/**
 * /members — directory of human members.
 *
 * Sibling to /directory (which lists validator/project/creator entity
 * cards). This one is pure user-rows. Search across handle +
 * display_name; offset pagination via Prev/Next chips.
 *
 * URL state: `?page=N&q=...` — bookmark-friendly + back-button friendly,
 * same pattern /directory uses for its filters. The search input is
 * debounced (~300ms) so typing doesn't burn API calls per keystroke.
 *
 * Empty/error/loading states per §N10 — every surface explicitly
 * handles all three.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, Suspense } from "react";

import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { RankTrustNote } from "@/components/members/RankTrustNote";
import { ScopedSearchField } from "@/components/search/ScopedSearchField";
import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { SearchEverywhereLink } from "@/components/search/SearchEverywhereLink";
import { CardGrid } from "@/components/cards/CardGrid";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { PagerNav } from "@/components/ui/PagerNav";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { withActiveCount } from "@/components/ui/section-tab-counts";
import { useMembers } from "@/hooks/useMembers";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { humanizeCode } from "@/lib/api/errors";
import type {
  MembersResponse,
  MembersTypeCounts,
  MembersTypeFilter,
  MembersVerifiedAxis,
} from "@/lib/api/types";

import { MEMBERS_SECTION, MEMBERS_TABS } from "./members-tabs";

const ZERO_TYPE_COUNTS: MembersTypeCounts = {
  validator: 0,
  project: 0,
  nft: 0,
  dao: 0,
};

const SEARCH_DEBOUNCE_MS = 300;
const PER_PAGE = 24;

const VALID_TYPE_FILTERS: readonly MembersTypeFilter[] = [
  "validator",
  "project",
  "nft",
  "dao",
];

const VALID_VERIFIED_AXES: readonly MembersVerifiedAxis[] = [
  "x",
  "github",
  "wallet",
];

function parseTypeFilter(raw: string | null): MembersTypeFilter | null {
  if (raw === null) return null;
  return (VALID_TYPE_FILTERS as readonly string[]).includes(raw)
    ? (raw as MembersTypeFilter)
    : null;
}

function parseVerifiedAxes(raw: string | null): MembersVerifiedAxis[] {
  if (raw === null || raw === "") return [];
  const parts = raw.split(",").map((s) => s.trim());
  const seen = new Set<string>();
  const out: MembersVerifiedAxis[] = [];
  for (const p of parts) {
    if (
      p !== "" &&
      !seen.has(p) &&
      (VALID_VERIFIED_AXES as readonly string[]).includes(p)
    ) {
      seen.add(p);
      out.push(p as MembersVerifiedAxis);
    }
  }
  return out;
}

// Filter chip palette mirrors the per-type body colors used on member
// cards (the CardFactory dossier's TypedRoleBadge). Active state = full bg fill;
// inactive = neutral cardstock with a subtle 1px ring. Keeps the chips
// readable as filters without competing with the badges below.
const TYPE_CHIP_PALETTE: Record<
  MembersTypeFilter,
  { bg: string; text: string; ring: string }
> = {
  validator: { bg: "var(--owned-type-validator)", text: "var(--bcc-white)",            ring: "ring-[color:var(--owned-type-validator)]/40" },
  project:   { bg: "var(--owned-type-project)",   text: "var(--ink)", ring: "ring-[color:var(--owned-type-project)]/40" },
  nft:       { bg: "var(--owned-type-nft)",       text: "var(--bcc-white)",            ring: "ring-[color:var(--owned-type-nft)]/40" },
  dao:       { bg: "var(--owned-type-dao)",       text: "var(--bcc-white)",            ring: "ring-[color:var(--owned-type-dao)]/40" },
};

const TYPE_FILTER_LABEL: Record<MembersTypeFilter, string> = {
  validator: "VALIDATORS",
  project:   "BUILDERS",
  nft:       "NFT CREATORS",
  dao:       "DAOS",
};

function MembersPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlPage = useMemo(() => {
    const raw = searchParams.get("page");
    const parsed = raw === null ? 1 : Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }, [searchParams]);

  const urlQ = useMemo(() => searchParams.get("q") ?? "", [searchParams]);
  const urlType = useMemo(
    () => parseTypeFilter(searchParams.get("type")),
    [searchParams],
  );
  const urlVerified = useMemo(
    () => parseVerifiedAxes(searchParams.get("verified")),
    [searchParams],
  );

  // Local state for the search input — keeps the box responsive while
  // we debounce the URL update.
  const [localQ, setLocalQ] = useState(urlQ);

  // The q the URL holds now. It follows the URL itself (Back / Forward, a
  // link), not only our own writes: otherwise a q that ARRIVED from the URL
  // looked like typing, and the debounce rewrote the URL 300 ms later with
  // page 1, dropping ?page= and overwriting that history entry.
  const lastUrlQRef = useRef<string>(urlQ);
  useEffect(() => {
    lastUrlQRef.current = urlQ;
    setLocalQ(urlQ);
  }, [urlQ]);

  useEffect(() => {
    if (localQ === lastUrlQRef.current) return;
    const t = window.setTimeout(() => {
      lastUrlQRef.current = localQ;
      pushToUrl(router, {
        page: 1,
        q: localQ,
        type: urlType,
        verified: urlVerified,
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [localQ, router, urlType, urlVerified]);

  const query = useMembers({
    page: urlPage,
    perPage: PER_PAGE,
    q: urlQ,
    type: urlType,
    verified: urlVerified,
    // Every debounced keystroke, chip click and page step is a new query
    // key. Without this each one dropped the grid for "Loading the
    // roster…" and zeroed the role counts, so the chips vanished and came
    // back while typing (F-260 M10). The old rows stay, dimmed, until the
    // new ones land.
    keepPreviousData: true,
  });

  // True while the rows on screen answer the PREVIOUS key.
  const isUpdating = query.isPlaceholderData;

  // The search the rows on screen answer. While `isUpdating` that is the
  // previous one, so the count line must not echo the new `q` over the
  // old rows. Derived during render (React's "adjusting state when a prop
  // changes" pattern), so it never lags the rows by a commit.
  const [shownQ, setShownQ] = useState(urlQ);
  if (query.isSuccess && !isUpdating && shownQ !== urlQ) {
    setShownQ(urlQ);
  }

  // Last good pagination, held locally so a failed page keeps its pager.
  // `keepPreviousData` does not cover this: it backs a PENDING query only,
  // and once the new key fails its status is `error` with no data. Same
  // reasoning as WatchersPanel.
  const [lastPagination, setLastPagination] = useState<
    MembersResponse["pagination"] | undefined
  >(undefined);
  useEffect(() => {
    if (query.data !== undefined) {
      setLastPagination(query.data.pagination);
    }
  }, [query.data]);

  const goToPage = (next: number) => {
    pushToUrl(router, {
      page: next,
      q: urlQ,
      type: urlType,
      verified: urlVerified,
    });
  };

  // Chip click handler — toggles the type filter and resets pagination
  // to page 1 (a new filter set is a new view; landing on page 7 of
  // the previous filter would feel buggy).
  const setTypeFilter = (next: MembersTypeFilter | null) => {
    pushToUrl(router, {
      page: 1,
      q: urlQ,
      type: next,
      verified: urlVerified,
    });
  };

  const toggleVerifiedAxis = (axis: MembersVerifiedAxis) => {
    const next = urlVerified.includes(axis)
      ? urlVerified.filter((a) => a !== axis)
      : [...urlVerified, axis];
    pushToUrl(router, {
      page: 1,
      q: urlQ,
      type: urlType,
      verified: next,
    });
  };

  const hasRefinement = urlVerified.length > 0;
  const clearRefinement = () => {
    pushToUrl(router, {
      page: 1,
      q: urlQ,
      type: urlType,
      verified: [],
    });
  };

  return (
    <div className="bcc-page-wide pb-24">
      <RouteRail kicker={"FLOOR \u00a0//\u00a0 MEMBERS"} label={"FILE INDEX \u00a0//\u00a0 ALL MEMBERS"} />

      <SectionHeader
        eyebrow={MEMBERS_SECTION.eyebrow}
        title={MEMBERS_SECTION.title}
        lede={MEMBERS_SECTION.lede}
      />

      <SectionTabs
        label="Members sections"
        tabs={withActiveCount(MEMBERS_TABS, "/members", query.isSuccess ? query.data.pagination.total : undefined)}
      />

      <section className="mx-auto mt-10 flex max-w-[1560px] flex-col gap-6 px-4 sm:px-7">
        <DirectoryFilterPanel label="Member filters">
          {/* Scoped to members (Structure A §9). GET /members caps q at 64. */}
          <div className="w-full">
            <ScopedSearchField
              label="SEARCH"
              placeholder="Search members by name or @handle…"
              value={localQ}
              onChange={setLocalQ}
              onClear={() => setLocalQ("")}
              maxLength={64}
            />
          </div>
          <TypeFilterRow
            active={urlType}
            counts={query.isSuccess ? query.data.type_counts : ZERO_TYPE_COUNTS}
            onSelect={setTypeFilter}
          />
          <RefineRow
            activeVerified={urlVerified}
            hasRefinement={hasRefinement}
            onToggleVerified={toggleVerifiedAxis}
            onClear={clearRefinement}
          />
        </DirectoryFilterPanel>
        <RankTrustNote />
      </section>

      <section aria-labelledby="members-results-heading" className="mx-auto mt-8 max-w-[1560px] px-4 sm:px-7">
        <h2 id="members-results-heading" className="sr-only">Member results</h2>
        {/* ALWAYS mounted and empty when idle: a live region inserted
            already holding its text is often not read (see
            DirectoryThrottleNotice). The dimmed rows say "updating" to
            sighted users; this says it to everyone else. */}
        <p role="status" className="sr-only">
          {isUpdating ? "Updating the roster…" : ""}
        </p>

        {/* A first load, or an update whose previous answer was empty:
            an empty sheet answering the OLD filters must not stand in for
            the new ones (it would claim "no validators" under a new
            filter that has some). */}
        {(query.isPending || (isUpdating && query.data.items.length === 0)) && (
          <p className="bcc-mono text-bcc-text-secondary">Loading the roster…</p>
        )}

        {query.isError && (
          <>
            <div className="bcc-paper p-6">
              <LoadFailure
                surface="paper"
                /* §γ — copy is keyed on err.code; never render err.message. */
                message={humanizeCode(
                  query.error,
                  {
                    bcc_unauthorized: "Sign in to browse the roster.",
                    bcc_rate_limited: "Loading too fast — give it a moment and try again.",
                    bcc_unavailable: "The roster is temporarily unavailable. Try again shortly.",
                  },
                  "Couldn't load the roster. Try again in a moment.",
                )}
                onRetry={() => void query.refetch()}
              />
            </div>

            {/* A failed page must not strand the operator. `page` is in the
                query key and the hook has no placeholderData, so a failed
                page N carries no data and this pager would otherwise unmount
                — taking PREV with it and leaving the URL as the only way
                back. Rendered at the requested page against the last good
                total, so PREV steps to a page that worked. */}
            {lastPagination !== undefined && (
              <PagerNav
                page={urlPage}
                totalPages={lastPagination.total_pages}
                onPageChange={goToPage}
              />
            )}
          </>
        )}

        {query.isSuccess &&
          !isUpdating &&
          query.data.items.length === 0 &&
          (urlType !== null ? (
            <RosterFilterEmpty
              activeType={urlType}
              counts={query.data.type_counts}
              onSelectType={setTypeFilter}
            />
          ) : hasRefinement ? (
            <RosterRefinementEmpty onClear={clearRefinement} query={urlQ} />
          ) : (
            <RosterEmpty hasSearch={urlQ !== ""} query={urlQ} />
          ))}

        {query.isSuccess && query.data.items.length > 0 && (
          <div
            aria-busy={isUpdating}
            className={
              "motion-safe:transition-opacity motion-safe:duration-bcc-fast" +
              (isUpdating ? " opacity-60" : "")
            }
          >
            <p className="bcc-mono mb-4 text-bcc-text-secondary">
              {query.data.pagination.total} MEMBER
              {query.data.pagination.total === 1 ? "" : "S"}
              {shownQ !== "" && ` MATCHING "${shownQ.toUpperCase()}"`}
            </p>
            <CardGrid cards={query.data.items} />
            <PagerNav
              page={query.data.pagination.page}
              totalPages={query.data.pagination.total_pages}
              onPageChange={goToPage}
            />
          </div>
        )}
      </section>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// TypeFilterRow — "ALL / VALIDATORS / BUILDERS / NFT CREATORS / DAOS"
// chip strip. Each filter chip lights up in its canonical type color
// when active (mirrors the per-type body colors used on member cards),
// matches the existing filter-chip pattern of "active = full fill".
// State is held in the URL (?type=...); this component is stateless.
// ──────────────────────────────────────────────────────────────────────

function TypeFilterRow({
  active,
  counts,
  onSelect,
}: {
  active: MembersTypeFilter | null;
  counts: MembersTypeCounts;
  onSelect: (next: MembersTypeFilter | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span id="members-role-label" className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
        FILTER BY ROLE
      </span>
      {/* One sideways line on a phone, as in the other directories. */}
      <ChipScrollRow selected={active ?? "all"} labelledBy="members-role-label">
        <FilterChip
          isActive={active === null}
          onClick={() => onSelect(null)}
          activeStyle={{ background: "var(--ink)", color: "var(--cardstock)" }}
          label="ALL"
        />
        {VALID_TYPE_FILTERS.map((type) => {
          const palette = TYPE_CHIP_PALETTE[type];
          const count = counts[type];
          const isActive = active === type;
          // Hide zero-count chips unless they're the currently-active
          // filter — preserve the active chip even at 0 so the viewer
          // can deselect (e.g., they had `?type=dao` and the count
          // dropped to 0 between renders).
          if (count === 0 && !isActive) {
            return null;
          }
          return (
            <FilterChip
              key={type}
              isActive={isActive}
              onClick={() => onSelect(isActive ? null : type)}
              activeStyle={{ background: palette.bg, color: palette.text }}
              label={`${TYPE_FILTER_LABEL[type]} · ${count}`}
            />
          );
        })}
      </ChipScrollRow>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// RefineRow — secondary chip strip for filter axes that aren't a
// kind-of-member (those live in TypeFilterRow above). The two axes
// it carries today is verification state (multi-select). The rank
// filter was removed in contract v1.36 — the server ignored it.
// GitHub verified" narrows further).
//
// Layout intent: visually quiet — verification
// pills on a second line, both labelled. A "CLEAR" affordance only
// renders while at least one refinement is active so the row stays
// minimal at rest.
// ──────────────────────────────────────────────────────────────────────

const VERIFIED_AXIS_LABEL: Record<MembersVerifiedAxis, string> = {
  x:      "X VERIFIED",
  github: "GITHUB VERIFIED",
  wallet: "WALLET VERIFIED",
};

// Active-state palette — neutral cardstock against the dark flow.
// Verifications
// share the same shade so the AND-stack reads as one set of facts
// about a single member rather than four competing signals.
const REFINE_ACTIVE_STYLE = {
  background: "var(--cardstock)",
  color:      "var(--ink)",
};

function RefineRow({
  activeVerified,
  hasRefinement,
  onToggleVerified,
  onClear,
}: {
  activeVerified: MembersVerifiedAxis[];
  hasRefinement: boolean;
  onToggleVerified: (axis: MembersVerifiedAxis) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
          REFINE
        </span>
        {hasRefinement && (
          <button
            type="button"
            onClick={onClear}
            className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary underline-offset-2 transition hover:text-bcc-text hover:underline"
          >
            CLEAR REFINEMENT
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span id="members-verified-label" className="bcc-mono text-[9px] tracking-[0.20em] text-bcc-text-secondary">
          VERIFICATIONS
        </span>
        <ChipScrollRow selected={activeVerified.join(",")} labelledBy="members-verified-label">
          {VALID_VERIFIED_AXES.map((axis) => {
            const isActive = activeVerified.includes(axis);
            return (
              <FilterChip
                key={axis}
                isActive={isActive}
                onClick={() => onToggleVerified(axis)}
                activeStyle={REFINE_ACTIVE_STYLE}
                label={VERIFIED_AXIS_LABEL[axis]}
              />
            );
          })}
        </ChipScrollRow>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// RosterFilterEmpty — filter-specific empty state. Renders when the
// user has a `?type=...` filter active AND the result set is empty.
// Suggests alternative filters that DO have results so the user has a
// concrete next click instead of a dead end.
//
// Cold-start fallback: when every type is at zero (brand-new instance),
// the suggestion strip collapses to a single "Show all members"
// affordance — no list of zero-count chips.
// ──────────────────────────────────────────────────────────────────────

const TYPE_EMPTY_COPY: Record<MembersTypeFilter, { heading: string; body: string }> = {
  validator: {
    heading: "No validators on the floor yet.",
    body: "When members claim validator pages, they'll show up here. Want to be first? Spin up a node and tag your page.",
  },
  project: {
    heading: "No builders on the floor yet.",
    body: "When members ship a project page, they'll show up here. Got something on the workbench? Claim it.",
  },
  nft: {
    heading: "No NFT creators on the floor yet.",
    body: "When members claim an NFT-collection page, they'll show up here. Cooking a drop? Get a page on file.",
  },
  dao: {
    heading: "No DAOs on the floor yet.",
    body: "When members claim a DAO page, they'll show up here. Running a coordination layer? Get it on the floor.",
  },
};

function RosterFilterEmpty({
  activeType,
  counts,
  onSelectType,
}: {
  activeType: MembersTypeFilter;
  counts: MembersTypeCounts;
  onSelectType: (next: MembersTypeFilter | null) => void;
}) {
  const copy = TYPE_EMPTY_COPY[activeType];

  // Suggestions = the OTHER types with at least one user. Render in
  // canonical order (validator → project → nft → dao); skip the active
  // type since the user already knows it's empty.
  const suggestions = VALID_TYPE_FILTERS.filter(
    (t) => t !== activeType && counts[t] > 0,
  );

  return (
    <div className="bcc-paper mx-auto max-w-2xl p-8 text-center">
      <p className="bcc-mono mb-2 text-bcc-text-safety">QUIET FLOOR</p>
      <h2 className="bcc-stencil text-3xl text-ink">{copy.heading}</h2>
      <p className="mt-3 font-serif italic leading-relaxed text-ink-soft">
        {copy.body}
      </p>

      {suggestions.length > 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3">
          <span className="bcc-mono text-[10px] tracking-[0.24em] text-ink-soft">
            TRY ONE OF THESE
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {suggestions.map((type) => {
              const palette = TYPE_CHIP_PALETTE[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onSelectType(type)}
                  className="bcc-mono px-3 py-1.5 text-[10px] tracking-[0.18em] transition hover:opacity-90"
                  style={{ background: palette.bg, color: palette.text }}
                >
                  {TYPE_FILTER_LABEL[type]} · {counts[type]}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onSelectType(null)}
          className="bcc-mono mt-6 inline-flex items-center gap-2 border border-cardstock-edge bg-cardstock px-3 py-1.5 text-[10px] tracking-[0.18em] text-ink transition hover:bg-cardstock-deep/40"
        >
          SHOW ALL MEMBERS
        </button>
      )}
    </div>
  );
}

function FilterChip({
  isActive,
  onClick,
  activeStyle,
  label,
}: {
  isActive: boolean;
  onClick: () => void;
  activeStyle: { background: string; color: string };
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      // 36px, as every directory's chips, with a 44px tap area; the row
      // (ChipScrollRow) leaves room for it.
      className={
        `${HIT_AREA_44} bcc-mono inline-flex min-h-[36px] items-center px-3 py-1.5 text-[10px] tracking-[0.18em] transition ` +
        (isActive
          ? ""
          : "border border-bcc-border bg-bcc-surface-hover text-bcc-text-secondary hover:bg-bcc-surface-active")
      }
      style={isActive ? activeStyle : undefined}
    >
      {label}
    </button>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Rail — top status strip mirroring /directory's vocabulary.
// ──────────────────────────────────────────────────────────────────────

// ──────────────────────────────────────────────────────────────────────
// Empty state — different copy when the user has searched vs. when the
// roster is genuinely empty.
// ──────────────────────────────────────────────────────────────────────

// ──────────────────────────────────────────────────────────────────────
// RosterRefinementEmpty — fired when no member matches the active
// verifications combo (and no `?type=...` is set, since that
// case is handled by RosterFilterEmpty above). Offers a single
// "clear refinement" affordance — the refinement axes don't have
// type_counts, so we can't suggest specific alternative chips the
// way RosterFilterEmpty does.
// ──────────────────────────────────────────────────────────────────────

function RosterRefinementEmpty({ onClear, query }: { onClear: () => void; query: string }) {
  return (
    <div className="bcc-paper mx-auto max-w-2xl p-8 text-center">
      <p className="bcc-mono mb-2 text-bcc-text-safety">NO MATCHES</p>
      <h2 className="bcc-stencil text-3xl text-ink">
        Nobody matches that combination.
      </h2>
      <p className="mt-3 font-serif italic leading-relaxed text-ink-soft">
        Try loosening a refinement — fewer verifications.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="bcc-mono mt-6 inline-flex items-center gap-2 border border-cardstock-edge bg-cardstock px-3 py-1.5 text-[10px] tracking-[0.18em] text-ink transition hover:bg-cardstock-deep/40"
      >
        CLEAR REFINEMENT
      </button>
      <div>
        <SearchEverywhereLink query={query} surface="paper" />
      </div>
    </div>
  );
}

function RosterEmpty({ hasSearch, query }: { hasSearch: boolean; query: string }) {
  if (hasSearch) {
    return (
      <div className="bcc-paper mx-auto max-w-2xl p-8 text-center">
        <p className="bcc-mono mb-2 text-bcc-text-safety">NO MATCHES</p>
        <h2 className="bcc-stencil text-3xl text-ink">
          Nobody by that name on the floor.
        </h2>
        <p className="mt-3 font-serif italic leading-relaxed text-ink-soft">
          Try a different handle, or clear the search to see everyone.
        </p>
        <SearchEverywhereLink query={query} surface="paper" />
      </div>
    );
  }
  return (
    <div className="bcc-paper mx-auto max-w-2xl p-8 text-center">
      <p className="bcc-mono mb-2 text-bcc-text-safety">QUIET ROSTER</p>
      <h2 className="bcc-stencil text-3xl text-ink">
        No members on file yet.
      </h2>
      <p className="mt-3 font-serif italic leading-relaxed text-ink-soft">
        Once members start signing up, they&apos;ll show up here.
      </p>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// URL helpers — keep query state in the URL so a refresh / back-button
// trip lands the user on the same view.
// ──────────────────────────────────────────────────────────────────────

interface UrlState {
  page: number;
  q: string;
  type: MembersTypeFilter | null;
  verified: MembersVerifiedAxis[];
}

function pushToUrl(
  router: ReturnType<typeof useRouter>,
  state: UrlState,
): void {
  const params = new URLSearchParams();
  if (state.page > 1) {
    params.set("page", String(state.page));
  }
  if (state.q !== "") {
    params.set("q", state.q);
  }
  if (state.type !== null) {
    params.set("type", state.type);
  }
  if (state.verified.length > 0) {
    // Sorted CSV — matches the server's normaliseVerifiedAxes parser
    // and keeps URL identity stable regardless of click order.
    params.set("verified", [...state.verified].sort().join(","));
  }
  const qs = params.toString();
  router.replace(qs !== "" ? `/members?${qs}` : "/members", { scroll: false });
}

export default function MembersPage() { return <Suspense><MembersPageContent /></Suspense>; }
