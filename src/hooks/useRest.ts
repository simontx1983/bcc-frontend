"use client";

/**
 * How long a button still has to rest, in whole seconds (0: ready).
 *
 * Counted from a moment in time, not from ticks: a browser slows the timers
 * of a tab in the background, and a rest can last an hour.
 */

import { useCallback, useEffect, useState } from "react";

export interface Rest {
  secondsLeft: number;
  /** Rest for this many seconds from now. Null or 0 changes nothing. */
  start: (seconds: number | null) => void;
  /** Ready again at once. */
  end: () => void;
}

const READY = { until: 0, now: 0 } as const;

export function useRest(): Rest {
  const [clock, setClock] = useState<{ until: number; now: number }>(READY);
  const secondsLeft = Math.max(0, Math.ceil((clock.until - clock.now) / 1000));

  useEffect(() => {
    if (clock.until <= clock.now) return;
    const timer = setTimeout(() => {
      setClock((c) => ({ ...c, now: Date.now() }));
    }, 1000);
    return () => clearTimeout(timer);
  }, [clock]);

  const start = useCallback((seconds: number | null) => {
    if (seconds === null || seconds <= 0) return;
    const now = Date.now();
    setClock({ until: now + seconds * 1000, now });
  }, []);
  const end = useCallback(() => setClock(READY), []);

  return { secondsLeft, start, end };
}
