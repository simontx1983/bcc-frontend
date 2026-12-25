/**
 * Is the "You already qualify" window coming, open, or neither?
 *
 * That window opens by itself after a page load, when the server has said
 * what the member qualifies for. An explainer also starts by itself, so
 * without this the two could lie on top of each other. The window
 * (EligibleCommunitiesModal) reports here; the explainers listen. The two
 * sit in different provider trees, hence a module store and not a context.
 *
 * "clear" is the start value: nothing has reported, so no window is coming.
 * The window's code loads a moment after the page (app/providers.tsx), and
 * the place it is loaded for already reports "asking".
 */

import { useEffect, useSyncExternalStore } from "react";

export type ArrivalWindow = "clear" | "asking" | "open";

let current: ArrivalWindow = "clear";
const listeners = new Set<() => void>();

function set(next: ArrivalWindow): void {
  if (next === current) return;
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useArrivalWindow(): ArrivalWindow {
  return useSyncExternalStore(subscribe, () => current, () => "clear");
}

/** For the window, and for the place it is loaded for: report while mounted. */
export function useReportArrivalWindow(state: ArrivalWindow): void {
  useEffect(() => {
    set(state);
    return () => set("clear");
  }, [state]);
}

/** Draws nothing. Says that the window may still come. */
export function ArrivalWindowPending(): null {
  useReportArrivalWindow("asking");
  return null;
}
