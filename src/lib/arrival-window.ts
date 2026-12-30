/**
 * What opens by itself and is on screen right now: the "You already qualify"
 * window, or a celebration. The explainers listen, so that they never cover
 * one of them.
 *
 * That window opens by itself a few seconds after a page load, when nothing
 * else is open (EligibleCommunitiesModal). An explainer also starts by
 * itself, so without this it could start on top of the window. A celebration
 * is there for 1.5 seconds and is shown once, so an explainer on top of it
 * would take it away for good. They sit in different provider trees, hence a
 * module store and not a context.
 */

import { useLayoutEffect, useSyncExternalStore } from "react";

function onScreen() {
  let current = false;
  const listeners = new Set<() => void>();
  const set = (next: boolean): void => {
    if (next === current) return;
    current = next;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    useIsOn: (): boolean => useSyncExternalStore(subscribe, () => current, () => false),
    /** Before the browser paints, so that the two are never seen together. */
    useReport: (on: boolean): void => {
      useLayoutEffect(() => {
        set(on);
        return () => set(false);
      }, [on]);
    },
  };
}

/** For the window: report while mounted. */
export const { useIsOn: useArrivalWindowOpen, useReport: useReportArrivalWindow } = onScreen();

/** For the celebration: report while mounted. */
export const { useIsOn: useCelebrationOnScreen, useReport: useReportCelebration } = onScreen();
