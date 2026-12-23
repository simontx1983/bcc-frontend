"use client";

/**
 * SearchResultsPage — /search top-level surface.
 *
 * Three states:
 *   - With `?q=…`: 4-tab multi-vertical results (All / Explore /
 *     Members / Communities). Tab state lives in URL (`?tab=…`) so
 *     refresh and deep links work — same pattern as
 *     [DisputesRoom](../disputes/DisputesRoom.tsx).
 *   - With a `?q=` under the search floor: a sheet saying so.
 *   - Without a query: landing state shows the trending list as a
 *     single panel (no tabs) so the page never feels empty.
 *
 * Hooks fire in parallel on mount, so switching tabs is instant after
 * the first paint (React Query cache hit). The "All" tab is composed
 * client-side from the three vertical queries — one less network
 * request than calling cards/search separately, and the row shapes
 * carry more fields than SearchSuggestion (tier, description, etc.)
 * which the wider page-level cards need.
 *
 * Reduced motion: tab transitions use the `motion-safe:` variant
 * (matches the codebase convention at FeedTabs and elsewhere).
 */

import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import {
  GroupRow,
  ProjectRow,
  SearchLoadFailure,
  SearchResultsTab,
  TooShortTile,
  UserRow,
  VERTICAL_NOUN,
} from "@/components/search/SearchResultsTab";
import { FilterChipRow } from "@/components/ui/FilterChipRow";
import { useSearchGroups } from "@/hooks/useSearchGroups";
import { useSearchProjects } from "@/hooks/useSearchProjects";
import { SEARCH_MIN_LENGTH } from "@/hooks/useSearchTerm";
import { useSearchUsers } from "@/hooks/useSearchUsers";
import { useTrendingSearches } from "@/hooks/useTrendingSearches";
import { useRovingTabs } from "@/hooks/useRovingTabs";
import { TabRail } from "@/components/ui/TabRail";
import type {
  GroupSearchResult,
  ProjectSearchResult,
  UserSearchResult,
} from "@/lib/api/types";

type TabKey = "all" | "projects" | "users" | "groups";
const VALID_TABS: readonly TabKey[] = [
  "all",
  "projects",
  "users",
  "groups",
] as const;
const DEFAULT_TAB: TabKey = "all";

interface SearchResultsPageProps {
  query: string;
}

export function SearchResultsPage({ query }: SearchResultsPageProps) {
  const trimmed = query.trim();
  const hasQuery = trimmed.length > 0;

  if (!hasQuery) return <TrendingLanding />;
  if (trimmed.length < SEARCH_MIN_LENGTH) return <TooShortTile query={trimmed} />;
  // Keyed on the query: a new search from the header box is a fresh
  // mount, so its verticals fire at once (no debounce wait) and never
  // show the previous search's rows, under keepPreviousData, beneath
  // "RESULTS FOR" the new one.
  return <ResultsView key={trimmed} query={trimmed} />;
}

// ─────────────────────────────────────────────────────────────────────
// Query-driven view
// ─────────────────────────────────────────────────────────────────────

function ResultsView({ query }: { query: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tab: TabKey = useMemo(() => {
    const raw = searchParams.get("tab");
    return VALID_TABS.includes(raw as TabKey) ? (raw as TabKey) : DEFAULT_TAB;
  }, [searchParams]);

  const setTab = (next: TabKey): void => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === DEFAULT_TAB) {
      params.delete("tab");
    } else {
      params.set("tab", next);
    }
    const qs = params.toString();
    router.replace((qs !== "" ? `/search?${qs}` : "/search") as Route, {
      scroll: false,
    });
  };

  // Category filter for the Projects tab, held in the URL (`?type=`) the
  // same way `?tab=` is. Only applied when the Projects tab is active — the
  // All tab stays an unfiltered overview.
  // `|| null` folds a bare `?type=` (empty value) into the All state.
  const rawType = searchParams.get("type") || null;
  const setType = (next: string | null): void => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === null) {
      params.delete("type");
    } else {
      params.set("type", next);
    }
    const qs = params.toString();
    router.replace((qs !== "" ? `/search?${qs}` : "/search") as Route, {
      scroll: false,
    });
  };

  // Fire all three verticals in parallel. The currently-inactive tabs'
  // queries warm the React Query cache so tab-switch is instant.
  // The projects query is only type-filtered while the Projects tab is
  // active, so the All tab and the other verticals are never narrowed.
  const projectsType = tab === "projects" && rawType !== null ? rawType : null;
  const projects = useSearchProjects(
    query,
    projectsType !== null ? { type: projectsType } : {},
  );
  const users = useSearchUsers(query);
  const groups = useSearchGroups(query);

  // Canonical category list comes from the projects response (always the
  // full set for a valid/absent type). A `?type=` that isn't a live
  // category slug is treated as "All" so a stale/hand-edited link can't
  // strand the user on an empty, unrecoverable filtered view.
  const categories = projects.data?.categories ?? [];
  const selectedType =
    rawType !== null && categories.some((c) => c.slug === rawType)
      ? rawType
      : null;

  const anyLoading = projects.isLoading || users.isLoading || groups.isLoading;

  // The verticals that failed, for the All tab: a failure must never read
  // as "Nothing found", and must name what is missing when the rest
  // loaded. Retry refetches the failed ones only.
  const failed = [
    { noun: VERTICAL_NOUN.projects, isError: projects.isError, refetch: projects.refetch },
    { noun: VERTICAL_NOUN.users, isError: users.isError, refetch: users.refetch },
    { noun: VERTICAL_NOUN.groups, isError: groups.isError, refetch: groups.refetch },
  ].filter((v) => v.isError);
  const retryFailed = (): void => {
    for (const v of failed) void v.refetch();
  };
  const counts = {
    all: failed.length > 0 ? null :
      (projects.data?.results.length ?? 0) +
      (users.data?.results.length ?? 0) +
      (groups.data?.results.length ?? 0),
    projects: projects.isError ? null : projects.data?.results.length ?? 0,
    users: users.isError ? null : users.data?.results.length ?? 0,
    groups: groups.isError ? null : groups.data?.results.length ?? 0,
  };

  return (
    <section>
      <header className="border-b border-dashed border-bcc-border pb-3">
        <p className="bcc-mono text-bcc-text-secondary">
          RESULTS FOR &ldquo;
          <span className="text-bcc-text">{query}</span>
          &rdquo;
        </p>
      </header>

      <TabBar tab={tab} setTab={setTab} counts={counts} loading={anyLoading} />

      {tab === "projects" && (
        <div className="mt-6">
          <FilterChipRow<string | null>
            label="Category"
            options={[
              // Our null "All" chip is the canonical all-categories option;
              // drop the server's empty-slug "All Types" pseudo-category so
              // it isn't rendered as a second, redundant "all" chip.
              { value: null, label: "All" },
              ...categories
                .filter((c) => c.slug !== "")
                .map((c) => ({ value: c.slug, label: c.name })),
            ]}
            selected={selectedType}
            onSelect={setType}
          />
        </div>
      )}

      <div
        role="tabpanel"
        id={`search-panel-${tab}`}
        aria-labelledby={`search-tab-${tab}`}
        tabIndex={0}
        className="mt-6"
      >
        {tab === "all" && (
          <AllTab
            query={query}
            projects={projects.data?.results ?? []}
            users={users.data?.results ?? []}
            groups={groups.data?.results ?? []}
            isLoading={anyLoading}
            failedNouns={failed.map((v) => v.noun)}
            onRetry={retryFailed}
          />
        )}
        {tab === "projects" && (
          <SearchResultsTab
            kind="projects"
            query={query}
            results={projects.data?.results ?? []}
            isLoading={projects.isLoading}
            isError={projects.isError}
            onRetry={() => void projects.refetch()}
          />
        )}
        {tab === "users" && (
          <SearchResultsTab
            kind="users"
            query={query}
            results={users.data?.results ?? []}
            isLoading={users.isLoading}
            isError={users.isError}
            onRetry={() => void users.refetch()}
          />
        )}
        {tab === "groups" && (
          <SearchResultsTab
            kind="groups"
            query={query}
            results={groups.data?.results ?? []}
            isLoading={groups.isLoading}
            isError={groups.isError}
            onRetry={() => void groups.refetch()}
          />
        )}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// TabBar — mirrors FeedTabs styling (bcc-stencil + border-b-2 +
// safety/transparent underline) with optional result counts. Counts
// only render once at least one vertical has resolved, so the chrome
// doesn't flicker during the initial skeleton.
// ─────────────────────────────────────────────────────────────────────

interface TabBarProps {
  tab: TabKey;
  setTab: (next: TabKey) => void;
  counts: Record<TabKey, number | null>;
  loading: boolean;
}

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: "all", label: "All" },
  // "Explore", the menu's word for pages (Structure A). The vertical
  // already returns every page kind (validator, project, creator); the
  // KEY stays "projects" so existing ?tab= links keep working.
  { key: "projects", label: "Explore" },
  // "Members", the product word (and the header scope option's); the KEY
  // stays "users" so existing ?tab=users deep links keep resolving.
  { key: "users", label: "Members" },
  // Label follows the product vocabulary (Communities, v1.70); the KEY
  // stays "groups" so existing ?tab=groups deep links keep resolving.
  { key: "groups", label: "Communities" },
];

function TabBar({ tab, setTab, counts, loading }: TabBarProps) {
  const { setRef, onKeyDown } = useRovingTabs(VALID_TABS, setTab);
  return (
    <TabRail activeKey={tab}>
    <nav
      role="tablist"
      aria-label="Search verticals"
      // Scrolls below `sm`, wraps from `sm` up so every vertical stays
      // visible without a horizontal scroll. Matches the other tab strips.
      className="mt-6 flex items-center gap-1 overflow-x-auto border-b border-bcc-border sm:flex-wrap"
    >
      {TABS.map(({ key, label }, index) => {
        const isActive = key === tab;
        const count = counts[key];
        return (
          <button
            key={key}
            ref={setRef(key)}
            role="tab"
            id={`search-tab-${key}`}
            aria-selected={isActive}
            {...(isActive ? { "aria-controls": `search-panel-${key}` } : {})}
            tabIndex={isActive ? 0 : -1}
            type="button"
            onClick={() => setTab(key)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={
              isActive
                ? "bcc-stencil min-h-[44px] whitespace-nowrap border-b-2 border-bcc-accent px-2 py-2.5 text-sm text-bcc-text sm:px-4 motion-safe:transition-colors motion-safe:duration-bcc-fast"
                : "bcc-stencil min-h-[44px] whitespace-nowrap border-b-2 border-transparent px-2 py-2.5 text-sm text-bcc-text-secondary hover:text-bcc-text sm:px-4 motion-safe:transition-colors motion-safe:duration-bcc-fast"
            }
          >
            <span>{label}</span>{" "}
            {!loading && (
              <span
                className="bcc-mono ml-2 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-bcc-surface-hover px-1 text-[10px] text-bcc-text-secondary"
              >
                {count === null ? <><span aria-hidden>—</span><span className="sr-only">results unavailable</span></> : count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
    </TabRail>
  );
}

// ─────────────────────────────────────────────────────────────────────
// AllTab — interleaves results from the three verticals so the user
// sees a mixed slice of the floor up top. Skeleton state delegates to
// SearchResultsTab's loading branch (one path for all four tabs).
//
// Failures (F-260 M11). This used to error only when ALL three verticals
// failed, so one failed vertical plus two empty ones read as "Nothing
// found", and the tile had no Retry. Now:
//   - nothing to show and any vertical failed → LoadFailure naming the
//     failed verticals, with a Retry that refetches them;
//   - rows to show and a vertical failed → the rows, then the same
//     LoadFailure saying the list is incomplete;
//   - "Nothing found" only when every vertical answered and all were
//     empty.
// ─────────────────────────────────────────────────────────────────────

interface AllTabProps {
  query: string;
  projects: ProjectSearchResult[];
  users: UserSearchResult[];
  groups: GroupSearchResult[];
  isLoading: boolean;
  /** Copy nouns of the verticals that failed; empty when none did. */
  failedNouns: string[];
  /** Refetches the failed verticals. */
  onRetry: () => void;
}

/** "a", "a and b", "a, b and c". */
function joinNouns(nouns: string[]): string {
  if (nouns.length <= 1) return nouns.join("");
  return `${nouns.slice(0, -1).join(", ")} and ${nouns[nouns.length - 1]}`;
}

function AllTab({
  query,
  projects,
  users,
  groups,
  isLoading,
  failedNouns,
  onRetry,
}: AllTabProps) {
  const nothing =
    projects.length === 0 && users.length === 0 && groups.length === 0;
  const anyFailed = failedNouns.length > 0;

  if (!isLoading && nothing && anyFailed) {
    return (
      <SearchLoadFailure
        message={`Couldn't load ${joinNouns(failedNouns)}. Try again in a moment.`}
        onRetry={onRetry}
      />
    );
  }

  if (isLoading || nothing) {
    return (
      <SearchResultsTab
        kind="projects"
        query={query}
        results={[]}
        isLoading={isLoading}
        isError={false}
        onRetry={onRetry}
      />
    );
  }

  // Interleave by index: row 0 from each vertical, then row 1, etc.
  // Reads top-to-bottom as a mixed slice of the floor.
  const interleaved: Array<
    | { kind: "project"; row: ProjectSearchResult }
    | { kind: "user"; row: UserSearchResult }
    | { kind: "group"; row: GroupSearchResult }
  > = [];
  const max = Math.max(projects.length, users.length, groups.length);
  for (let i = 0; i < max; i += 1) {
    const p = projects[i];
    const u = users[i];
    const g = groups[i];
    if (p !== undefined) interleaved.push({ kind: "project", row: p });
    if (u !== undefined) interleaved.push({ kind: "user", row: u });
    if (g !== undefined) interleaved.push({ kind: "group", row: g });
  }

  return (
    <>
      {anyFailed && (
        <div className="mb-4">
          <SearchLoadFailure
            compact
            message={`Couldn't load ${joinNouns(failedNouns)}, so these results are incomplete.`}
            onRetry={onRetry}
          />
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {interleaved.map((item) => {
          if (item.kind === "project") {
            return (
              <li key={`p-${item.row.page_id}`}>
                <ProjectRow row={item.row} />
              </li>
            );
          }
          if (item.kind === "user") {
            return (
              <li key={`u-${item.row.id}`}>
                <UserRow row={item.row} />
              </li>
            );
          }
          return (
            <li key={`g-${item.row.id}`}>
              <GroupRow row={item.row} />
            </li>
          );
        })}
      </ul>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// TrendingLanding — empty-query landing state. Shows top-scored
// projects via the trending endpoint so the page is never blank.
// ─────────────────────────────────────────────────────────────────────

function TrendingLanding() {
  const trending = useTrendingSearches();
  const results = trending.data?.results ?? [];

  return (
    <section>
      <header className="border-b border-dashed border-bcc-border pb-3">
        <p className="bcc-mono text-bcc-text-secondary">TRENDING ON THE FLOOR</p>
      </header>
      <div className="mt-6">
        <SearchResultsTab
          kind="projects"
          // Empty query → EmptyTile renders the trending-landing message
          // instead of echoing a "trending" sentinel as a user query.
          query=""
          results={results}
          isLoading={trending.isLoading}
          isError={trending.isError}
          onRetry={() => void trending.refetch()}
        />
      </div>
    </section>
  );
}
