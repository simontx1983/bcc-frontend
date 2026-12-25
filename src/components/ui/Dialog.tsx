"use client";

// ─────────────────────────────────────────────────────────────────────
// Dialog — the shared modal shell for the app.
//
// Replaces the per-feature `ModalShell` copies that lived inline in
// OpenDisputeModal / Composer / NftPickerModal / ClaimFlow /
// EligibleCommunitiesModal (each carried a "kept local until the design
// system grows a real <Dialog>" note). The markup is the same idiom those
// copies shared — ink backdrop, frosted blur, bottom-sheet on phones,
// centered card on md+, corner "ESC" button — so call-sites look identical.
//
// What this centralizes that the copies were missing or had drifted on:
//   • ESC closes (only Composer's copy had this)
//   • focus trap — Tab/Shift+Tab cycle within the panel
//   • focus return — restore focus to the trigger on close
//   • focus kept — a control that is disabled while something is sent gets
//     the focus back afterwards, and a held key doesn't press it again
//   • body scroll lock while open
//
// Presentational only: no data, no fetch, no business logic.
// ─────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

type DialogProps = {
  /** Accessible name for the dialog (also fed to aria-label). */
  title: string;
  /** Called on ESC, backdrop click, or the corner ESC button. */
  onClose: () => void;
  /**
   * Natively disable the corner close button — for callers with an
   * in-flight mutation that must not be abandoned by a stray click
   * (SlotHoldersPicker while a release/retry is pending). Off by default.
   *
   * Only the button is affected: ESC and backdrop click still call
   * `onClose`, because whether those are safe is the caller's judgement,
   * not Dialog's. Callers that need them held guard `onClose` itself.
   *
   * `disabled` is the native attribute, so the browser both blocks the
   * click and reports the state to assistive tech, and FOCUSABLE's
   * `button:not([disabled])` drops it from the focus trap for free.
   */
  closeDisabled?: boolean;
  children: React.ReactNode;
  /**
   * Layout overrides for the inner panel so each surface keeps its own
   * width / height / scroll behavior (e.g. "max-w-3xl max-h-[92vh]
   * overflow-y-auto" or "flex flex-col gap-3"). Defaults to "max-w-2xl".
   */
  panelClassName?: string;
  /**
   * Fade the backdrop in on open. Off by default (modals opened on an
   * explicit click appear instantly); auto-surfacing modals opt in.
   * Always skipped under prefers-reduced-motion.
   */
  animateIn?: boolean;
  /**
   * Skip the bcc-panel chrome (padding/shadow/rounding) and the corner
   * ESC button on the inner panel — for callers whose children already
   * supply their own panel surface and dismiss control (e.g. the
   * Composer's own card + "discard draft" X). Backdrop, focus trap,
   * ESC-to-close, and scroll lock are unchanged.
   */
  bare?: boolean;
  /**
   * Center the panel on every breakpoint instead of the default
   * bottom-sheet-on-phones / centered-on-md+ split. Off by default —
   * the bottom sheet is the established mobile idiom for picker/action
   * modals (OpenDisputeModal, NftPickerModal, etc). Opt in for modals
   * that read as a single floating card rather than a sheet (the New
   * Post composer).
   */
  center?: boolean;
  /**
   * Opt into a true edge-to-edge bottom sheet on mobile: zero backdrop
   * inset (the panel touches the viewport edges) plus a slide-up-on-open
   * transition. Off by default — the existing bottom-sheet-on-phones
   * split already gives every other call-site (OpenDisputeModal,
   * NftPickerModal, etc.) a small margin around the sheet, which reads
   * fine for action pickers. The post quick view opts in because a
   * detail-view sheet should feel native (flush, slides up) not floating.
   * Always skipped under prefers-reduced-motion.
   */
  mobileSheet?: boolean;
  /**
   * Override the backdrop's tint/blur utilities (default
   * "bg-ink/70 backdrop-blur-sm"). The Lightbox opts into a darker,
   * heavier blur ("bg-ink/90 backdrop-blur-md") so a full-bleed image
   * reads as theater mode rather than a floating card. Layout utilities
   * (fixed/inset/z/flex) are unaffected.
   */
  backdropClassName?: string;
  /**
   * Frost the inner panel with the app's glass surface (`--bcc-glass-*`)
   * instead of the opaque `bcc-panel` background — for modals that should
   * read as floating over the page rather than a solid card (e.g.
   * RankInfoModal). No effect when `bare` (the caller owns its own
   * surface). The backdrop is unaffected — only the panel frosts.
   */
  glass?: boolean;
};

/**
 * Open dialogs, oldest first. Every Dialog listens for keys on `window`,
 * so a dialog opened inside another (a confirm inside the Lightbox) would
 * otherwise let one Escape close BOTH, unmounting the inner one mid-
 * request. Only the topmost dialog handles Escape and the Tab trap.
 *
 * "Topmost" is the highest sequence number, taken at a dialog's FIRST
 * render: render runs parent-first and in open order, whereas effects
 * run child-first, so effect order would rank a parent above a child
 * mounted in the same commit.
 */
let dialogSeq = 0;
const openDialogs = new Set<number>();
const isTopmost = (seq: number): boolean => {
  let top = -1;
  for (const s of openDialogs) if (s > top) top = s;
  return top === seq;
};

/**
 * Key presses a dialog has answered. The topmost one may be off the page
 * before the listener of the one below runs for the same press, and that one
 * would then count as topmost.
 */
const answeredPresses = new WeakSet<KeyboardEvent>();

/** What Tab can reach. Shared with PostedNotice's focus bridge (F-514). */
export const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** `a` starts before `b` on the page. */
const isBefore = (a: Node, b: Node): boolean =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

/** How long what replaced a pressed button has to take the focus itself. */
const GONE_WAIT_MS = 100;

export function Dialog({
  title,
  onClose,
  closeDisabled = false,
  children,
  panelClassName = "max-w-2xl",
  animateIn = false,
  bare = false,
  center = false,
  mobileSheet = false,
  backdropClassName = "bg-ink/70 backdrop-blur-sm",
  glass = false,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Did the current press start or end on the panel? See the backdrop below.
  const pressTouchedPanel = useRef(false);
  const seqRef = useRef(0);
  if (seqRef.current === 0) seqRef.current = ++dialogSeq;
  const reducedMotion = usePrefersReducedMotion();
  const fade = animateIn && !reducedMotion;
  const slide = mobileSheet && !reducedMotion;
  const animate = fade || slide;
  const [shown, setShown] = useState(!animate);

  // Trigger the fade-in / slide-up next frame so the transition runs.
  useEffect(() => {
    if (!animate) return;
    const id = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(id);
  }, [animate]);

  // Register on the open-dialog stack for this dialog's lifetime.
  useEffect(() => {
    const seq = seqRef.current;
    openDialogs.add(seq);
    return () => {
      openDialogs.delete(seq);
    };
  }, []);

  // The control that lost the focus because it was disabled (see below).
  const lostRef = useRef<Element | null>(null);
  // The control that has or had the focus, then those before it, the nearest
  // first: what is left of them says where it was once it is gone.
  const trailRef = useRef<Element[]>([]);

  // ESC to close + Tab focus trap, scoped to this dialog's lifetime, and
  // only while this dialog is the topmost one.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (answeredPresses.has(e) || !isTopmost(seqRef.current)) return;
      if (e.key === "Escape") {
        answeredPresses.add(e);
        onClose();
        return;
      }
      if (e.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      // The control that had the focus is still disabled. From here the
      // browser would go to the page behind the window.
      if (lostRef.current !== null && !panel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      // Or it went away with the focus on it. A browser goes on from where it
      // was, and so does this, but never to the page behind the window.
      if (active === document.body) {
        e.preventDefault();
        const near = trailRef.current.find((el) => panel.contains(el));
        const next =
          near === undefined
            ? undefined
            : e.shiftKey
              ? focusable.filter((el) => el === near || isBefore(el, near)).pop()
              : focusable.find((el) => isBefore(near, el));
        (next ?? (e.shiftKey ? last : first)).focus();
        return;
      }
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // The element to hand focus back to on close: whatever had focus when
  // the dialog first rendered (the trigger). Read during render, not in
  // the effect below: children's mount effects run before this one, so a
  // child that focuses itself (the New Post dialog's composer focuses its
  // textarea) would otherwise be recorded instead, and on close focus
  // went to that unmounted element and fell to <body> (F-494).
  const [returnFocusTo] = useState(() => document.activeElement as HTMLElement | null);

  // Move the focus into the window on open; restore it to the trigger on
  // close. Leave it alone when it is already inside: a field that focuses
  // itself has run before this, and in a window that opens without a press
  // (or loads its code first) this runs a moment after the window is on the
  // page, when the member may already be on one of its buttons.
  useEffect(() => {
    const panel = panelRef.current;
    if (panel !== null && !panel.contains(document.activeElement)) {
      (panel.querySelector<HTMLElement>(FOCUSABLE) ?? panel).focus();
    }
    return () => {
      returnFocusTo?.focus?.();
    };
  }, [returnFocusTo]);

  // A browser takes the focus off a control that gets disabled, for example
  // "Send" while it sends, and doesn't give it back: the next Tab went to the
  // page behind the window. So the control gets it back when it is enabled
  // again, or the window does when the control is gone. Only if the focus was
  // on it, and not once the member has moved to another control.
  //
  // When the control is gone, what replaced it may want the focus itself, in
  // an effect that runs a little later. So the window waits a moment for that.
  useEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const giveTo = (target: HTMLElement) => {
      lostRef.current = null;
      const active = document.activeElement;
      if (active !== target && active?.contains(target)) target.focus({ preventScroll: true });
    };
    const observer = new MutationObserver(() => {
      const active = document.activeElement;
      // Here the browser hasn't taken the focus away yet. Where it has
      // (Chrome 145, for one), `taken` saw it go.
      if (active !== null && panel.contains(active) && active.matches(":disabled")) lostRef.current = active;
      const lost = lostRef.current;
      if (lost === null) return;
      clearTimeout(waiting);
      if (!panel.contains(lost)) {
        waiting = setTimeout(() => {
          if (lostRef.current === lost) giveTo(panel);
        }, GONE_WAIT_MS);
      } else if (!lost.matches(":disabled")) {
        giveTo(lost as HTMLElement);
      }
    });
    const taken = (e: FocusEvent) => {
      const from = e.target as Element;
      if (panel.contains(from) && from.matches(":disabled")) lostRef.current = from;
    };
    const remember = (el: Element | null) => {
      if (el === null || !panel.contains(el)) return;
      const before = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((other) => isBefore(other, el));
      trailRef.current = [el, ...before.reverse()];
    };
    remember(document.activeElement);
    const movedOn = (e: FocusEvent) => {
      remember(e.target as Element);
      if (lostRef.current !== null && !(e.target as Node).contains(lostRef.current)) lostRef.current = null;
    };
    observer.observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });
    document.addEventListener("focusout", taken);
    document.addEventListener("focusin", movedOn);
    return () => {
      observer.disconnect();
      clearTimeout(waiting);
      document.removeEventListener("focusout", taken);
      document.removeEventListener("focusin", movedOn);
    };
  }, []);

  // Lock body scroll while the dialog is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Portaled to document.body — trigger sites like MobileNav's center
  // button set `backdrop-filter` on an ancestor, which (per spec) gives
  // `position: fixed` descendants a containing block other than the
  // viewport. Rendered inline, the backdrop would be confined to that
  // ancestor's box instead of covering the screen. The portal sidesteps
  // any ancestor's stacking/containing-block quirks entirely.
  //
  // A panel taller than the viewport (a long form on a 375px phone, or
  // any panel once the on-screen keyboard is up) must stay reachable.
  // The backdrop is the scroll container, and the panel is placed with
  // AUTO MARGINS rather than `items-center` / `items-end`: flex
  // alignment centers an overflowing panel by pushing its top above the
  // viewport, where no scroll reaches it, while an auto margin drops to
  // zero when there is no room, so the panel starts at the top and the
  // rest scrolls into view. A panel that fits sits exactly where it did.
  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-label={title}
      className={
        // z-[550] clears the fixed SiteHeader (z-300), MobileNav (z-200),
        // and AuthorHoverPanel (z-500) — a dialog opened from inside the
        // hovercard (e.g. RankInfoModal via RankChip) must render above it.
        "fixed inset-0 z-[550] flex justify-center overflow-y-auto overscroll-contain " + backdropClassName + " " +
        (mobileSheet ? "p-0 md:p-4 " : "p-4 ") +
        (fade ? "transition-opacity duration-200 " + (shown ? "opacity-100" : "opacity-0") : "")
      }
      // A click beside the panel closes. Selecting text and letting go
      // outside is not that: the browser still sends a click, to the element
      // that holds both ends of the press, which is this backdrop. Capture,
      // so a child that stops the event can't hide it.
      onMouseDownCapture={(e) => {
        pressTouchedPanel.current = e.target !== e.currentTarget;
        // Pressing beside the panel would take the focus off the field in it.
        // A window that asks first, and stays, then had nothing to go back to.
        if (!pressTouchedPanel.current) e.preventDefault();
      }}
      onMouseUpCapture={(e) => {
        if (e.target !== e.currentTarget) pressTouchedPanel.current = true;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pressTouchedPanel.current) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        // A held Enter presses a button again and again. With the focus back
        // on it after a refusal, each press would send once more. In a text
        // field of several lines it is a new line. A held Space presses once,
        // on letting go, but on a button that got the focus back meanwhile
        // that is a press nobody aimed at it.
        onKeyDown={(e) => {
          if (!e.repeat) return;
          const { key, target } = e;
          if (key === "Enter" ? !(target instanceof HTMLTextAreaElement) : key === " " && target instanceof HTMLButtonElement) e.preventDefault();
        }}
        className={
          (bare
            ? "relative w-full outline-none "
            : glass
              ? "relative w-full rounded-2xl p-6 outline-none md:p-8 "
              : "bcc-panel relative w-full p-6 outline-none md:p-8 ") +
          // Vertical placement (see the note above the portal): centered,
          // or a bottom sheet on phones that centers on md+.
          (center ? "my-auto " : "mt-auto md:mb-auto ") +
          (mobileSheet
            ? "md:translate-y-0 " +
              (slide ? "transition-transform duration-200 " + (shown ? "translate-y-0" : "translate-y-full") + " " : "")
            : "") +
          panelClassName
        }
        style={
          !bare && glass
            ? {
                // The lighter `--bcc-glass-bg` (.62 opacity) reads as too
                // transparent on a full modal panel full of text — use the
                // more-opaque "solid" glass tier + heavier blur instead, the
                // same combination the header/nav glass surfaces use.
                background: "var(--bcc-glass-bg-solid)",
                backdropFilter: "blur(var(--bcc-glass-blur-heavy))",
                WebkitBackdropFilter: "blur(var(--bcc-glass-blur-heavy))",
                border: "1px solid var(--bcc-glass-border)",
              }
            : undefined
        }
      >
        {!bare && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            disabled={closeDisabled}
            className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--bcc-text-secondary)] transition-colors hover:text-[var(--bcc-text)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-[var(--bcc-text-secondary)]"
            style={{
              background: "var(--bcc-glass-bg)",
              backdropFilter: "blur(var(--bcc-glass-blur))",
              WebkitBackdropFilter: "blur(var(--bcc-glass-blur))",
              border: "1px solid var(--bcc-glass-border)",
            }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}
