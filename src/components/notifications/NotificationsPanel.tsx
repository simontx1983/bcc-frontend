"use client";

/**
 * NotificationsPanel — the shared §I1 notification list panel.
 *
 * Extracted from NotificationBell.tsx (§11 reuse) so the desktop
 * SiteHeader notifications modal and the mobile bell dropdown render
 * the SAME rows and states instead of forking. The panel owns:
 *   - the list query (useNotifications — only fetches while `open`),
 *   - mark-read on row click + the "Mark all read" bulk action,
 *   - loading / error / empty / load-more states,
 *   - the row's link to the server-built `link` (calls `onNavigate` on a
 *     plain click so the host surface can close itself).
 *
 * Hosts:
 *   - NotificationBell wraps it in its dropdown chrome (mobile sheet).
 *   - SiteHeader's NotifModal wraps it in the header-modal chrome and
 *     passes showTitle={false} — the modal head already renders a
 *     "Notifications" title + "See all" link, so the panel's own
 *     strip collapses to just the Mark-all action when present.
 *
 * Row rendering, copy, and the unread-count gating for "Mark all
 * read" are verbatim from NotificationBell — do not let the two
 * surfaces drift apart again.
 */

import { useEffect, useRef, type MouseEvent } from "react";

import type { Route } from "next";
import Link from "next/link";

import { Avatar } from "@/components/identity/Avatar";
import {
  useMarkReadMutation,
  useNotifications,
  useUnreadCount,
} from "@/hooks/useNotifications";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { NotificationItem } from "@/lib/api/types";
import { formatRelativeTime } from "@/lib/format";

/** The profile's Notifications tab, where the prefs form lives. */
export const NOTIFICATION_SETTINGS_HREF = "/u/me?tab=notifications" as Route;

interface NotificationsPanelProps {
  /** False for anon — the hooks short-circuit without firing. */
  enabled: boolean;
  /** The list only fetches while the host surface is open. */
  open: boolean;
  /**
   * Render the "NOTIFICATIONS" strip label. Default true (bell
   * dropdown). SiteHeader's modal passes false — its chrome already
   * carries the title.
   */
  showTitle?: boolean;
  /**
   * True on the full page: the list takes the height it needs and the page
   * scrolls, so Back returns to the same row (AppShell remembers the page's
   * scroll, not an inner box's). False in the bell: a window of its own size.
   */
  scrollsWithPage?: boolean;
  /** Called when a row opens in this tab, so the host can close its surface. */
  onNavigate: () => void;
}

export function NotificationsPanel({
  enabled,
  open,
  showTitle = true,
  scrollsWithPage = false,
  onNavigate,
}: NotificationsPanelProps) {
  const unread = useUnreadCount({ enabled });
  const list = useNotifications({ enabled: enabled && open });
  const markRead = useMarkReadMutation();

  const unreadCount = unread.data?.unread_count ?? 0;
  const items: NotificationItem[] = (list.data?.pages ?? []).flatMap((p) => p.items);

  // M-no3 (UX scan): the list follows the badge. BadgesProvider
  // invalidates this list whenever the unread count rises, open or not
  // (the header mounts this panel only while it is open).

  // §γ — copy is keyed on err.code; never render err.message. The
  // previous single hardcoded line is kept as the default, so the
  // common case reads exactly as it did.
  const failureCopy = humanizeCode(
    list.error,
    {
      bcc_unauthorized: "Sign in to read your notifications.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Notifications are temporarily unavailable. Try again shortly.",
      bcc_permission_denied: "You can’t read these notifications.",
      bcc_forbidden: "You can’t read these notifications.",
      // Third denial code: the control was already withheld for it, but the
      // copy fell through to a default ending in "Try again in a moment".
      bcc_blocked: "You can’t read these notifications.",
    },
    "Couldn’t load notifications. Try again in a moment.",
  );

  // A permission boundary does not move when the cursor does, so pressing
  // Retry against one can only fail the same way. Omitting `onRetry`
  // renders no button at all rather than an inert one.
  const retryIsHonest = !isPermissionDenial(list.error);

  const loadMoreRef = useRef<HTMLButtonElement | null>(null);
  const endRef = useRef<HTMLParagraphElement | null>(null);
  /** Did LOAD MORE hold focus at the moment it was activated? */
  const heldFocus = useRef(false);

  // When the control the viewer was standing on disappears because the
  // list ended, put them somewhere. ONLY when it held focus: a mouse user
  // scrolling elsewhere must not have the page yanked out from under them,
  // and this never fires on a first render that simply has no next page.
  useEffect(() => {
    if (list.hasNextPage) return;
    if (!heldFocus.current) return;
    heldFocus.current = false;
    endRef.current?.focus();
  }, [list.hasNextPage]);

  const markItemRead = (item: NotificationItem) => {
    if (!item.read) markRead.mutate(item.id);
  };

  // H8 (UX scan): a failed mark-read rolled the dots back with no word of
  // why. Say so, keyed on the code — never the server message.
  const markReadFailure = markRead.isError
    ? humanizeCode(
        markRead.error,
        {
          bcc_unauthorized: "Sign in again to update your notifications.",
          bcc_rate_limited: "Too many tries. Wait a moment, then try again.",
        },
        "Couldn’t mark these as read. Try again.",
      )
    : null;

  // F-320 (UX Low): marking ONE row read set the shared mutation pending,
  // and the bulk button said "Marking…" though nobody pressed it. Only the
  // bulk call (no id) is "marking all".
  const markingAll = markRead.isPending && markRead.variables === undefined;

  const showMarkAll = unreadCount >= 3;

  const markAllRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  /** Did Mark all read hold focus when it was pressed? */
  const markAllHeldFocus = useRef(false);

  const handleMarkAll = () => {
    if (markRead.isPending || unreadCount === 0) return;
    markAllHeldFocus.current = document.activeElement === markAllRef.current;
    markRead.mutate(undefined);
  };

  // The button leaves once nothing is unread, and took the keyboard's place
  // with it. The list is next. Only when the focus was really lost: whoever
  // has moved on meanwhile stays there.
  useEffect(() => {
    if (showMarkAll || !markAllHeldFocus.current) return;
    markAllHeldFocus.current = false;
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    listRef.current?.focus({ preventScroll: true });
  }, [showMarkAll]);

  return (
    // Renders directly on the host surface (SiteHeader's
    // .bcc-header-modal glass panel, or NotificationBell's .bcc-panel
    // on mobile) — no background of its own, so loading/empty/list
    // states all sit on ONE consistent surface instead of layering an
    // opaque cardstock block on top.
    //
    // M-no1 (UX scan): NOT role="menu". A menu promises arrow-key
    // navigation over menuitems only, and this panel holds a list of
    // notifications plus Mark all read, LOAD MORE and retry controls, and
    // each row's menuitem wrapped a <button> (one interactive role inside
    // another). It is a named list of rows, with the controls after it.
    // The host names the whole panel (the header's "Notifications" dialog,
    // or the /notifications page).
    <div className="flex flex-col gap-px overflow-hidden">
      {(showTitle || showMarkAll) && (
        <div
          className={
            "flex items-center px-4 py-2.5 " +
            (showTitle ? "justify-between" : "justify-end")
          }
        >
          {showTitle && (
            <span className="bcc-mono text-[12px] tracking-[0.2em] text-[var(--bcc-text-secondary)]">
              NOTIFICATIONS
            </span>
          )}
          {showMarkAll && (
            <button
              type="button"
              ref={markAllRef}
              onClick={handleMarkAll}
              // Not `disabled`: that would drop the focus (see LOAD MORE).
              aria-disabled={markRead.isPending || undefined}
              // M-no6: a 44px target (it was ~15px of underlined text).
              className="bcc-mono -my-2.5 inline-flex min-h-[44px] items-center px-2 text-[12px] tracking-[0.16em] normal-case text-[var(--bcc-text)] underline underline-offset-2 focus-visible:outline-offset-[-2px] aria-disabled:cursor-wait aria-disabled:text-[var(--bcc-text-muted)]"
            >
              {markingAll ? "Marking…" : "Mark all read"}
            </button>
          )}
        </div>
      )}

      {markReadFailure !== null && (
        <p role="alert" className="bcc-mono px-4 pb-1 text-[12px] text-bcc-text-error">
          {markReadFailure}
        </p>
      )}

      {/* A FIRST load that failed has nothing to keep, so the whole body
          is the failure. The two post-load failures are handled beside the
          rows below, where the rows survive. */}
      {list.isLoadingError ? (
        <div className="px-2 py-2">
          <LoadFailure
            message={failureCopy}
            {...(retryIsHonest ? { onRetry: () => void list.refetch() } : {})}
          />
        </div>
      ) : list.isLoading ? (
        // M-no5: row-shaped placeholders (the shared Skeleton, which
        // respects reduced motion) instead of a bare "Loading…".
        <div className="flex flex-col gap-px px-2 py-2">
          <span className="sr-only">Loading notifications…</span>
          <Skeleton className="h-14" count={3} />
        </div>
      ) : items.length === 0 && !list.isError ? (
        // M-no5: not a dead end. Where to choose what arrives here.
        <div className="bcc-mono flex flex-col items-center gap-2 px-4 py-6 text-center text-[12px] text-[var(--bcc-text-secondary)]">
          <span>No notifications yet.</span>
          <Link
            href={NOTIFICATION_SETTINGS_HREF}
            onClick={onNavigate}
            className="inline-flex min-h-[44px] items-center text-[var(--bcc-text)] underline underline-offset-2"
          >
            Notification settings
          </Link>
        </div>
      ) : (
        <div
          className={
            "flex flex-col gap-px" + (scrollsWithPage ? "" : " max-h-[60vh] overflow-y-auto")
          }
        >
          <ul
            ref={listRef}
            tabIndex={-1}
            aria-label="Notifications"
            className="flex flex-col gap-px focus-visible:outline-offset-[-2px]"
          >
            {items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onRead={() => markItemRead(item)}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
          {/* A failed REFRESH is not a failed cursor: the retained pages
              and the cursor taken from the last of them are still
              coherent, so LOAD MORE deliberately stays available below
              and this control refetches. Reachable here in normal use —
              `markRead` and `markAllRead` both invalidate this key, and
              the app-wide `retry: 1` means two consecutive failures
              surface it. */}
          {list.isRefetchError && (
            <div>
              <LoadFailure
                message={failureCopy}
                {...(retryIsHonest ? { onRetry: () => void list.refetch() } : {})}
              />
            </div>
          )}

          {/* Cursor safety: while the NEXT cursor is failed, LOAD MORE is
              WITHDRAWN so it cannot advance past — and so silently skip —
              the page that failed. Retry resumes that same cursor with
              `fetchNextPage()`; it must never be `refetch()`, which would
              re-request every page already loaded. */}
          {list.isFetchNextPageError ? (
            <div>
              <LoadFailure
                message={failureCopy}
                {...(retryIsHonest ? { onRetry: () => void list.fetchNextPage() } : {})}
              />
            </div>
          ) : (
            list.hasNextPage && (
              <div>
                {/* Not `disabled` while fetching: a disabled element is
                    removed from the tab order and the browser blurs it, so
                    disabling the button the viewer just pressed drops focus
                    to <body>. Measured: after activating LOAD MORE,
                    `document.activeElement` was `<body>` and a keyboard
                    user had to tab in from the top of the document to
                    reach it again — at the BOTTOM of a list that had just
                    grown. Focusable + `aria-disabled` + an inert handler
                    keeps focus where the viewer put it. Same reasoning,
                    same shape, as PagerNav's chips. */}
                <button
                  type="button"
                  ref={loadMoreRef}
                  onClick={() => {
                    if (list.isFetchingNextPage) return;
                    // Recorded HERE, not in an effect: by the time an
                    // effect runs the button may already be gone and
                    // `document.activeElement` already `<body>`, so the
                    // one fact we need would be unrecoverable.
                    heldFocus.current =
                      loadMoreRef.current !== null &&
                      document.activeElement === loadMoreRef.current;
                    void list.fetchNextPage();
                  }}
                  aria-disabled={list.isFetchingNextPage || undefined}
                  aria-busy={list.isFetchingNextPage || undefined}
                  className={
                    "bcc-mono min-h-[44px] w-full px-4 py-2.5 text-center text-[12px] tracking-[0.18em] text-[var(--bcc-text)] hover:bg-[var(--bcc-surface-hover)] focus-visible:outline-offset-[-2px]" +
                    (list.isFetchingNextPage ? " cursor-wait" : "")
                  }
                >
                  {list.isFetchingNextPage ? "LOADING…" : "LOAD MORE"}
                </button>
              </div>
            )
          )}

          {/* Where focus lands when LOAD MORE legitimately disappears.
              Measured: activating it on the last page removed the focused
              element, and focus fell to `<body>` — at the BOTTOM of a list
              that had just grown, so a keyboard user had to tab in from
              the top of the document to get anywhere.

              Deliberately NOT a live region. This panel has none, and the
              reading happens because focus MOVES here, which is one
              announcement rather than two. */}
          {!list.hasNextPage && !list.isError && (
            <div>
              <p
                ref={endRef}
                tabIndex={-1}
                data-testid="notifications-end-of-list"
                className="bcc-mono px-4 py-2.5 text-center text-[12px] tracking-[0.18em] text-[var(--bcc-text-secondary)]"
              >
                End of the list.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface NotificationRowProps {
  item: NotificationItem;
  onRead: () => void;
  onNavigate: () => void;
}

function NotificationRow({ item, onRead, onNavigate }: NotificationRowProps) {
  const gone = item.target_available === false;
  const goneId = `notification-gone-${item.id}`;
  const rowClass =
    "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[var(--bcc-surface-hover)] focus-visible:outline-offset-[-2px] " +
    (item.read ? "" : "bg-[var(--bcc-accent-subtle)]");

  // Opened in another tab (Ctrl, Cmd, Shift or the middle button), a row is
  // read too, but this tab stays where it is, so the host stays open.
  const handleClick = (event: MouseEvent) => {
    onRead();
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    onNavigate();
  };
  const handleAuxClick = (event: MouseEvent) => {
    if (event.button === 1) onRead();
  };

  const content = (
    <>
      {/* H9 (UX scan): the unread dot is aria-hidden, so read and unread
          rows sounded identical to a screen reader. */}
      {!item.read && (
        <>
          <span className="sr-only">Unread:</span>{" "}
        </>
      )}
      {!item.read && (
        <span
          aria-hidden
          className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: "var(--bcc-accent)" }}
        />
      )}
      {item.read && <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0" />}

      {/*
        Sprint 1 Identity Grammar — actor Avatar gives the bell social
        presence. NotificationActor ships handle / display_name /
        avatar_url (types.ts:848-854); rank+tier are NOT on the actor
        view-model so we render the plain Avatar (no tier ring,
        gracefully degrades to initials when avatar_url is empty).
      */}
      <span aria-hidden className={"mt-0.5 shrink-0" + (gone ? " opacity-60" : "")}>
        <Avatar
          avatarUrl={item.actor.avatar_url === "" ? null : item.actor.avatar_url}
          handle={item.actor.handle}
          displayName={item.actor.display_name}
          size="sm"
          variant="rounded"
        />
      </span>

      <span className="flex flex-1 flex-col gap-1 overflow-hidden">
        <span className={"text-sm " + (gone ? "text-[var(--bcc-text-secondary)]" : "text-[var(--bcc-text)]")}>
          {item.message}
        </span>
        {item.created_at !== "" && (
          <span className="bcc-mono text-[12px] tracking-[0.12em] text-[var(--bcc-text-secondary)]">
            {formatRelativeTime(item.created_at)}
          </span>
        )}
        {gone && (
          <span id={goneId} className="bcc-mono text-[12px] tracking-[0.06em] text-[var(--bcc-text-secondary)]">
            This post is no longer available.
          </span>
        )}
      </span>
    </>
  );

  return (
    <li>
      {gone ? (
        // F-245: the post is gone or hidden. A link would land on a 404 (or
        // the Floor) with no explanation; the row says why, so a click only
        // marks it read and the panel stays put.
        <button type="button" onClick={onRead} aria-describedby={goneId} className={rowClass}>
          {content}
        </button>
      ) : (
        // No prefetch: twenty rows would each ask the server for their page.
        <Link
          href={item.link as Route}
          prefetch={false}
          onClick={handleClick}
          onAuxClick={handleAuxClick}
          className={rowClass}
        >
          {content}
        </Link>
      )}
    </li>
  );
}
