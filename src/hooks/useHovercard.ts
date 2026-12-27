"use client";

/**
 * useHovercard — the shared open/close/position machinery for desktop
 * hover cards (avatar bylines AND @mention links). Encapsulates the hover
 * intent timers, the `(hover: hover)` gate, viewport-aware positioning,
 * and close-on-scroll/Escape, so each hover surface only supplies its
 * trigger element and the card to render.
 *
 * The consumer spreads `triggerHandlers` on a `<span ref={triggerRef}>`
 * around its trigger, and (when `open`) portals its card to document.body
 * at `coords`, spreading `popoverHandlers` so moving onto the card keeps
 * it open. Portaling is why the card can't be clipped by an ancestor's
 * `overflow: hidden` (e.g. the sidebar widget cards).
 *
 * A window that opens from the card (the question before a vouch is removed)
 * lives inside it. While one is open, nothing closes the card: that would
 * take the question away, and the button the focus goes back to.
 */

import { useEffect, useRef, useState, type RefObject } from "react";

const OPEN_DELAY_MS = 300;
const CLOSE_DELAY_MS = 150;
const CARD_WIDTH = 288; // w-72
// Room to keep free for a card with a bio, counts and both buttons. Only used
// to pick a side: the card's real height changes when its profile arrives, so
// no position may depend on it.
const CARD_ROOM = 350;
const GAP = 8;
const MARGIN = 12;

/** Fixed to the edge that touches the trigger, so the card grows away from it. */
export type HovercardCoords = { left: number } & ({ top: number } | { bottom: number });

export interface Hovercard {
  open: boolean;
  coords: HovercardCoords | null;
  triggerRef: RefObject<HTMLSpanElement | null>;
  /** Immediate close, bypassing the hover-intent timers — see its own doc comment. */
  close: () => void;
  triggerHandlers: { onMouseEnter: () => void; onMouseLeave: () => void };
  popoverHandlers: { onMouseEnter: () => void; onMouseLeave: () => void };
}

function computePosition(rect: DOMRect): HovercardCoords {
  // Horizontal: align to the trigger, clamped into the viewport (sidebar
  // avatars sit near the right edge, so this flips them left).
  let left = rect.left;
  if (left + CARD_WIDTH > window.innerWidth - MARGIN) {
    left = window.innerWidth - CARD_WIDTH - MARGIN;
  }
  if (left < MARGIN) left = MARGIN;

  // Vertical: below the trigger, or above it when only there is room.
  const below = { top: rect.bottom + GAP, left };
  const above = { bottom: window.innerHeight - rect.top + GAP, left };
  const roomBelow = window.innerHeight - MARGIN - below.top;
  const roomAbove = rect.top - GAP - MARGIN;
  if (roomBelow >= CARD_ROOM) return below;
  if (roomAbove >= CARD_ROOM) return above;

  // A low window has room for neither: stand beside the trigger. On top of it,
  // the card would close by itself as soon as it moved from under the pointer.
  const top = Math.max(MARGIN, Math.min(rect.top, window.innerHeight - MARGIN - CARD_ROOM));
  const toTheLeft = rect.left - GAP - CARD_WIDTH;
  if (toTheLeft >= MARGIN) return { top, left: toTheLeft };
  const toTheRight = rect.right + GAP;
  if (toTheRight + CARD_WIDTH <= window.innerWidth - MARGIN) return { top, left: toTheRight };
  return roomAbove > roomBelow ? above : below;
}

const openWindows = () => Array.from(document.querySelectorAll('[aria-modal="true"]'));

export function useHovercard(): Hovercard {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<HovercardCoords | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<EventTarget | null>(null);
  // The windows that were open before the card: a post's own window has author
  // cards in it, and Escape and scrolling close those as anywhere else.
  const windowsBefore = useRef<Element[]>([]);
  const isAsking = () => openWindows().some((w) => !windowsBefore.current.includes(w));

  const clearTimers = () => {
    if (openTimer.current !== null) {
      clearTimeout(openTimer.current);
      openTimer.current = null;
    }
    if (closeTimer.current !== null) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const canHover = () =>
    typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

  const handleEnter = () => {
    if (!canHover()) return;
    clearTimers();
    openTimer.current = setTimeout(() => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect !== undefined) setCoords(computePosition(rect));
      if (!open) windowsBefore.current = openWindows();
      setOpen(true);
    }, OPEN_DELAY_MS);
  };

  // React passes the event; the optional type keeps the handlers' plain shape.
  const handleCardEnter = (e?: { currentTarget: EventTarget }) => {
    cardRef.current = e?.currentTarget ?? null;
    handleEnter();
  };

  const handleLeave = () => {
    clearTimers();
    closeTimer.current = setTimeout(() => {
      if (!isAsking()) setOpen(false);
    }, CLOSE_DELAY_MS);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isAsking()) setOpen(false);
    };
    // A fixed popover would detach from a scrolled trigger — close instead.
    // Capture phase so inner scroll containers (the feed column) count.
    const onScroll = () => {
      if (!isAsking()) setOpen(false);
    };
    // The pointer may be anywhere when the window has gone, and no leave is
    // sent for that: the first move after it decides whether the card stays.
    let asked = false;
    const onMove = (e: MouseEvent) => {
      if (isAsking()) {
        asked = true;
        return;
      }
      if (!asked) return;
      asked = false;
      const on = (el: EventTarget | null) => el instanceof Node && el.contains(e.target as Node);
      if (!on(cardRef.current) && !on(triggerRef.current)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("mousemove", onMove);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => clearTimers, []);

  // Explicit, immediate close — for a caller-initiated action (e.g.
  // RankChip opening RankInfoModal) that wants the card gone right away,
  // as opposed to the timer-based handleLeave/onScroll paths above which
  // exist to tolerate incidental pointer/scroll noise while hovering.
  const close = () => {
    clearTimers();
    setOpen(false);
  };

  return {
    open,
    coords,
    triggerRef,
    close,
    triggerHandlers: { onMouseEnter: handleEnter, onMouseLeave: handleLeave },
    popoverHandlers: { onMouseEnter: handleCardEnter, onMouseLeave: handleLeave },
  };
}
