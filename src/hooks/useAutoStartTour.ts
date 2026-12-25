"use client";

/**
 * useAutoStartTour — fire a contextual tour once, on first visit to the
 * surface that owns it. Drop it into a page/component:
 *
 *   useAutoStartTour("home-feed");
 *
 * Guards, so it never nags:
 *   - skips if the viewer has already seen this tour (local ∪ server);
 *   - skips if another tour is on screen, or this one is already in
 *     progress (it then goes on at the step it was left at);
 *   - waits until the first targeted element is actually in the DOM
 *     (so it doesn't fire on an empty/loading surface), with a short
 *     grace window before giving up;
 *   - lets the "You already qualify" window go first: while the server is
 *     asked about it, the tour waits (for a few seconds at most). Once that
 *     window has opened, the tour is for the next visit to this surface;
 *   - fires at most once per mount.
 *
 * Marking-as-seen is owned by the engine (skip/finish), so a tour that
 * auto-starts and is completed or dismissed won't come back.
 */

import { useEffect, useRef, useState } from "react";

import { useTour } from "@/components/tour/useTour";
import { useViewerScope } from "@/hooks/useViewerScope";
import { useArrivalWindow } from "@/lib/arrival-window";
import { firstVisibleMatch } from "@/lib/tour/dom";
import { tourRegistry } from "@/lib/tour/registry";
import { isSessionDismissed } from "@/lib/tour/storage";

const READY_POLL_MS = 200;
const READY_GIVE_UP_MS = 4000;
/** The window's question goes out after 3 seconds; the rest is for its code and the answer. */
const ARRIVAL_WAIT_MS = 6000;

export function useAutoStartTour(tourId: string, enabled = true): void {
  const { start, hasSeen, seenReady, definition, activeTourId } = useTour();
  const scope = useViewerScope();
  const firedRef = useRef(false);

  const tourRunning = definition !== null || activeTourId === tourId;

  const arrival = useArrivalWindow();
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);
  useEffect(() => {
    if (arrival !== "asking") return undefined;
    const timer = window.setTimeout(() => setWaitedLongEnough(true), ARRIVAL_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [arrival]);

  useEffect(() => {
    if (!enabled || firedRef.current) return undefined;
    if (arrival === "open") {
      firedRef.current = true;
      return undefined;
    }
    if (tourRunning) return undefined;
    if (arrival === "asking" && !waitedLongEnough) return undefined;
    // Wait until we know whose dismissals to read. Starting a tour against
    // an unknown scope would read nobody's dismissal set and so replay a
    // tour this viewer already waved away.
    if (scope === null) return undefined;
    // F-322: and until the seen-set can be trusted. Straight after a
    // sign-in the local layer is empty (sign-out swept it), so deciding
    // before the server answers re-showed the tour on every sign-in.
    if (!seenReady) return undefined;
    const def = tourRegistry[tourId];
    if (def === undefined) return undefined;
    // Permanently seen (local ∪ server) OR dismissed for this session.
    if (hasSeen(tourId) || isSessionDismissed(scope, tourId)) return undefined;

    const first = def.steps[0];
    // Center-only first step needs nothing in the DOM — fire immediately.
    if (first?.target === undefined) {
      firedRef.current = true;
      start(tourId);
      return undefined;
    }

    const selector = first.target;
    const started = Date.now();
    let poll: number | undefined;

    const check = () => {
      if (firedRef.current) return;
      if (firstVisibleMatch(selector) !== null) {
        firedRef.current = true;
        start(tourId);
        return;
      }
      if (Date.now() - started > READY_GIVE_UP_MS) return;
      poll = window.setTimeout(check, READY_POLL_MS);
    };
    check();

    return () => {
      if (poll !== undefined) window.clearTimeout(poll);
    };
  }, [tourId, enabled, arrival, waitedLongEnough, tourRunning, hasSeen, seenReady, start, scope]);
}
