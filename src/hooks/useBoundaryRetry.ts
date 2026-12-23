"use client";

/**
 * useBoundaryRetry — the recovery for a Next.js error boundary
 * (`error.tsx` / `global-error.tsx`). Shared by the profile segment's
 * boundary and the root boundaries, so every error page re-attempts the
 * same way.
 *
 * ## Why it is `router.refresh()` AND `reset()`, not `reset()` alone
 *
 * `reset()` re-renders the boundary's subtree from what the client
 * already has. A failure during the SERVER render leaves no new server
 * payload for that re-render to use, so nothing re-requests. Measured
 * against a recording API stub, with `reset()` alone: pressing Retry
 * produced 0 new upstream reads and the error state stayed on screen.
 *
 * `router.refresh()` is what re-runs the server render. Both are needed
 * and both go in one transition: refresh fetches, reset clears the error
 * so the fresh tree can mount. A recovery that cannot re-attempt is the
 * same lie as a Retry on a 403 — see `LoadFailure`'s docblock.
 *
 * ## ⚠ This is NOT guaranteed to be a soft refresh
 *
 * `router.refresh()` is soft when the RSC transport is healthy. It is not
 * when it is not. Measured against a recording API stub with the RSC
 * transport aborted, pressing the control produced ONE HARD DOCUMENT
 * LOAD: a `window`-scoped sentinel, which has the same lifetime as React
 * state, was destroyed. `localStorage` (including `bcc.blog.draft.*`) and
 * `sessionStorage` survived, and no storage sweep ran.
 *
 * The realistic production trigger is build-id skew from a redeploy
 * mid-session, which on this repo happens on every merge to main.
 *
 * Nothing may claim the refresh preserves drafts or in-memory work. The
 * control is therefore labelled a RELOAD and carries a warning the viewer
 * reads BEFORE pressing it (`ReloadControl`).
 *
 * ## Why re-entry is latched rather than the button disabled
 *
 * `useTransition`'s `isPending` marks the refresh in flight, but it does
 * not prevent a second press on its own: measured against a recording API
 * stub, three rapid presses of Retry produced FOUR upstream reads where
 * one press produces two. `isPending` only reads true once the transition
 * has been committed, so presses inside that window are still accepted —
 * the same propagation window `PagerNav` latches around. A ref, read and
 * written inside the one event, has no window.
 *
 * Disabling the button would fix that and introduce a worse bug — the
 * browser blurs a disabled element, so disabling the control the viewer
 * just pressed drops focus to `<body>`. So the button stays focusable and
 * `retry` is inert while a refresh is already running.
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";

export function useBoundaryRetry(
  error: unknown,
  reset: () => void,
): { retry: () => void; isRetrying: boolean } {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();

  // One attempt per failure. Cleared when a NEW error arrives, which is
  // what makes a second attempt possible after a retry that also failed —
  // the clear is load-bearing, not hygiene.
  const attempted = useRef(false);
  useEffect(() => {
    attempted.current = false;
  }, [error]);

  const retry = useCallback(() => {
    if (attempted.current) return;
    attempted.current = true;
    startRetry(() => {
      router.refresh();
      reset();
    });
  }, [startRetry, router, reset]);

  return { retry, isRetrying };
}
