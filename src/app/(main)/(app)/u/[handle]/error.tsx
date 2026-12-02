"use client";

/**
 * Profile-segment error boundary.
 *
 * Scoped to `/u/[handle]` rather than added higher up: a segment boundary
 * replaces only its own subtree, so the `(main)` chrome — nav, search,
 * sidebars — stays mounted and the viewer keeps every exit the app
 * normally gives them. The root boundaries (`app/error.tsx`, and
 * `app/global-error.tsx` when the root layout itself fails) replace the
 * whole page.
 *
 * ## Why this boundary does not classify the error itself
 *
 * It cannot. For an error thrown during a server render, Next hands the
 * client boundary a generic Error with the message replaced and only
 * `digest` preserved — by design, so server internals do not reach the
 * browser. `err.status` is gone by the time this component runs.
 *
 * So classification happens where the status still exists: in
 * `page.tsx`, which owns the `BccApiError`. It maps 404 to `notFound()`,
 * renders the denied state directly for a 403, and rethrows the rest.
 * Everything that reaches HERE is therefore indeterminate by
 * construction, which is exactly the state where offering a retry is
 * honest.
 *
 * `notFound()` is unaffected: Next routes it to the nearest
 * `not-found.tsx` boundary, never to `error.tsx`.
 *
 * ## The recovery
 *
 * `useBoundaryRetry` (`src/hooks/useBoundaryRetry.ts`) holds it, with the
 * measurements behind it: `router.refresh()` AND `reset()` in one
 * transition, NOT guaranteed to be a soft refresh (so the control is
 * labelled a reload, with a warning), and latched against re-entry rather
 * than disabled.
 */

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import { ProfileUnavailable } from "@/components/errors/ProfileUnavailable";
import { useBoundaryRetry } from "@/hooks/useBoundaryRetry";

export default function ProfileError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { retry, isRetrying } = useBoundaryRetry(error, reset);

  useEffect(() => {
    // The detail goes to Sentry, never to the page.
    Sentry.captureException(error);
  }, [error]);

  return (
    // `contents`: no box of its own. The marker keeps the opening logo
    // animation off an error page (UI audit B-02; see preloader-gate.ts).
    <div className="contents" data-bcc-no-preloader="">
      <ProfileUnavailable reason="temporary" onRetry={retry} isBusy={isRetrying} />
    </div>
  );
}
