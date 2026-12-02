/**
 * The recovery behind every route error boundary (`error.tsx`): report the
 * error, and offer one reload attempt per failure.
 *
 * Moved here unchanged from `u/[handle]/error.tsx` when the app gained
 * boundaries for every route, so all of them recover the same way.
 *
 * ## Why the reload is `router.refresh()` AND `reset()`, not `reset()` alone
 *
 * `reset()` re-renders the boundary's subtree from what the client
 * already has. A failure during the SERVER render leaves no new server
 * payload for that re-render to use, and nothing re-requests. Measured
 * against a recording API stub, with `reset()` alone: pressing Retry
 * produced 0 new upstream reads and the error state stayed on screen.
 *
 * `router.refresh()` is what re-runs the server render. Both are needed
 * and both go in one transition: refresh fetches, reset clears the error
 * so the fresh tree can mount.
 *
 * ⚠ `router.refresh()` is NOT guaranteed to be soft. With the RSC
 * transport aborted it produced one hard document load (React state
 * gone; `localStorage` and `sessionStorage` kept). The realistic trigger
 * is build-id skew after a redeploy, which happens on every merge to main.
 * That is why the control is labelled a reload and warns before it is
 * pressed (`ReloadControl`).
 *
 * ## Why re-entry is latched rather than the button disabled
 *
 * `isPending` only reads true once the transition has been committed, so
 * presses inside that window are still accepted: three rapid presses
 * produced FOUR upstream reads where one press produces two. A ref, read
 * and written inside the one event, has no window. Disabling the button
 * instead would blur it and drop focus to `<body>`.
 *
 * Reporting goes to Sentry only; the page never shows the error's message
 * or digest.
 */

import * as Sentry from "@sentry/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";

export function useBoundaryReload(error: Error & { digest?: string }, reset: () => void) {
  const router = useRouter();
  const [isReloading, startReload] = useTransition();

  // One attempt per failure. Cleared when a NEW error arrives, which is
  // what makes a second attempt possible after a reload that also failed;
  // the clear is load-bearing, not hygiene.
  const attempted = useRef(false);
  useEffect(() => {
    attempted.current = false;
  }, [error]);

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const reload = useCallback(() => {
    if (attempted.current) return;
    attempted.current = true;
    startReload(() => {
      router.refresh();
      reset();
    });
  }, [startReload, router, reset]);

  return { reload, isReloading };
}
