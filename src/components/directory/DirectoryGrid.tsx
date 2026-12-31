"use client";

/**
 * DirectoryGrid — paginated card grid for the §G1/§G2 directory.
 *
 * Renders the flat list of Cards from `useDirectory` as a responsive
 * grid of <CardFactory> instances and exposes a "Load more" button
 * that hits `fetchNextPage()`. Pagination is page-based (1..20 hard
 * cap server-side); when `hasNextPage` flips to false the button
 * disappears.
 *
 * States:
 *   - loading-initial → skeleton row of placeholder tiles
 *   - error           → inline message with no retry button (the
 *                       parent's filter changes refresh the query
 *                       naturally; spurious retries bury real fixes)
 *   - empty           → §N10 empty-state copy with the way on
 *   - has-data        → grid + load-more
 *   - loading-more    → grid + spinner-state on button
 *
 * Card actions:
 *   - Keep Tabs → toggles the viewer's follow on the card via
 *     watch/unwatch mutations; `isPulled` derives from the watching
 *     query so the button label reflects current state.
 *   - Review → navigates to the card's profile in compose mode,
 *     letting the destination page handle the composer modal.
 *   - View profile → handled inside CardFactory (Link).
 */

import type { UseInfiniteQueryResult, InfiniteData } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

import { CardGrid } from "@/components/cards/CardGrid";
import { CardGridSkeleton } from "@/components/cards/CardGridSkeleton";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { humanizeCode, isCode, isPermissionDenial } from "@/lib/api/errors";

/** Shown while a throttled first load waits to retry (bcc-trust #716). */
export const DIRECTORY_THROTTLED_COPY = "Lots of searches right now. Trying again in a moment…";

/**
 * Is a throttled first load waiting to retry? useDirectory retries a 429
 * after a pause instead of failing; this is what the notice keys on.
 */
export function isDirectoryThrottled(
  query: Pick<UseInfiniteQueryResult<unknown, unknown>, "isLoading" | "failureReason">,
): boolean {
  return query.isLoading && isCode(query.failureReason, "bcc_rate_limited");
}

/**
 * The throttle notice. ALWAYS mounted, empty and visually hidden when idle:
 * a live region inserted already holding its text is often not read
 * (NVDA/Chrome, VoiceOver), so the text arrives in a region that exists.
 * The parent renders it outside DirectoryGrid's branches so a switch
 * between loading, loaded and failed never remounts it.
 */
export function DirectoryThrottleNotice({ throttled }: { throttled: boolean }) {
  return (
    <p
      role="status"
      className={
        throttled
          ? "bcc-mono mb-3 text-center text-[11px] tracking-[0.12em] text-bcc-text-secondary"
          : "sr-only"
      }
    >
      {throttled ? DIRECTORY_THROTTLED_COPY : ""}
    </p>
  );
}
import { SearchEverywhereLink } from "@/components/search/SearchEverywhereLink";
import { LoadFailure } from "@/components/ui/LoadFailure";
import type {
  BccApiError,
  Card,
  CardsListResponse,
} from "@/lib/api/types";

/** What an empty list says: a label, a heading and a line of guidance. */
export interface DirectoryEmptyCopy {
  label: string;
  title: string;
  body: ReactNode;
}

/**
 * The validator list, the one list that brings no words of its own. Pages
 * are made from active validators and the search reads names, so a missing
 * validator is not always the filter's doing: say so, and where to turn.
 */
const VALIDATORS_NO_MATCH: DirectoryEmptyCopy = {
  label: "NO MATCHES",
  title: "No validators match.",
  body: (
    <>
      Search by name, not by address, or clear the filters. A validator that was never in its
      chain’s active set may not have a page yet. Is yours missing?{" "}
      <Link href="/contact" className="text-bcc-text underline underline-offset-4 hover:text-bcc-accent-text">
        Contact us
      </Link>
      .
    </>
  ),
};

interface Props {
  query: UseInfiniteQueryResult<InfiniteData<CardsListResponse>, BccApiError>;
  /** The active search, if any: an empty result offers it to the global search. */
  searchQuery?: string;
  /**
   * The URL of a page of this list, when its pages are URLs. LOAD MORE is
   * then a link to the next page that a plain click handles in place, so a
   * search engine can follow it and a visitor can open it in a new tab. A
   * list opened past page 1 also links back one page.
   */
  pageHref?: (page: number) => Route;
  /** What an empty list says; the validator list's words by default. */
  empty?: DirectoryEmptyCopy;
}

export function DirectoryGrid({ query, searchQuery = "", pageHref, empty = VALIDATORS_NO_MATCH }: Props) {
  // §γ — copy is keyed on err.code; never render err.message. This
  // component previously rendered ONE hardcoded sentence for every failure,
  // so a denial and a rate limit read identically and neither was keyed on
  // the code at all.
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_unauthorized: "Sign in to browse the directory.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "The directory is temporarily unavailable. Try again shortly.",
      bcc_forbidden: "You can’t browse the directory.",
      bcc_permission_denied: "You can’t browse the directory.",
      bcc_blocked: "You can’t browse the directory.",
    },
    "The directory hit a snag. Try a different filter or refresh in a moment.",
  );

  // This component is handed the query rather than owning it, so it has no
  // query KEY and cannot host the withdrawal gate — see the note on
  // `DirectoryGrid` in the PR. Retry is still withheld on a denial, which
  // is the half that does not need the key.
  const denied = isPermissionDenial(query.error);
  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied
    ? {}
    : { onRetry: () => void query.fetchNextPage() };

  // ONLY a first-load failure may replace the grid. A blanket `isError` was
  // true for all three failures and returned here BEFORE reading
  // `data.pages`, so one failed LOAD MORE threw away results that had
  // loaded fine — and the filter controls above it were the only way back.
  if (query.isLoadingError) {
    return (
      <div className="bcc-panel mx-auto max-w-md p-6 text-center">
        <LoadFailure message={failureCopy} {...refetchProps} />
      </div>
    );
  }

  if (query.isLoading) {
    return <CardGridSkeleton ariaLabel="Loading directory results" />;
  }

  // Flatten pages into a single Card[]. Each page is an independent
  // CardsListResponse — concat in order.
  const items: Card[] = (query.data?.pages ?? []).flatMap((p) => p.items);

  // An empty list is a claim about the SERVER having no matches.
  // A failed read does not support it — telling someone to loosen a
  // filter when the request actually failed sends them the wrong way.
  if (items.length === 0 && !query.isError) {
    return (
      <div className="bcc-panel mx-auto max-w-md p-8 text-center">
        <p className="bcc-mono text-bcc-text-safety">{empty.label}</p>
        <h2 className="bcc-stencil mt-2 text-3xl text-bcc-text">
          {empty.title}
        </h2>
        <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">
          {empty.body}
        </p>
        <SearchEverywhereLink query={searchQuery} />
      </div>
    );
  }

  const firstPage = query.data?.pages[0]?.pagination.page ?? 1;
  const lastPage = query.data?.pages.at(-1)?.pagination.page ?? 1;
  const showMore = query.hasNextPage && !denied && !query.isFetchNextPageError;
  const showPrevious = pageHref !== undefined && firstPage > 1;
  const loadMoreInPlace = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!query.isFetchingNextPage) void query.fetchNextPage();
  };

  return (
    <>
      <CardGrid cards={items} />

      {/* A failed REFRESH keeps the grid and localises the recovery. */}
      {query.isRefetchError && (
        <div className="mt-8">
          <LoadFailure message={failureCopy} {...refetchProps} />
        </div>
      )}

      {/* Cursor safety: while the NEXT page is failed, LOAD MORE is
          withdrawn so it cannot advance past the page that failed. */}
      {query.isFetchNextPageError && (
        <div className="mt-8">
          <LoadFailure message={failureCopy} {...nextPageProps} />
        </div>
      )}
      {(showMore || showPrevious) && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {showPrevious && (
            <Link href={pageHref(firstPage - 1)} rel="prev" prefetch={false} className={BUTTON_ROLE.quiet}>
              PREVIOUS PAGE
            </Link>
          )}
          {/* The quiet role (UI audit A9 phase 1b); while loading,
              `.bcc-btn:disabled` dims it. It was an ink slab, which on the
              dark page all but vanished (testnet audit B2). */}
          {showMore &&
            (pageHref !== undefined ? (
              <Link
                href={pageHref(lastPage + 1)}
                rel="next"
                prefetch={false}
                onClick={loadMoreInPlace}
                aria-busy={query.isFetchingNextPage || undefined}
                className={BUTTON_ROLE.quiet}
              >
                {query.isFetchingNextPage ? "LOADING…" : "LOAD MORE"}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className={BUTTON_ROLE.quiet}
              >
                {query.isFetchingNextPage ? "LOADING…" : "LOAD MORE"}
              </button>
            ))}
        </div>
      )}
    </>
  );
}
