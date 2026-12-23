"use client";

/**
 * Pages for the profile lists that come twenty at a time (reviews written,
 * disputes opened), on the shared PagerNav.
 *
 *   - The previous page stays on screen while the next one loads
 *     (`placeholderData` in the hooks), so the buttons keep the focus.
 *   - The new page starts at the top of its list, not of the site.
 *   - When the page asked for is gone (rows were removed meanwhile), it steps
 *     back to the last one there is, and reads that one again: what was kept
 *     of it is from before the removal.
 *
 * The number of pages is the server's own. It counts only what this viewer
 * is shown (contract §3.1, both lists). A hidden list has none, and there
 * are no buttons under a read the server refused, whatever was known before.
 */

import { useEffect, useRef, useState } from "react";

import { PagerNav } from "@/components/ui/PagerNav";
import { isPermissionDenial } from "@/lib/api/errors";
import { BccApiError, type OffsetPagination } from "@/lib/api/types";

interface Place {
  handle: string;
  page: number;
  /** Pages there were when this one was asked for; used while it isn't there. */
  known: number;
  /** Stepped back to; not read again yet. */
  isReturn: boolean;
}

export function usePanelPaging(handle: string) {
  const [place, setPlace] = useState<Place>({ handle, page: 1, known: 0, isReturn: false });
  // Another member's profile starts at its first page.
  const { page, known, isReturn } =
    place.handle === handle ? place : { page: 1, known: 0, isReturn: false };
  return {
    page,
    known,
    isReturn,
    go: (next: number, total: number) => setPlace({ handle, page: next, known: total, isReturn: false }),
    stepBack: (last: number, total: number) =>
      setPlace({ handle, page: last, known: total, isReturn: true }),
    /** The page stepped back to was read. */
    arrived: () => setPlace((now) => ({ ...now, isReturn: false })),
  };
}

interface PagedQuery {
  data: { hidden: boolean; pagination: OffsetPagination } | undefined;
  isPending: boolean;
  isPlaceholderData: boolean;
  isLoadingError: boolean;
  error: BccApiError | null;
  refetch: () => Promise<unknown>;
}

/** Not a read that went wrong: this viewer gets no list. */
function isRefused({ error, isLoadingError }: PagedQuery): boolean {
  if (isPermissionDenial(error)) return true;
  return isLoadingError && error instanceof BccApiError && [401, 403, 404].includes(error.status);
}

export function usePanelPager(paging: ReturnType<typeof usePanelPaging>, query: PagedQuery) {
  const { page, known, isReturn, go, stepBack, arrived } = paging;
  const topRef = useRef<HTMLElement>(null);
  const moved = useRef(false);
  const total = isReturn ? known : (query.data?.pagination.total_pages ?? known);
  const isBusy = query.isPlaceholderData || isReturn;
  const settled = !query.isPending && !isBusy;

  const last = Math.max(1, total);
  // A list hidden meanwhile has no pages either, but it stays hidden: stepping
  // back would bring up the rows from before.
  const gone = settled && page > last && query.data?.hidden !== true;
  if (gone) stepBack(last, total);

  useEffect(() => {
    if (isReturn) void query.refetch().then(arrived);
    // Once for each step back; the two functions belong to that step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReturn, page]);

  useEffect(() => {
    if (!moved.current || !settled || gone) return;
    moved.current = false;
    topRef.current?.scrollIntoView({ block: "start" });
    // Only one page left: the buttons are gone, and the focus with them.
    if (document.activeElement === document.body) topRef.current?.focus({ preventScroll: true });
  }, [page, settled, gone]);

  return {
    /** For the panel itself, with `tabIndex={-1}`. */
    topRef,
    isBusy,
    pager: isRefused(query) ? null : (
      <PagerNav
        page={page}
        totalPages={total}
        isBusy={isBusy}
        onPageChange={(next) => {
          moved.current = true;
          go(next, total);
        }}
      />
    ),
  };
}
