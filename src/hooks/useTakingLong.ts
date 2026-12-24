import { useEffect, useState } from "react";

/** How long a save may take before the screen says so and offers a way on. */
export const TAKING_LONG_MS = 10_000;

/**
 * True once `waiting` has been true for TAKING_LONG_MS without a break, and
 * false again as soon as the wait is over.
 */
export function useTakingLong(waiting: boolean): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setLong(true), TAKING_LONG_MS);
    return () => {
      window.clearTimeout(timer);
      setLong(false);
    };
  }, [waiting]);
  return waiting && long;
}
