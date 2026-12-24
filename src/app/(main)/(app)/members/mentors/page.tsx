"use client";

/**
 * /members/mentors — Members ▸ Mentors, the directory of actively listed
 * mentors (Rank Phase 7, §21.4, contract v1.62). Moved from the old
 * top-level /mentors, which forwards here (src/lib/route-moves.ts).
 *
 * Thin wrapper over the /members data layer with the `mentors=1` axis
 * LOCKED — same pattern as Explore ▸ Validators over the shared
 * directory data layer. Rows
 * are full member `Card` view-models; CardGrid renders the canonical
 * trading card (which carries the MENTOR chip when `is_mentor` is true).
 *
 * URL state: `?page=N` — searchParams as source of truth, mirroring
 * /members.
 *
 * Old-backend tolerance: a pre-Phase-7 backend IGNORES the `mentors`
 * param and returns plain members with no per-row `is_mentor`. Mentor
 * semantics therefore gate on the rows actually carrying
 * `is_mentor === true` — when none do, this page renders its empty
 * state rather than mislabeling plain members as mentors.
 */

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, Suspense } from "react";

import { RouteRail } from "@/components/layout/RouteRail";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { ScopedSearchField } from "@/components/search/ScopedSearchField";
import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { SearchEverywhereLink } from "@/components/search/SearchEverywhereLink";
import { StateBox } from "@/components/ui/PanelParts";
import { CardGrid } from "@/components/cards/CardGrid";
import { PagerNav } from "@/components/ui/PagerNav";
import { SectionTabs } from "@/components/ui/SectionTabs";
import { withActiveCount } from "@/components/ui/section-tab-counts";
import { LIST_TOP, useListTop } from "@/components/ui/useListTop";
import { useMembers } from "@/hooks/useMembers";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { humanizeCode } from "@/lib/api/errors";
import type { MembersResponse } from "@/lib/api/types";

import { MEMBERS_SECTION, MEMBERS_TABS } from "../members-tabs";

const PER_PAGE = 24;
const SEARCH_DEBOUNCE_MS = 300;

/** `/members/mentors?page=N&q=…`: the query lives in the URL so Back and sharing work. */
function mentorsHref(page: number, q: string): string {
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  if (q !== "") params.set("q", q);
  const qs = params.toString();
  return qs === "" ? "/members/mentors" : `/members/mentors?${qs}`;
}

/**
 * Next keeps `useSearchParams` in step with `history.replaceState`, as on
 * the validator directory. Going through the router instead asked the
 * server for this page on every search term and page step, though the
 * page renders in the browser and reads its rows itself.
 */
function replaceUrl(href: string): void {
  window.history.replaceState(null, "", href);
}

function MentorsPageContent() {
  const searchParams = useSearchParams();

  const urlPage = useMemo(() => {
    const raw = searchParams.get("page");
    const parsed = raw === null ? 1 : Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }, [searchParams]);

  // Scoped search (Structure A §9): the SERVER searches mentors (q with
  // mentors=1, capped at 64 like /members). Local state keeps the field
  // responsive; the URL follows after a short debounce.
  const urlQ = useMemo(() => searchParams.get("q") ?? "", [searchParams]);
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
      replaceUrl(mentorsHref(1, localQ));
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [localQ]);

  const query = useMembers({
    page: urlPage,
    perPage: PER_PAGE,
    q: urlQ,
    mentors: true,
  });

  // Last good pagination, held locally so a failed page keeps its pager.
  // Not solved with `placeholderData` on the hook: `useMembers` is shared
  // with /members and other surfaces, so changing its caching semantics
  // would reach past this page. Same reasoning as WatchersPanel.
  const [lastPagination, setLastPagination] = useState<
    MembersResponse["pagination"] | undefined
  >(undefined);
  useEffect(() => {
    if (query.data !== undefined) {
      setLastPagination(query.data.pagination);
    }
  }, [query.data]);

  const { topRef, pageTurned } = useListTop<HTMLDivElement>(urlPage, !query.isPending);

  const goToPage = (next: number) => {
    pageTurned();
    replaceUrl(mentorsHref(next, urlQ));
  };

  // §21.4 — mentor semantics gate on the per-row field, never on the
  // filter having been sent. Against the current backend `mentors=1`
  // returns only listed mentors (every row carries the flag); against
  // a pre-Phase-7 backend no row carries it and we render emptiness.
  const mentorCards = query.isSuccess
    ? query.data.items.filter((card) => card.is_mentor === true)
    : [];

  return (
    <div className="bcc-page-wide pb-24">
      <div className="max-sm:hidden">
        <RouteRail kicker={"FLOOR \u00a0//\u00a0 MEMBERS"} label={"FILE INDEX \u00a0//\u00a0 LISTED MENTORS"} />
      </div>

      <SectionHeader
        eyebrow={MEMBERS_SECTION.eyebrow}
        title="Mentors"
        lede={MEMBERS_SECTION.lede}
      />

      {/* The count only when the rows really are mentors: a pre-Phase-7
          backend ignores `mentors=1`, and its total would be everyone. */}
      <SectionTabs
        label="Members sections"
        tabs={withActiveCount(
          MEMBERS_TABS,
          "/members/mentors",
          query.isSuccess && mentorCards.length > 0 ? query.data.pagination.total : undefined,
        )}
      />

      <section aria-labelledby="mentors-results-heading" className="mx-auto mt-10 max-w-[1560px] px-4 sm:px-7">
        <h2 id="mentors-results-heading" className="sr-only">Mentor results</h2>
        <p className="mb-6 max-w-2xl font-serif text-bcc-text-secondary">
          Veteran members in Trusted standing who&apos;ve raised their hand
          to help newer members. Click anyone to read their file.
        </p>
        <div className="mb-6">
          <DirectoryFilterPanel label="Mentor filters">
            <ScopedSearchField
              label="SEARCH"
              placeholder="Search mentors…"
              value={localQ}
              onChange={setLocalQ}
              onClear={() => setLocalQ("")}
              maxLength={64}
            />
          </DirectoryFilterPanel>
        </div>

        <div
          ref={topRef}
          tabIndex={-1}
          role="group"
          aria-labelledby="mentors-results-heading"
          className={LIST_TOP}
        >
          {query.isPending && (
            <p className="bcc-mono text-bcc-text-secondary">Loading mentors…</p>
          )}

          {query.isError && (
            <>
              <div className="bcc-panel p-6">
                <LoadFailure
                  /* §γ — copy is keyed on err.code; never render err.message. */
                  message={humanizeCode(
                    query.error,
                    {
                      bcc_unauthorized: "Sign in to browse mentors.",
                      bcc_rate_limited:
                        "Loading too fast — give it a moment and try again.",
                      bcc_unavailable:
                        "The mentor list is temporarily unavailable. Try again shortly.",
                    },
                    "Couldn't load the mentor list. Try again in a moment.",
                  )}
                  onRetry={() => void query.refetch()}
                />
              </div>

              {/* A failed page must not strand the operator — see /members.
                  Rendered at the requested page against the last good total,
                  so PREV steps back to a page that worked. */}
              {lastPagination !== undefined && (
                <PagerNav
                  page={urlPage}
                  totalPages={lastPagination.total_pages}
                  onPageChange={goToPage}
                />
              )}
            </>
          )}

          {query.isSuccess && mentorCards.length === 0 &&
            (urlQ !== "" ? <MentorsNoMatch query={urlQ} /> : <MentorsEmpty />)}

          {query.isSuccess && mentorCards.length > 0 && (
            <>
              <p className="bcc-mono mb-4 text-bcc-text-secondary">
                {mentorCards.length} MENTOR{mentorCards.length === 1 ? "" : "S"}
                {query.data.pagination.total_pages > 1 && " ON THIS PAGE"}
              </p>
              <CardGrid cards={mentorCards} />
              <PagerNav
                page={query.data.pagination.page}
                totalPages={query.data.pagination.total_pages}
                onPageChange={goToPage}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function MentorsEmpty() {
  return (
    <StateBox
      eyebrow="QUIET BENCH"
      heading="No mentors are listed yet."
      hint="Veteran members in Trusted standing can list themselves from their profile settings. When they do, they'll show up here."
    />
  );
}

function MentorsNoMatch({ query }: { query: string }) {
  return (
    <StateBox
      eyebrow="NO MATCHES"
      heading="No mentor by that name."
      hint="Mentors are searched by name and @handle. Clear the search to see them all."
    >
      <SearchEverywhereLink query={query} />
    </StateBox>
  );
}

export default function MentorsPage() {
  return (
    <Suspense>
      <MentorsPageContent />
    </Suspense>
  );
}
