"use client";

/**
 * ThreadView — chat-style message bubbles for a single conversation.
 *
 * Bubble alignment:
 *   - Authored by the viewer → right-aligned cardstock-edge bubble
 *   - Authored by anyone else → left-aligned cardstock-deep bubble
 *   - `is_inline_notice === true` → centered austere mono line, no
 *     avatar, no bubble (PeepSo system events: "X joined", "Y left")
 *
 * Messages from senders the viewer has blocked (bcc-trust #122) render
 * collapsed. The ONLY predicate is the server's `sender_blocked_by_viewer`
 * flag — never inferred from anything else. Consecutive flagged messages
 * group into one collapsed row; "Show" reveals the whole run in place via
 * `useRevealBlockedMessages`. Reveal state is local and ephemeral: reload
 * collapses again, and nothing is unblocked or persisted. Inline notices
 * are never collapsed.
 *
 * Auto-scrolls to bottom on initial render and on new server messages.
 * Respects `prefers-reduced-motion`: skips smooth scroll when the OS
 * setting is on.
 *
 * A reader scrolled up into history is never yanked down by a polled
 * message; instead a "New messages ↓" pill appears (F-319). It jumps to
 * the latest message and the composer, and goes away on its own once the
 * reader scrolls back to the bottom. No count: it says there is something
 * new, not how much.
 *
 * "Load earlier messages" puts older messages in above. The message
 * the reader was looking at stays where it is on the screen, the button
 * keeps the focus, and nothing is loaded without a press. No line says that
 * the conversation begins here: the server can't promise it.
 *
 * A line with the day stands above the first message of each day, because
 * the bubbles only carry the time.
 *
 * F-319 (M-me1): a long unbroken string (a hash, an address, a URL) ran
 * out of the bubble. `break-words` only breaks a word that can't fit on a
 * line of its own, and the flex column it sits in wouldn't shrink below
 * that word's width (min-width: auto). The column is now `min-w-0` and the
 * bubble wraps with `overflow-wrap: anywhere`.
 *
 * F-319 (L-me3): the whole thread used to be the live region, so a member's
 * own send was read back to them, and an empty thread had no region at all
 * (it renders the "say hi" sheet), so the first message arrived with its
 * region and wasn't announced. Now one sr-only polite region, mounted
 * empty in both states, says only what's NEW and from SOMEONE ELSE: "New
 * message from Dana: …", a fresh keyed span per arrival (#328). Messages
 * already there when the thread opens are not announced, and neither are
 * a blocked sender's (they render collapsed) or inline notices.
 *
 * The other person's name and picture go to their profile (project owner,
 * 2026-12-27); the viewer's own don't. One Tab stop for a run of messages
 * by the same person, on the first one's name: the reply box comes after
 * the whole thread. A collapsed run stays without links until it's opened.
 */

import Link from "next/link";
import {
  Fragment,
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Avatar } from "@/components/identity/Avatar";
import { stripHtml } from "@/components/messages/strip-html";
import { BottomSlot } from "@/components/ui/BottomSlot";
import { BUTTON_ROLE, buttonRoleClass } from "@/components/ui/button-roles";
import { Spinner } from "@/components/ui/Spinner";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useRevealBlockedMessages } from "@/hooks/useRevealBlockedMessages";
import { humanizeCode, isNonRetryableFixedReadFailure } from "@/lib/api/errors";
import {
  BLOCKED_SENDER_PLACEHOLDER,
  type MessageItem,
  type MessageUserMini,
} from "@/lib/api/types";
import {
  distanceToBottom,
  findScrollAncestor,
  readScrollTop,
  setScrollTop,
} from "@/lib/dom/scroll-ancestor";
import { personRoute } from "@/lib/messages/person-route";

interface ThreadViewProps {
  conversationId: number;
  items: MessageItem[];
  viewerId: number | null;
  /**
   * The element to bring into view with the newest message — the page
   * passes the composer's wrapper so a reply box is never scrolled below
   * the fold. Falls back to the end of the thread.
   */
  bottomAnchorRef?: RefObject<HTMLElement | null>;
  /** There are older messages than the ones in `items`. */
  hasEarlier?: boolean;
  onLoadEarlier?: () => void;
  isLoadingEarlier?: boolean;
  earlierFailed?: boolean;
}

type ThreadSegment =
  | { kind: "message"; msg: MessageItem }
  | { kind: "blocked"; msgs: MessageItem[] };

/**
 * Fold consecutive flagged messages into one `blocked` segment. Any
 * unflagged message or inline notice ends the run, so a run broken by a
 * normal message forms two groups.
 */
function segmentThread(items: readonly MessageItem[]): ThreadSegment[] {
  const out: ThreadSegment[] = [];
  for (const msg of items) {
    if (msg.sender_blocked_by_viewer && !msg.is_inline_notice) {
      const last = out[out.length - 1];
      if (last !== undefined && last.kind === "blocked") last.msgs.push(msg);
      else out.push({ kind: "blocked", msgs: [msg] });
    } else {
      out.push({ kind: "message", msg });
    }
  }
  return out;
}

/** Within this many px of the bottom counts as "reading the latest". */
const NEAR_BOTTOM_PX = 240;

export function ThreadView({
  conversationId,
  items,
  viewerId,
  bottomAnchorRef,
  hasEarlier = false,
  onLoadEarlier,
  isLoadingEarlier = false,
  earlierFailed = false,
}: ThreadViewProps) {
  const reducedMotion = usePrefersReducedMotion();
  const endRef = useRef<HTMLDivElement | null>(null);
  const prevLastIdRef = useRef<number | null>(null);
  const segments = useMemo(() => segmentThread(items), [items]);

  // Where the reader was BEFORE new messages rendered: measured on scroll,
  // because by the time the effect below runs the page has already grown.
  // L-me3: what's new from someone else, announced once per arrival.
  const [earlierLoaded, setEarlierLoaded] = useState(0);
  const [arrival, setArrival] = useState<{ seq: number; text: string } | null>(null);
  const arrivalSeq = useRef(0);
  const newestSeenRef = useRef<number | null>(null);
  useEffect(() => {
    const newest = Math.max(0, ...items.map((m) => m.id));
    if (newestSeenRef.current === null) {
      // What the thread opened with is already on screen, not news.
      newestSeenRef.current = newest;
      return;
    }
    // By id, so the older messages somebody loads are not news either.
    const seen = newestSeenRef.current;
    const fresh = items.filter((m) => m.id > seen);
    newestSeenRef.current = Math.max(seen, newest);
    const fromOthers = fresh.filter(
      (m) => !m.is_inline_notice && !m.sender_blocked_by_viewer && !isMine(m, viewerId),
    );
    const latest = fromOthers[fromOthers.length - 1];
    if (latest === undefined) return;
    const who = nameOf(latest.author ?? null);
    const body = stripHtml(latest.body);
    const one = who !== "" ? `New message from ${who}: ${body}` : `New message: ${body}`;
    arrivalSeq.current += 1;
    setArrival({
      seq: arrivalSeq.current,
      text: fromOthers.length === 1 ? one : `${fromOthers.length} new messages. ${one}`,
    });
  }, [items, viewerId]);
  const announcer = (
    <p aria-live="polite" aria-atomic="true" className="sr-only">
      {arrival !== null && <span key={arrival.seq}>{arrival.text}</span>}
    </p>
  );
  const earlierAnnouncer = (
    <p aria-live="polite" aria-atomic="true" className="sr-only">
      {earlierLoaded > 0 && <span key={earlierLoaded}>Earlier messages loaded.</span>}
    </p>
  );

  const nearBottomRef = useRef(true);
  // F-319: a message arrived while the reader was up in history.
  const [hasUnseen, setHasUnseen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isEmpty = items.length === 0;
  useEffect(() => {
    // The middle column scrolls, not the window.
    const scroller = findScrollAncestor(containerRef.current);
    const onScroll = () => {
      const near = distanceToBottom(scroller) < NEAR_BOTTOM_PX;
      nearBottomRef.current = near;
      if (near) setHasUnseen(false);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
    // The first message puts the container on the page.
  }, [isEmpty]);

  // Older messages go in ABOVE the ones on screen. Move the scroll position
  // along by the height they take, before the browser paints.
  const firstRef = useRef<{ messageId: number; rowId: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const container = containerRef.current;
    const messageId = items[0]?.id;
    const firstSegment = segments[0];
    if (container === null || messageId === undefined || firstSegment === undefined) {
      firstRef.current = null;
      return;
    }
    const topOf = (rowId: number): number | null => {
      const row = container.querySelector(`[data-row-id="${rowId}"]`);
      if (row === null) return null;
      return row.getBoundingClientRect().top - container.getBoundingClientRect().top;
    };
    const before = firstRef.current;
    if (before !== null && messageId < before.messageId) {
      const top = topOf(before.rowId);
      if (top !== null) {
        const scroller = findScrollAncestor(container);
        setScrollTop(scroller, readScrollTop(scroller) + top - before.top);
        setEarlierLoaded((n) => n + 1);
      }
    }
    const rowId = rowIdOf(firstSegment);
    firstRef.current = { messageId, rowId, top: topOf(rowId) ?? 0 };
  }, [items, segments]);

  // The button goes away after the last part. Whoever pressed it with the
  // keyboard keeps their place in the thread instead of landing on <body>.
  const earlierButtonRef = useRef<HTMLButtonElement | null>(null);
  const showEarlier = hasEarlier && onLoadEarlier !== undefined;
  const earlierHadFocusRef = useRef(false);
  useEffect(() => {
    if (!showEarlier && earlierHadFocusRef.current && document.activeElement === document.body) {
      containerRef.current?.focus({ preventScroll: true });
    }
    earlierHadFocusRef.current =
      showEarlier && document.activeElement === earlierButtonRef.current;
  });

  // Bring the newest message into view — together with the composer
  // below it (bottomAnchorRef), not just the last bubble, which used to
  // push the composer below the fold (UX scan H12). Only on first load,
  // for the viewer's own message, or when the reader was already at the
  // bottom: someone scrolled up to read history is never yanked down by
  // a polled message. The initial scroll is instant (no page-load lurch);
  // later ones honour reduced motion.
  useEffect(() => {
    if (items.length === 0) return;
    const last = items[items.length - 1];
    const lastId = last?.id ?? null;
    const isInitial = prevLastIdRef.current === null;
    const grew = !isInitial && lastId !== prevLastIdRef.current;
    const mine = last !== undefined && isMine(last, viewerId);

    if (isInitial || (grew && (mine || nearBottomRef.current))) {
      (bottomAnchorRef?.current ?? endRef.current)?.scrollIntoView({
        behavior: isInitial || reducedMotion ? "auto" : "smooth",
        block: "end",
      });
      nearBottomRef.current = true;
      setHasUnseen(false);
    } else if (grew && lastId !== null && lastId > (prevLastIdRef.current ?? 0)) {
      // Only a NEWER last message: the newest one being deleted also
      // changes the last id, and that is not "new messages".
      setHasUnseen(true);
    }
    prevLastIdRef.current = lastId;
  }, [items, reducedMotion, viewerId, bottomAnchorRef]);

  const jumpToLatest = () => {
    (bottomAnchorRef?.current ?? endRef.current)?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "end",
    });
    nearBottomRef.current = true;
    setHasUnseen(false);
    // The pill unmounts on click; land focus where the reader is going
    // (the reply box when there is one, else the thread) rather than on
    // <body>.
    const target =
      bottomAnchorRef?.current?.querySelector<HTMLElement>("textarea") ?? containerRef.current;
    target?.focus({ preventScroll: true });
  };

  if (isEmpty) {
    return (
      <>
        {announcer}
        <div className="bcc-panel p-6 text-center">
          <p className="bcc-mono text-bcc-text-secondary">No messages yet — say hi.</p>
        </div>
      </>
    );
  }

  return (
    <>
      {announcer}
      {earlierAnnouncer}
      <div
        ref={containerRef}
        tabIndex={-1}
        // The browser's own scroll anchoring would move the page a second
        // time when older messages go in.
        className="flex flex-col gap-3 [overflow-anchor:none] focus:outline-none"
      >
        {showEarlier && (
          <div className="mb-3 flex flex-col items-center gap-2">
            {earlierFailed && !isLoadingEarlier && (
              <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
                Couldn&apos;t load earlier messages. Try again in a moment.
              </p>
            )}
            <button
              ref={earlierButtonRef}
              type="button"
              onClick={onLoadEarlier}
              // Not `disabled`, which would drop the keyboard's place.
              aria-disabled={isLoadingEarlier}
              className={buttonRoleClass("quiet", isLoadingEarlier)}
            >
              {isLoadingEarlier ? "Loading…" : "Load earlier messages"}
            </button>
          </div>
        )}
        {segments.map((seg, index) => {
          const first = seg.kind === "blocked" ? seg.msgs[0] : seg.msg;
          if (first === undefined) return null;
          const previous = segments[index - 1];
          const day = dayOf(first.posted_at);
          const showDay = day !== "" && (previous === undefined || dayOf(lastOf(previous)?.posted_at ?? "") !== day);
          return (
            <Fragment key={`${seg.kind}-${rowIdOf(seg)}`}>
              {showDay && <DayLine iso={first.posted_at} />}
              <div data-row-id={rowIdOf(seg)}>
                {seg.kind === "blocked" ? (
                  <BlockedRun
                    conversationId={conversationId}
                    msgs={seg.msgs}
                    viewerId={viewerId}
                  />
                ) : seg.msg.is_inline_notice ? (
                  <p className="bcc-mono mx-auto text-center text-[10px] tracking-[0.18em] text-bcc-text-secondary">
                    {stripHtml(seg.msg.body)}
                  </p>
                ) : (
                  <Bubble
                    msg={seg.msg}
                    isMine={isMine(seg.msg, viewerId)}
                    follows={previous?.kind === "message" && sameAuthor(previous.msg, seg.msg)}
                  />
                )}
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef} aria-hidden />
      </div>
      {hasUnseen && (
        // Outside the thread's live region: the new message itself is
        // announced there, so the pill appearing is not announced again.
        // F-514: in the shared BottomSlot, stacked with the consent banner
        // and the other bottom-centre notices instead of under them.
        <BottomSlot>
          <button
            type="button"
            onClick={jumpToLatest}
            // The secondary role, on its own opaque fill: it floats over the
            // thread, so the role's transparent ground would show messages
            // through it.
            className={`${BUTTON_ROLE.secondary} pointer-events-auto bg-bcc-surface shadow-lg hover:bg-bcc-surface-hover`}
          >
            New messages <span aria-hidden>↓</span>
          </button>
        </BottomSlot>
      )}
    </>
  );
}

function lastOf(segment: ThreadSegment): MessageItem | undefined {
  return segment.kind === "blocked" ? segment.msgs[segment.msgs.length - 1] : segment.msg;
}

/**
 * A row goes by its LAST message. Older messages can join a blocked run at
 * the top, and what was revealed there has to stay revealed.
 */
function rowIdOf(segment: ThreadSegment): number {
  return lastOf(segment)?.id ?? 0;
}

/** The reader's own calendar day, or "" when there is no usable date. */
function dayOf(iso: string): string {
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? "" : new Date(ts).toDateString();
}

function DayLine({ iso }: { iso: string }) {
  return (
    <p className="bcc-mono mt-3 text-center text-[11px] text-bcc-text-secondary">
      <time dateTime={iso}>{formatDay(iso)}</time>
    </p>
  );
}

function formatDay(iso: string): string {
  const date = new Date(Date.parse(iso));
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

function isMine(msg: MessageItem, viewerId: number | null): boolean {
  return viewerId !== null && msg.author?.id === viewerId;
}

/** Both messages are by one person, with nothing in between that has no name. */
function sameAuthor(before: MessageItem | undefined, msg: MessageItem): boolean {
  return before !== undefined && !before.is_inline_notice && before.author !== null && before.author.id === msg.author?.id;
}

function Bubble({
  msg,
  isMine,
  follows,
  body = msg.body,
}: {
  msg: MessageItem;
  isMine: boolean;
  /** The message above is by the same person: its name is their Tab stop. */
  follows: boolean;
  /** Overrides `msg.body` — a revealed blocked-sender message. */
  body?: string;
}) {
  const author = msg.author;
  const authorName = nameOf(author);
  const profile = isMine ? null : personRoute(author);
  const avatar = (
    <Avatar
      avatarUrl={author?.avatar_url ?? null}
      handle={author?.handle ?? ""}
      displayName={author?.display_name}
      size="sm"
      variant="rounded"
    />
  );

  return (
    <div
      className={
        "flex gap-2 " + (isMine ? "flex-row-reverse" : "flex-row")
      }
    >
      {profile === null ? (
        avatar
      ) : (
        // The name beside it is the same link, said and reached once.
        <Link href={profile} prefetch={false} tabIndex={-1} aria-hidden className={`${HIT_AREA_44} flex shrink-0 self-start`}>
          {avatar}
        </Link>
      )}
      <div
        className={
          "flex min-w-0 max-w-[80%] flex-col gap-1 " +
          (isMine ? "items-end" : "items-start")
        }
      >
        {!isMine && authorName !== "" && (
          <span className="bcc-mono px-1 text-[10px] tracking-[0.16em] text-bcc-text-secondary">
            {profile === null ? (
              authorName
            ) : (
              // Taller to a tap, up into the space between two messages and
              // no further than the bubble's edge below.
              <Link
                href={profile}
                prefetch={false}
                tabIndex={follows ? -1 : undefined}
                className="-mb-1 -mt-3 block pb-1 pt-3 hover:underline"
              >
                {authorName}
              </Link>
            )}
          </span>
        )}
        <div
          className={
            "max-w-full rounded-bcc-lg px-3 py-2 text-sm whitespace-pre-wrap [overflow-wrap:anywhere] " +
            (isMine
              ? "border border-bcc-accent bg-bcc-accent-subtle text-bcc-text"
              : "border border-bcc-border bg-bcc-surface-raised text-bcc-text")
          }
        >
          {stripHtml(body)}
        </div>
        <MessageTime iso={msg.posted_at} />
      </div>
    </div>
  );
}

function MessageTime({ iso }: { iso: string }) {
  return (
    <time
      dateTime={iso}
      className="bcc-mono px-1 text-[9px] tracking-[0.16em] text-bcc-text-secondary"
      suppressHydrationWarning
    >
      {formatTime(iso)}
    </time>
  );
}

/**
 * One collapsed row for a run of consecutive messages whose sender the
 * viewer has blocked.
 *
 *   - 1 message  → "Message from someone you have blocked"
 *   - N, one sender → "N messages from someone you have blocked"
 *   - N, several senders → "N messages from people you have blocked",
 *     labelled with the first sender plus a count of the others.
 *
 * The avatar is the run's first sender; the time is that message's, or a
 * first – last span for a run. "Show" resolves every body in the run and
 * reveals them in place as normal bubbles under a "Hide" bar. A failed
 * reveal leaves the row collapsed with an inline error.
 */
const BlockedRun = memo(function BlockedRun({
  conversationId,
  msgs,
  viewerId,
}: {
  conversationId: number;
  msgs: MessageItem[];
  viewerId: number | null;
}) {
  const [requested, setRequested] = useState(false);
  const regionId = useId();
  const summaryId = useId();
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const refocusToggle = useRef(false);

  const reveal = useRevealBlockedMessages(conversationId, msgs, requested);
  const expanded = requested && reveal.bodies !== null;

  // The toggle moves between the collapsed row and the expanded bar;
  // keep keyboard focus on it across that swap.
  useEffect(() => {
    if (!refocusToggle.current) return;
    refocusToggle.current = false;
    toggleRef.current?.focus();
  }, [expanded]);

  const count = msgs.length;
  const first = msgs[0];
  const last = msgs[count - 1];
  if (first === undefined || last === undefined) return null;

  const senders = distinctSenders(msgs);
  const summary =
    count === 1
      ? BLOCKED_SENDER_PLACEHOLDER
      : `${count} messages from ${senders.length > 1 ? "people" : "someone"} you have blocked`;
  const senderLabel = senderLabelOf(senders);
  const showLabel = count === 1 ? "Show message" : `Show ${count} messages`;
  const hideLabel = count === 1 ? "Hide message" : `Hide ${count} messages`;

  // A reveal that failed in a way no retry can fix (404, 403) is a dead
  // end: the toggle goes inert rather than re-requesting on every tap.
  const deadEnd =
    requested && reveal.error !== null && isNonRetryableFixedReadFailure(reveal.error);

  const onToggle = () => {
    // aria-disabled rather than `disabled`, so focus isn't dropped while
    // a reveal is in flight or after a dead end.
    if (reveal.isLoading || deadEnd) return;
    refocusToggle.current = true;
    if (expanded) {
      setRequested(false);
    } else if (requested && reveal.error !== null) {
      reveal.retry();
    } else {
      setRequested(true);
    }
  };

  const toggle = (
    <button
      ref={toggleRef}
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={regionId}
      aria-disabled={reveal.isLoading || deadEnd}
      className={
        "bcc-mono inline-flex min-h-[44px] items-center text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary underline-offset-2 transition hover:text-bcc-text hover:underline aria-disabled:opacity-50 " +
        (reveal.isLoading ? "cursor-wait" : deadEnd ? "cursor-not-allowed" : "")
      }
    >
      {expanded ? hideLabel : showLabel}
    </button>
  );

  const region = (
    <div
      id={regionId}
      hidden={!expanded}
      className="flex flex-col gap-3 motion-safe:[animation:bcc-fade-in_0.15s_ease_forwards]"
    >
      {expanded &&
        msgs.map((msg, index) => (
          <Bubble
            key={msg.id}
            msg={msg}
            isMine={isMine(msg, viewerId)}
            follows={sameAuthor(msgs[index - 1], msg)}
            body={reveal.bodies?.get(msg.id) ?? ""}
          />
        ))}
    </div>
  );

  if (expanded) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 border-b border-dashed border-bcc-border">
          <span className="bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary">
            {summary}
          </span>
          {toggle}
        </div>
        {region}
      </div>
    );
  }

  const error = requested ? reveal.error : null;

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-labelledby={summaryId} className="flex flex-row gap-2">
        <Avatar
          avatarUrl={first.author?.avatar_url ?? null}
          handle={first.author?.handle ?? ""}
          displayName={first.author?.display_name}
          size="sm"
          variant="rounded"
        />
        <div className="flex min-w-0 max-w-[80%] flex-col items-start gap-1">
          {senderLabel !== "" && (
            <span className="bcc-mono px-1 text-[10px] tracking-[0.16em] text-bcc-text-secondary">
              {senderLabel}
            </span>
          )}
          <div className="flex flex-wrap items-center gap-x-3 rounded-bcc-lg border border-dashed border-bcc-border px-3">
            <p id={summaryId} className="py-2 font-serif text-sm italic text-bcc-text-secondary">
              {summary}
            </p>
            {toggle}
            {reveal.isLoading && (
              <Spinner size={14} className="text-bcc-text-secondary" />
            )}
          </div>
          <span className="flex items-center gap-1">
            <MessageTime iso={first.posted_at} />
            {count > 1 && formatTime(last.posted_at) !== formatTime(first.posted_at) && (
              <>
                <span aria-hidden className="bcc-mono text-[9px] text-bcc-text-secondary">–</span>
                <MessageTime iso={last.posted_at} />
              </>
            )}
          </span>
          {error !== null && (
            <div className="flex flex-wrap items-center gap-x-3 px-1">
              <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
                {/* §γ — copy is keyed on err.code; never render err.message. */}
                {humanizeCode(
                  error,
                  {
                    bcc_not_found: "This message is no longer available.",
                    bcc_unauthorized:
                      "Your session expired — sign in again to show this message.",
                    bcc_rate_limited:
                      "Too many requests — try again in a moment.",
                  },
                  "Couldn't show this message. Try again in a moment.",
                )}
              </p>
              {!isNonRetryableFixedReadFailure(error) && (
                <button
                  type="button"
                  // In-flight guard: React Query v5 keeps `error` set while
                  // a refetch runs, so the button stays up during a retry.
                  onClick={() => {
                    if (!reveal.isLoading) reveal.retry();
                  }}
                  aria-disabled={reveal.isLoading}
                  className="bcc-mono inline-flex min-h-[44px] items-center text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary transition hover:text-bcc-text hover:underline aria-disabled:cursor-wait aria-disabled:opacity-50"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {region}
    </div>
  );
});

function nameOf(user: MessageUserMini | null): string {
  if (user === null) return "";
  return user.display_name !== "" ? user.display_name : user.handle;
}

function distinctSenders(msgs: readonly MessageItem[]): MessageUserMini[] {
  const seen = new Set<number>();
  const out: MessageUserMini[] = [];
  for (const msg of msgs) {
    if (msg.author === null || seen.has(msg.author.id)) continue;
    seen.add(msg.author.id);
    out.push(msg.author);
  }
  return out;
}

/** First sender's name, plus a count of the others when there are several. */
function senderLabelOf(senders: readonly MessageUserMini[]): string {
  const first = senders[0];
  if (first === undefined) return "";
  const name = nameOf(first);
  const others = senders.length - 1;
  if (others === 0) return name;
  return `${name} + ${others} ${others === 1 ? "other" : "others"}`;
}

function formatTime(iso: string): string {
  if (iso === "") return "";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const d = new Date(ts);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
