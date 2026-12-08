"use client";

import { useEffect, type RefObject } from "react";

const POPOVER_FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * The focusable controls inside a panel, skipping any under an `inert`
 * ancestor: a collapsed drawer inside an open panel is `inert`, and its
 * buttons must not become the trap's first or last stop.
 */
function focusables(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(POPOVER_FOCUSABLE)).filter(
    (el) => el.closest("[inert]") === null,
  );
}

/**
 * Shared behaviour for the four header pop-ups (theme, messages,
 * notifications, avatar menu) and the mobile menu (`MainOffcanvas`).
 * Moved here from SiteHeader for the mobile menu (UI audit B-04).
 *
 * It expects the panel to mount when it opens and unmount when it closes.
 * The mobile menu stays mounted so it can slide, so it calls this from a
 * child that renders only while the menu is open.
 *
 * F-325: they used to open without moving focus, let Tab walk out of them
 * (and, because they render after the avatar button, Tab from the bell
 * reached the avatar before the bell's own panel), and Esc closed them
 * leaving focus on <body>. Now, while open:
 *   - focus moves into the panel (its first control, else the panel);
 *   - Tab / Shift+Tab cycle inside it;
 *   - Esc closes it and returns focus to its trigger button;
 *   - a click outside closes it (focus stays where the click put it);
 *   - `menu: true` (the avatar menu) adds ArrowUp / ArrowDown / Home / End
 *     between its menu items.
 */
export function useModalDismiss(
  modalRef: RefObject<HTMLElement | null>,
  anchorRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  opts: { menu?: boolean } = {},
) {
  const menu = opts.menu === true;

  // Focus into the panel once, on open — and give it back on close.
  //
  // On close, a panel that held focus is gone, and the browser drops focus
  // to <body>: keyboard users lose their place. So when the panel unmounts
  // and focus is inside it or on <body>, focus returns to the trigger —
  // UNLESS the close came from activating a link, which is navigating (the
  // panel's onClose runs from the link's onClick, before the URL changes,
  // so a route check at this point could not tell).
  useEffect(() => {
    const panel = modalRef.current;
    if (panel === null) return;
    const anchor = anchorRef.current;
    const first = menu
      ? panel.querySelector<HTMLElement>('[role="menuitem"]')
      : focusables(panel)[0];
    (first ?? panel).focus();

    let navigating = false;
    const noteActivation = (e: Event) => {
      const target = e.target as Element | null;
      navigating = target?.closest?.("a[href]") != null;
    };
    panel.addEventListener("click", noteActivation, true);
    return () => {
      panel.removeEventListener("click", noteActivation, true);
      if (navigating) return;
      const active = document.activeElement;
      if (active === null || active === document.body || panel.contains(active)) {
        anchor?.focus();
      }
    };
  }, [modalRef, anchorRef, menu]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        modalRef.current && !modalRef.current.contains(e.target as Node) &&
        anchorRef.current && !anchorRef.current.contains(e.target as Node)
      ) onClose();
    }
    function handleKey(e: KeyboardEvent) {
      const panel = modalRef.current;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        anchorRef.current?.focus();
        return;
      }
      if (panel === null) return;
      if (e.key === "Tab") {
        const items = focusables(panel);
        if (items.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        const inside = active !== null && panel.contains(active);
        if (e.shiftKey && (!inside || active === first || active === panel)) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && (!inside || active === last)) {
          e.preventDefault();
          first?.focus();
        }
        return;
      }
      if (menu && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]'));
        if (items.length === 0) return;
        e.preventDefault();
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next =
          e.key === "Home" ? 0
          : e.key === "End" ? items.length - 1
          : e.key === "ArrowDown" ? (at + 1) % items.length
          : (at - 1 + items.length) % items.length;
        items[next]?.focus();
      }
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [modalRef, anchorRef, onClose, menu]);
}

/**
 * `useModalDismiss` for a panel that stays mounted (so it can animate) and
 * is `inert` while closed. Render this only while the panel is open: it
 * gives the hook the same mount-on-open, unmount-on-close life as the
 * header pop-ups. Focus moves into the panel on open, Tab stays inside,
 * Escape and an outside click close it, and focus returns to the trigger
 * unless a link is navigating.
 *
 * Used by the phone menu (MainOffcanvas, UI audit B-04) and the legal
 * pages' phone menu (LegalTabsMobile).
 */
export function ModalDismiss({
  panelRef,
  anchorRef,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}): null {
  useModalDismiss(panelRef, anchorRef, onClose);
  return null;
}
