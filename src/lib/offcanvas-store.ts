"use client";

/**
 * Tiny external store for the mobile offcanvas's open/close state.
 *
 * Normally owned entirely by MobileShell (hamburger opens it, scrim/links
 * close it). It's lifted out to a module-scoped store — rather than local
 * useState — so the tour engine can also drive it: the "Your watchlist
 * lives here" step (tour/registry.ts, nav.watching) needs the offcanvas
 * open to target the Watching link, which only exists in the DOM in an
 * on-screen position while the panel is open on mobile.
 */

/** The mobile menu panel's id, for its trigger's `aria-controls`. */
export const MAIN_OFFCANVAS_ID = "bcc-main-offcanvas";

type Listener = () => void;

let open = false;
/**
 * Whether the open menu behaves as a modal (focus moved in, Tab kept
 * inside, Escape and outside click close it). True when the viewer opened
 * it. False when the tour opened it to point at something inside: the
 * tour's own card is the modal then, and a second focus trap would fight
 * it. Resets to true whenever the menu closes.
 */
let modal = true;
const listeners = new Set<Listener>();

export function getOffcanvasOpen(): boolean {
  return open;
}

export function getOffcanvasModal(): boolean {
  return modal;
}

export function setOffcanvasOpen(next: boolean, opts: { modal?: boolean } = {}): void {
  const nextModal = next ? opts.modal !== false : true;
  if (open === next && modal === nextModal) return;
  open = next;
  modal = nextModal;
  listeners.forEach((listener) => listener());
}

export function subscribeOffcanvasOpen(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
