"use client";

/**
 * BottomSlot — the one fixed bottom-centre slot (F-514).
 *
 * Five surfaces float in the same place, above the mobile bottom nav and
 * bottom centre on desktop:
 *  - PostedNotice's floating variant ("Posted — View post", #368);
 *  - AnalyticsConsentBanner;
 *  - AuthRedirectNotice;
 *  - UndoToast (moderation);
 *  - ThreadView's "New messages ↓" pill.
 * Each used to position itself with the same fixed classes, so whichever
 * painted last covered the others. Worse, PostedNotice renders inside the
 * desktop LeftSidebar's `.bcc-sidebar-pin-top`, a z-index 2 stacking
 * context, so its z-40 only ranked it inside the pin: against the page it
 * painted below the comment drawer's sticky composer (z-10), the card
 * menus (z-20) and FeedTabs (z-30).
 *
 * Now each renders its panel through <BottomSlot>, which portals it into
 * ONE host appended to document.body: a fixed column that stacks the
 * panels (oldest on top, newest nearest the edge) instead of overlapping
 * them, outside every stacking context in the page. The host itself takes
 * no clicks (`pointer-events-none`); each panel keeps `pointer-events-auto`
 * and its own width.
 *
 * The host is created by the first slot that mounts and removed when the
 * last one unmounts. It needs no provider, so a surface works the same in
 * any layout and in tests (jsdom has a document.body too). A slot renders
 * nothing until mounted, on the server and the first client render alike,
 * so hydration never sees a portal.
 *
 * While the host holds anything, it publishes its height as
 * `--bcc-bottom-slot-h` on <html>, and the scroll areas end with a spacer
 * that tall (globals.css), so the last card on a short list can always
 * scroll clear of it: an unanswered analytics banner used to cover the
 * last card's Flip and Join/Watch buttons, with nothing left to scroll.
 * The variable is removed with the host, so nothing is reserved while the
 * slot is empty.
 *
 * A portal moves its content to the END of the document for Tab order.
 * That's fine for four of the five: each was already mounted near the end
 * of the page. PostedNotice is the exception, and it bridges focus itself
 * (see PostedNotice).
 */

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const BOTTOM_SLOT_HOST_ID = "bcc-bottom-slot";

/** The space the scroll areas keep clear of the slot (read in globals.css). */
export const BOTTOM_SLOT_HEIGHT_VAR = "--bcc-bottom-slot-h";
/** The slot's largest distance from the viewport edge (desktop: 24px), so the spacer clears it. */
const SLOT_EDGE_GAP_PX = 24;

/** The observer that keeps the variable current, one per host. */
const heightObservers = new WeakMap<HTMLElement, ResizeObserver>();

function publishHostHeight(host: HTMLElement): void {
  document.documentElement.style.setProperty(
    BOTTOM_SLOT_HEIGHT_VAR,
    `${Math.ceil(host.getBoundingClientRect().height) + SLOT_EDGE_GAP_PX}px`,
  );
}

/** Above the mobile bottom nav; bottom centre on desktop. */
export const BOTTOM_SLOT_HOST_CLASS =
  "bcc-bottom-slot pointer-events-none fixed inset-x-4 z-40 flex flex-col items-center gap-2";

function acquireHost(): HTMLElement {
  let host = document.getElementById(BOTTOM_SLOT_HOST_ID);
  if (host === null) {
    host = document.createElement("div");
    host.id = BOTTOM_SLOT_HOST_ID;
    host.className = BOTTOM_SLOT_HOST_CLASS;
    document.body.appendChild(host);
    publishHostHeight(host);
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => publishHostHeight(host as HTMLElement));
      observer.observe(host);
      heightObservers.set(host, observer);
    }
  }
  // The count lives on the element, not in module state, so a second
  // React root (or a hot reload) can't desync it.
  host.dataset["slots"] = String(Number(host.dataset["slots"] ?? "0") + 1);
  return host;
}

function releaseHost(host: HTMLElement): void {
  const left = Number(host.dataset["slots"] ?? "1") - 1;
  host.dataset["slots"] = String(left);
  if (left <= 0) {
    heightObservers.get(host)?.disconnect();
    heightObservers.delete(host);
    document.documentElement.style.removeProperty(BOTTOM_SLOT_HEIGHT_VAR);
    host.remove();
  }
}

export function BottomSlot({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const acquired = acquireHost();
    setHost(acquired);
    return () => releaseHost(acquired);
  }, []);

  return host === null ? null : createPortal(children, host);
}
