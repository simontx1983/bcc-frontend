"use client";

/**
 * BlocksList — paginated list of blocked users on /settings/blocks.
 *
 * Reads from useMyBlocks (single-page query); each row carries an
 * Unblock button that fires the unblock mutation and invalidates the
 * blocks query for re-fetch. No optimistic removal — the round trip
 * is fast and a fresh re-fetch keeps the count accurate.
 *
 * A row can name nobody. `POST /me/blocks` accepts any positive user id
 * (so it cannot tell a member which ids exist), and a member can be
 * deleted after being blocked. Since bcc-trust #759 (contract #334) the
 * server sends such a row, and one whose profile the blocker may not view,
 * with an empty handle, display_name, avatar_url and profile_url; before
 * it, a `member-<id>` fallback that renders like any other handle. Such a
 * row renders as "Unknown account", and its Unblock still works:
 * unblocking only needs the `user_id`. No row here links to a profile.
 */

import { type ReactNode, useEffect, useRef, useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Avatar } from "@/components/identity/Avatar";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMyBlocks, useUnblockUser } from "@/hooks/useBlocks";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { MyBlockEntry, MyBlocksResponse } from "@/lib/api/types";
import { buttonRoleClass } from "@/components/ui/button-roles";
import { LIST_TOP, useListTop } from "@/components/ui/useListTop";

/** A blocked id with no member behind it (see the module docblock). */
export const UNKNOWN_ACCOUNT_COPY = "Unknown account";

/** The row's name: display name, else @handle, else "Unknown account". */
function blockedName(entry: MyBlockEntry): string {
  if (entry.display_name !== "") return entry.display_name;
  if (entry.handle !== "") return `@${entry.handle}`;
  return UNKNOWN_ACCOUNT_COPY;
}

interface BlocksListProps {
  /**
   * Id of the section heading that takes focus after the LAST row's
   * unblock succeeds (there is no next row to land on). The heading lives
   * outside this list, so it survives the skeleton and the empty state.
   */
  headingId?: string;
}

export function BlocksList({ headingId }: BlocksListProps = {}) {
  const [page, setPage] = useState(1);
  const query = useMyBlocks(page);
  const unblockMutation = useUnblockUser();
  // Per ROW, not one slot (F-446): two rows can be in flight at once, and
  // one row's request settling must not clear another row's busy state or
  // its failure.
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(() => new Set());
  // Read synchronously: the button is aria-disabled (not disabled), so it
  // can still be pressed, and a repeat press must not send a second request.
  const inFlight = useRef(new Set<number>());
  // Each row's Unblock button, so a success can move focus to the next one.
  const unblockButtons = useRef(new Map<number, HTMLButtonElement>());
  // A failed unblock, pinned to its row; cleared when that row retries.
  const [failures, setFailures] = useState<ReadonlyMap<number, string>>(() => new Map());

  // Page-overflow guard, same contract as <WatchersPanel>: unblocking the
  // last row of a trailing page refetches an empty page, which would
  // render the empty state with no pager — stranding the
  // user away from the earlier pages. Clamp back to the last real page;
  // the result is always < `page`, so it terminates at 1.
  const emptyOverflow =
    query.isSuccess && query.data.items.length === 0 && page > 1;
  const totalPages = query.data?.pagination.total_pages;
  useEffect(() => {
    if (emptyOverflow) {
      setPage(Math.max(1, Math.min(page - 1, totalPages ?? 1)));
    }
  }, [emptyOverflow, page, totalPages]);

  // Held so a page that fails keeps its buttons, and PREV with them.
  const [lastPagination, setLastPagination] = useState<MyBlocksResponse["pagination"]>();
  const loaded = query.data?.pagination;
  useEffect(() => {
    if (loaded !== undefined) setLastPagination(loaded);
    // The numbers, not the object: a refresh brings a new object each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded?.total, loaded?.total_pages]);

  const { topRef, pageTurned } = useListTop<HTMLDivElement>(
    page,
    !query.isPending && !emptyOverflow,
  );
  const turnTo = (next: number) => {
    pageTurned();
    setPage(next);
  };

  // One frame for every state: each page replaces the whole list, buttons
  // included, and the frame is what is left to take the focus.
  const frame = (body: ReactNode) => (
    <div
      ref={topRef}
      tabIndex={-1}
      {...(headingId !== undefined ? { role: "group", "aria-labelledby": headingId } : {})}
      className={`${LIST_TOP} flex flex-col gap-4`}
    >
      {body}
    </div>
  );

  if (query.isPending || emptyOverflow) {
    return frame(
      <div aria-label="Loading blocks" className="flex flex-col gap-2">
        <Skeleton className="h-[68px]" count={3} />
      </div>,
    );
  }

  const loadFailure = query.isError ? (
    <div className="bcc-panel p-6">
      <LoadFailure
        /* §γ — copy is keyed on err.code; never render err.message. */
        message={humanizeCode(
          query.error,
          {
            bcc_unauthorized: "Sign in to manage your blocks.",
            bcc_rate_limited: "Loading too fast — give it a moment and try again.",
            bcc_unavailable: "Blocks are temporarily unavailable. Try again shortly.",
          },
          "Couldn't load your blocks. Try again in a moment.",
        )}
        onRetry={() => void query.refetch()}
      />
    </div>
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the list. Every unblock invalidates this query, so a blanket
  // `isError` meant one failed refetch erased the whole list. A refused
  // refresh keeps the old whole-panel state rather than the stale rows.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return frame(
      <>
        {loadFailure}
        {lastPagination !== undefined && !isPermissionDenial(query.error) && (
          <BlocksPager page={page} pagination={lastPagination} onPageChange={turnTo} />
        )}
      </>,
    );
  }

  const { items, pagination } = query.data;

  // The empty state is a claim about the server; a failed refresh does not
  // support it, so only the failure renders.
  if (items.length === 0 && query.isRefetchError) {
    return frame(loadFailure);
  }

  if (items.length === 0) {
    return frame(
      <div className="bcc-panel p-6">
        <p className="font-serif italic text-bcc-text-secondary">
          You haven&apos;t blocked anyone. The Block button lives on a
          member&apos;s profile page when you need it.
        </p>
      </div>,
    );
  }

  // After a successful unblock the row leaves on the re-read, taking its
  // focused button with it. Land on the next row's Unblock instead, or on
  // the section heading when it was the last row. Only when focus is still
  // on the pressed button (or already fell to <body>): never pull focus
  // away from wherever the user has gone since.
  const moveFocusAfterUnblock = (userId: number, nextUserId: number | null) => {
    const pressed = unblockButtons.current.get(userId);
    const active = document.activeElement;
    if (active !== null && active !== document.body && active !== pressed) return;
    const next = nextUserId === null ? undefined : unblockButtons.current.get(nextUserId);
    if (next !== undefined) {
      next.focus();
    } else if (headingId !== undefined) {
      document.getElementById(headingId)?.focus();
    }
  };

  const handleUnblock = (userId: number, nextUserId: number | null) => {
    // A press while this row's request is in flight does nothing.
    if (inFlight.current.has(userId)) return;
    inFlight.current.add(userId);
    setPendingIds((prev) => new Set(prev).add(userId));
    setFailures((prev) => withoutKey(prev, userId));
    // mutateAsync, not mutate(id, callbacks): TanStack runs mutate()'s
    // per-call callbacks for the LATEST call only, so with two rows in
    // flight the first row's error and settle were never handled (F-446).
    // Each call's own promise settles for that call.
    void unblockMutation.mutateAsync(userId).then(
      () => moveFocusAfterUnblock(userId, nextUserId),
      (err: unknown) =>
        setFailures((prev) => new Map(prev).set(userId, humanizeUnblockError(err))),
    ).finally(() => {
      inFlight.current.delete(userId);
      setPendingIds((prev) => withoutMember(prev, userId));
    });
  };

  return frame(
    <>
      {/* A failed REFRESH keeps the rows and offers the recovery above them. */}
      {loadFailure}
      <ul className="bcc-panel divide-y divide-bcc-border">
        {items.map((entry, index) => (
          <li
            key={entry.user_id}
            className="flex items-center justify-between gap-4 px-5 py-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar
                avatarUrl={entry.avatar_url === "" ? null : entry.avatar_url}
                handle={entry.handle}
                displayName={entry.display_name}
                size="sm"
                variant="rounded"
              />
              <div className="min-w-0">
                <p
                  className={`bcc-stencil truncate ${
                    entry.display_name === "" && entry.handle === ""
                      ? "text-bcc-text-secondary"
                      : "text-bcc-text"
                  }`}
                >
                  {blockedName(entry)}
                </p>
                {entry.handle !== "" && (
                  <p className="bcc-mono truncate text-[11px] text-bcc-text-secondary">
                    @{entry.handle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              <button
                type="button"
                ref={(el) => {
                  if (el === null) unblockButtons.current.delete(entry.user_id);
                  else unblockButtons.current.set(entry.user_id, el);
                }}
                onClick={() => handleUnblock(entry.user_id, items[index + 1]?.user_id ?? null)}
                // aria-disabled + aria-busy, NOT `disabled`: the browser blurs
                // a focused control that turns disabled, so the in-flight name
                // below would never be read (same as FeedView's Load more,
                // #335). handleUnblock ignores a press while busy.
                aria-disabled={pendingIds.has(entry.user_id) || undefined}
                aria-busy={pendingIds.has(entry.user_id) || undefined}
                // Every row's button used to read just "UNBLOCK", so a screen
                // reader's button list could not tell them apart. The name
                // says whose block it lifts and starts with the visible word
                // (WCAG 2.5.3, label in name), in flight too.
                aria-label={
                  pendingIds.has(entry.user_id)
                    ? `Working… unblocking ${blockedName(entry)}`
                    : `Unblock ${blockedName(entry)}`
                }
                aria-describedby={
                  failures.has(entry.user_id) ? `bcc-unblock-error-${entry.user_id}` : undefined
                }
                className={buttonRoleClass("quiet", pendingIds.has(entry.user_id))}
              >
                {pendingIds.has(entry.user_id) ? "WORKING…" : "UNBLOCK"}
              </button>
              {failures.has(entry.user_id) && (
                <p
                  id={`bcc-unblock-error-${entry.user_id}`}
                  role="alert"
                  className="bcc-mono max-w-[14rem] text-right text-[10px] tracking-[0.12em] text-bcc-text-error"
                >
                  {failures.get(entry.user_id)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <BlocksPager page={page} pagination={pagination} onPageChange={turnTo} />
    </>,
  );
}

const PAGE_BUTTON =
  "border-2 rounded-bcc-md border-bcc-border px-3 py-1 transition hover:border-bcc-border-strong hover:text-bcc-text aria-disabled:opacity-50";

/**
 * The buttons are `aria-disabled`, not `disabled`, at the first and last page:
 * the browser takes the focus from a button that turns disabled (see PagerNav).
 */
function BlocksPager({
  page,
  pagination,
  onPageChange,
}: {
  page: number;
  pagination: MyBlocksResponse["pagination"];
  onPageChange: (next: number) => void;
}) {
  const last = pagination.total_pages;
  if (last <= 1) return null;
  return (
    <nav
      className="bcc-mono flex items-center justify-between gap-3 text-[11px] tracking-[0.16em] text-bcc-text-secondary"
      aria-label="Pagination"
    >
      <button
        type="button"
        onClick={() => page > 1 && onPageChange(page - 1)}
        aria-disabled={page <= 1 || undefined}
        className={`${HIT_AREA_44} ${PAGE_BUTTON}`}
      >
        ← PREV
      </button>
      <span>
        PAGE {page} / {last} · {pagination.total} TOTAL
      </span>
      <button
        type="button"
        onClick={() => page < last && onPageChange(page + 1)}
        aria-disabled={page >= last || undefined}
        className={`${HIT_AREA_44} ${PAGE_BUTTON}`}
      >
        NEXT →
      </button>
    </nav>
  );
}

/** A copy of `set` without `member` (state updates never mutate in place). */
function withoutMember(set: ReadonlySet<number>, member: number): ReadonlySet<number> {
  if (!set.has(member)) return set;
  const next = new Set(set);
  next.delete(member);
  return next;
}

/** A copy of `map` without `key`. */
function withoutKey(map: ReadonlyMap<number, string>, key: number): ReadonlyMap<number, string> {
  if (!map.has(key)) return map;
  const next = new Map(map);
  next.delete(key);
  return next;
}

/** §γ — keyed on err.code (DELETE /me/blocks/:user_id), never err.message. */
function humanizeUnblockError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_rate_limited: "Slow down — too many unblock attempts. Wait a minute.",
      bcc_unauthorized: "Sign in to manage your blocks.",
    },
    "Couldn't unblock. Try again.",
  );
}
