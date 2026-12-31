/**
 * /search — multi-vertical search results page (§G1 page-level).
 *
 * Server component shell. Reads `?q=` from searchParams and hands it
 * to <SearchResultsPage>, which owns the interactive tab state +
 * per-vertical React Query hooks.
 *
 * Why a server shell with a client body:
 *   - Title rendering (`Results for "{q}"`) happens before JS hydrates,
 *     so screen readers + crawlers see the query immediately.
 *   - The tabs + result fetches are pure client interaction; SSR-ing
 *     them would add a hydration round-trip without payoff (the
 *     bcc-search endpoints are anon-OK so SSR pre-fetch would just be
 *     a duplicate request).
 *
 * /directory still exists as the paginated browse surface. The two
 * routes are intentionally separate: /search is query-first
 * (multi-vertical), /directory is filter-first (card grid).
 */

import type { Metadata } from "next";

import { SearchIntro, SearchResultsPage } from "@/components/search/SearchResultsPage";
import { holdsWholeAddress } from "@/lib/directory/whole-address";

interface PageProps {
  // Next 15 App Router: searchParams is async per the routes contract.
  searchParams: Promise<{ q?: string; tab?: string }>;
}

/**
 * A results page is a query, not content: every `?q=` variant answers 200
 * with the same shell, so none of them belongs in an index (F-673). Page
 * metadata, not a robots.txt prefix, for the reasons /u/me gives. The title
 * leaves out a whole address, as the URL does (lib/search/held-text).
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { q } = await searchParams;
  const trimmed = typeof q === "string" ? q.trim() : "";
  return {
    title: trimmed === "" || holdsWholeAddress(trimmed) ? "Search" : `Search: ${trimmed}`,
    robots: { index: false, follow: false },
  };
}

export default async function SearchPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 sm:px-7">
      {/* On a phone the title says it already; the line only pushes the results down. */}
      <div className="max-sm:hidden border-b border-dashed border-bcc-border pb-3">
        <span className="bcc-mono inline-flex items-center gap-2 text-bcc-text-secondary">
          <span className="bcc-rail-dot" aria-hidden />
          <span>FLOOR &nbsp;//&nbsp; SEARCH</span>
        </span>
      </div>

      <header className="sm:mt-6">
        <h1
          className="bcc-stencil text-bcc-text sm:mt-2 leading-[0.95]"
          style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}
        >
          Search
        </h1>
        <SearchIntro query={query} />
      </header>

      <div className="mt-4 sm:mt-6">
        <SearchResultsPage query={query} />
      </div>
    </div>
  );
}
