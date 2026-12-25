/**
 * Is the "You already qualify" window open?
 *
 * That window opens by itself a few seconds after a page load, when nothing
 * else is open (EligibleCommunitiesModal). An explainer also starts by
 * itself, so without this it could start on top of the window. The window
 * reports here; the explainers listen. The two sit in different provider
 * trees, hence a module store and not a context.
 */

import { useEffect, useSyncExternalStore } from "react";

let current = false;
const listeners = new Set<() => void>();

function set(next: boolean): void {
  if (next === current) return;
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useArrivalWindowOpen(): boolean {
  return useSyncExternalStore(subscribe, () => current, () => false);
}

/** For the window: report while mounted. */
export function useReportArrivalWindow(open: boolean): void {
  useEffect(() => {
    set(open);
    return () => set(false);
  }, [open]);
}
