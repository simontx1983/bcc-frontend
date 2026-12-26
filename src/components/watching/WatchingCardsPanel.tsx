"use client";

/**
 * WatchingCardsPanel — the "Watching" tab of /watching.
 *
 * Renders the viewer's watchlist as the canonical CardFactory trading
 * card (via <CardGrid>), the same object the /members directory and the
 * profile roster render. Before v1.76 this surface drew its own slim
 * <WatchingTile> from the identifier-only §C2 row because a full card
 * would have cost N+1 lookups; `?include=cards` removes that constraint,
 * so the tile is gone and there is one card in the app again.
 *
 * Page state is the shell's (URL-backed) — this panel only asks for a
 * page and reports which page it wants next.
 *
 * States per §N10: loading / error / empty / data — with the loading
 * state split in two. A *first* load has nothing to draw and collapses
 * to a bare skeleton; a *page change* keeps the metric strip and the
 * pager mounted (rendered from the last successful pagination) and swaps
 * only the grid, so the surface doesn't rebuild itself under every
 * PREV/NEXT.
 */

import type { Route } from "next";
import Link from "next/link";
import { useCallback, useEffect, useState, type RefObject } from "react";

import { CardGrid } from "@/components/cards/CardGrid";
import { CardGridSkeleton } from "@/components/cards/CardGridSkeleton";
import { PagerNav } from "@/components/ui/PagerNav";
import { LIST_TOP, useListTop } from "@/components/ui/useListTop";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { WatchingHeader } from "@/components/watching/WatchingHeader";
import { useRowFocus } from "@/hooks/useRowFocus";
import { useUnwatchMutation, watchErrorCopy } from "@/hooks/useWatch";
import { useWatching, useWatchingSummary } from "@/hooks/useWatching";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { Card, WatchingItem, WatchingPagination } from "@/lib/api/types";

/**
 * Hydrated reads cap at 24 server-side; 12 keeps the grid to four rows
 * at three columns. Exported so <WatchingTabs> can subscribe to the
 * byte-identical page-1 query key and have React Query dedupe it.
 */
export const WATCHING_PAGE_SIZE = 12;

export interface WatchingCardsPanelProps {
  /** 1-based page, owned by the shell's `?page=` param. */
  page: number;
  onPageChange: (next: number) => void;
}

export function WatchingCardsPanel({
  page,
  onPageChange,
}: WatchingCardsPanelProps) {
  const watching = useWatching({
    page,
    page_size: WATCHING_PAGE_SIZE,
    include: "cards",
  });
  const summary = useWatchingSummary();

  const items = watching.data?.items ?? [];

  // Pagination is stable across page changes — hold the most recent
  // successful response so the metric strip and the pager don't collapse
  // into the skeleton on every PREV/NEXT (the behavior the WatchingGrid
  // this panel replaced was careful to have). Held locally rather than by
  // giving `useWatching` placeholderData: that hook also backs the
  // /watching tab count, and changing its caching semantics reaches it.
  //
  // Only the pagination needs holding. `useWatchingSummary`'s key is
  // page-independent (`["watching", "summary"]`) and React Query keeps
  // its data through a refetch, so `summary.data` is already stable
  // across page changes — mirroring it here would be dead state.
  const [lastPagination, setLastPagination] = useState<
    WatchingPagination | undefined
  >(undefined);
  useEffect(() => {
    if (watching.data !== undefined) {
      setLastPagination(watching.data.pagination);
    }
  }, [watching.data]);

  // Page-overflow guard: unwatching the last row of a trailing page
  // strands the viewer on an empty page they can't tell from "you watch
  // nothing". Clamp to the last real page rather than stepping — a stale
  // bookmark at ?page=200 would otherwise cost 199 sequential replaces +
  // refetches to walk home. Loop-safe — it only runs on a *successful*
  // empty page above page 1, and the result is always < `page` (min caps
  // at `page - 1`, max floors at 1 which is below any page that passes
  // the guard), so it strictly decreases and terminates at 1.
  const serverTotalPages = watching.data?.pagination.total_pages;
  const overflow = watching.isSuccess && items.length === 0 && page > 1;
  useEffect(() => {
    if (overflow) {
      onPageChange(Math.max(1, Math.min(page - 1, serverTotalPages ?? 1)));
    }
  }, [overflow, serverTotalPages, page, onPageChange]);

  const { topRef, pageTurned } = useListTop<HTMLDivElement>(page, !watching.isPending && !overflow);

  // IMPORTANT: `item.card` is the ONLY availability discriminator. Do
  // not branch on `is_resolved` — that flag means "page-backed"
  // (validator/project/creator), which says nothing about whether a
  // renderable view-model exists. Member watches are unresolved and
  // hydrate perfectly fine.
  const cards: Card[] = items
    .map((item) => item.card)
    .filter((card): card is Card => card !== null && card !== undefined);

  const unhydrated = items.filter(
    (item) => item.card === null || item.card === undefined,
  );

  // An unwatched row leaves with the focus on its button. It goes to the next
  // row or, after the last one, to the list above (or its empty message).
  const { listRef, headingRef: afterLastRow, pressed } = useRowFocus<HTMLElement>(unhydrated.map(rowId));
  const setListTop = useCallback(
    (el: HTMLDivElement | null) => {
      topRef.current = el;
      afterLastRow.current = el;
    },
    [topRef, afterLastRow],
  );

  const pagination = watching.data?.pagination ?? lastPagination;

  // §γ — copy is keyed on err.code; never render err.message.
  //
  // The default names the PAGE once one has succeeded, because "couldn't
  // load your watchlist" on page 4 reads as "your watchlist is gone" when
  // in fact it loaded and one page of it did not. Appended to whatever the
  // code map chose, so a coded failure keeps the distinction too, and
  // suppressed on a denial where PREV goes nowhere better.
  const laterPage = pagination !== undefined && page > 1;
  const failureCopy =
    humanizeCode(
      watching.error,
      {
        bcc_unauthorized: "Sign in to see your watchlist.",
        bcc_rate_limited: "Loading too fast — give it a moment and try again.",
        bcc_unavailable: "Your watchlist is temporarily unavailable. Try again shortly.",
        bcc_permission_denied: "You can’t read this watchlist.",
        bcc_forbidden: "You can’t read this watchlist.",
        // `bcc_blocked` is the third member of PERMISSION_DENIAL_CODES, so
        // the Retry control is already withheld for it — but without this
        // line the copy fell through to the default, which ends in "Try
        // again in a moment". A blocked viewer was told to retry beside no
        // control to retry with.
        bcc_blocked: "You can’t read this watchlist.",
      },
      laterPage
        ? "Couldn’t load page " + page + " of your watchlist."
        : "Couldn't load your watchlist. Try again in a moment.",
    ) +
    (laterPage && !isPermissionDenial(watching.error)
      ? " PREV goes back to the last page that loaded."
      : "");

  // A permission boundary does not move when the page does, so a Retry
  // against one can only fail the same way. Omitting `onRetry` renders no
  // button at all rather than an inert one.
  const retryProps = isPermissionDenial(watching.error)
    ? {}
    : { onRetry: () => void watching.refetch() };

  // Full-panel failure ONLY on a first load, where there is no pager to
  // preserve. Each page is its own query key, so a failed page N>1 has no
  // `data` — but `lastPagination` still holds the last good page, and this
  // branch used to return before reaching it. That stranded the operator:
  // the grid, the metric strip, the pager and the way back to page N-1 all
  // disappeared together, leaving the URL as the only exit. Mirrors the
  // split `WatchersPanel` (the sibling tab) and /members already make.
  if (watching.isError && pagination === undefined) {
    return (
      <section className="mt-12">
        <LoadFailure message={failureCopy} {...retryProps} />
      </section>
    );
  }

  // First load — nothing successful to frame the skeleton with yet, so
  // no header and no pager. (On a *page change* `lastPagination` is
  // populated and we fall through to the framed branch below instead.)
  //
  // isPending, not isLoading, drives that fall-through: useWatching is
  // auth-gated, and a disabled query (session still resolving) is pending
  // but NOT loading — using isLoading would flash the terminal empty
  // state at users who have a watchlist, on every hard load, before the
  // session settles.
  if (pagination === undefined) {
    return <CardGridSkeleton ariaLabel="Loading your watchlist" />;
  }

  // Terminal empty state only once the query has settled — during a page
  // transition `items` is empty simply because the next page is in
  // flight. The same goes for an emptied last page (`overflow`): the page
  // before it is on its way.
  // A failed page is NOT an empty watchlist — it is handled beside the
  // pager below. Mirrors WatchersPanel's `!query.isError` guard.
  if (!watching.isPending && !watching.isError && !overflow && items.length === 0) {
    return (
      <section ref={afterLastRow} tabIndex={-1} className="mt-12">
        <div className="bcc-panel mx-auto max-w-xl p-8 text-center">
          <p className="bcc-mono text-bcc-text-safety">WATCHING NOTHING</p>
          <h2 className="bcc-stencil mt-2 text-3xl text-bcc-text">
            Nothing on your watchlist yet.
          </h2>
          <p className="mt-3 font-serif leading-relaxed text-bcc-text-secondary">
            Start watching a validator, creator, or project you&rsquo;d actually
            trust. The card lands here. The floor remembers.
          </p>
          <Link
            href="/explore/validators"
            className="bcc-btn bcc-btn-primary mt-6 inline-flex"
          >
            Explore pages
          </Link>
        </div>
      </section>
    );
  }

  const loadingPage = watching.isPending || overflow;

  return (
    <>
      {/* Header and pager render from `pagination`, which survives a page
          change — only the grid area swaps to the skeleton, and PagerNav's
          `isBusy` lock finally has chips to lock. */}
      <WatchingHeader
        total={pagination.total}
        summary={summary.data}
        summaryPending={summary.isPending}
        summaryError={summary.isError
          ? humanizeCode(summary.error, {
              bcc_unauthorized: "Sign in again to see your watchlist summary.",
              bcc_rate_limited: "Too many requests. Wait a moment, then try again.",
            }, "Your watchlist summary is temporarily unavailable.")
          : null}
        {...(!isPermissionDenial(summary.error) ? { onRetrySummary: () => void summary.refetch() } : {})}
      />

      {/* What a page turn says to a screen reader: loading, then which page
          it is. Always there: a live region inserted with its text already in
          it is often not read. A failure speaks for itself (an alert). */}
      <p role="status" className="sr-only">
        {loadingPage
          ? "Loading your watchlist"
          : !watching.isError && pagination.total_pages > 1
            ? `Page ${page} / ${pagination.total_pages}`
            : ""}
      </p>

      <div ref={setListTop} tabIndex={-1} className={`${LIST_TOP} mt-6 sm:mt-10`}>
        {watching.isError ? (
          // Only the grid swaps — the pager below stays mounted, so PREV is
          // still there to get back to a page that works.
          <LoadFailure message={failureCopy} {...retryProps} />
        ) : loadingPage ? (
          <CardGridSkeleton ariaLabel="Loading your watchlist" />
        ) : (
          <CardGrid cards={cards} />
        )}
      </div>

      <UnresolvedStrip items={unhydrated} listRef={listRef} onPressed={pressed} />

      <PagerNav
        page={page}
        totalPages={pagination.total_pages}
        onPageChange={(next) => {
          pageTurned();
          onPageChange(next);
        }}
        isBusy={watching.isFetching}
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// UnresolvedStrip — rows the server couldn't hydrate into a card
// (deleted page, kind/id mismatch). They'd otherwise vanish silently
// and the viewer would have no way to clear them off the watchlist.
// ─────────────────────────────────────────────────────────────────────

/**
 * follow_id ranges overlap across the two watch sources (peepso follows and
 * bcc_page_follows), so a page follow gets the negative number.
 */
function rowId(item: WatchingItem): number {
  return item.follow_source === "page" ? -item.follow_id : item.follow_id;
}

function UnresolvedStrip({
  items,
  listRef,
  onPressed,
}: {
  items: WatchingItem[];
  listRef: RefObject<HTMLUListElement | null>;
  onPressed: (id: number) => void;
}) {
  if (items.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="bcc-mono text-xs tracking-[0.24em] text-bcc-text-secondary">
        Not available as cards
      </h2>
      <ul ref={listRef} className="mt-3 divide-y divide-bcc-border-light border-y border-bcc-border-light">
        {items.map((item) => (
          <UnresolvedRow key={rowId(item)} item={item} onPressed={onPressed} />
        ))}
      </ul>
    </section>
  );
}

function UnresolvedRow({ item, onPressed }: { item: WatchingItem; onPressed: (id: number) => void }) {
  const unwatch = useUnwatchMutation();

  return (
    <li tabIndex={-1} className="flex flex-wrap items-center gap-x-3">
      <Link
        href={item.links.card as Route}
        className="bcc-mono flex min-h-11 min-w-0 flex-1 items-center text-bcc-text-secondary hover:text-bcc-text"
      >
        <span className="truncate">@{item.card_handle}</span>
      </Link>

      <span className="bcc-mono shrink-0 truncate text-xs tracking-[0.18em] text-bcc-text-secondary">
        {item.card_kind.toUpperCase()}
      </span>

      <button
        type="button"
        onClick={() => {
          if (unwatch.isPending) return;
          onPressed(rowId(item));
          unwatch.mutate({
            follow_id: item.follow_id,
            source: item.follow_source ?? "peepso",
          });
        }}
        // Not `disabled`: that drops the focus.
        aria-disabled={unwatch.isPending || undefined}
        aria-label={`Unwatch @${item.card_handle}`}
        className="bcc-mono inline-flex min-h-11 shrink-0 items-center text-xs tracking-[0.18em] text-bcc-text-secondary underline aria-disabled:opacity-50"
      >
        {unwatch.isPending ? "…" : "UNWATCH"}
      </button>

      {unwatch.isError && (
        <p role="alert" className="bcc-mono basis-full pb-3 text-xs text-bcc-text-secondary">
          {watchErrorCopy(unwatch.error, "unwatch")}
        </p>
      )}
    </li>
  );
}
