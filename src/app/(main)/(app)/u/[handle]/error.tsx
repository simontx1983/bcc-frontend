"use client";

/**
 * Profile-segment error boundary.
 *
 * It sits inside the app shell, so nav, search and sidebars stay mounted
 * and the viewer keeps every exit the app normally gives them. It keeps
 * profile-specific copy and exits; every other route in the shell uses
 * `RouteError` through `(app)/error.tsx` and `(detail)/error.tsx`.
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
 * The recovery (refresh AND reset in one transition, one attempt per
 * failure, Sentry reporting) is `useBoundaryReload`; its docblock records
 * the measurements behind it.
 */

import { ProfileUnavailable } from "@/components/errors/ProfileUnavailable";
import { useBoundaryReload } from "@/components/errors/use-boundary-reload";

export default function ProfileError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { reload, isReloading } = useBoundaryReload(error, reset);
  return <ProfileUnavailable reason="temporary" onRetry={reload} isBusy={isReloading} />;
}
