"use client";

/**
 * What a route error boundary renders when a page fails for a reason the
 * app can't name: a plain message, a reload with its warning, and a way
 * out that costs nothing.
 *
 * Used by `app/(main)/(app)/error.tsx` and `app/(main)/(detail)/error.tsx`,
 * which sit inside the app shell so nav and search stay, and by
 * `app/error.tsx`, which catches everything else below the root layout
 * (marketing, auth, legal, and the group layouts themselves) and so
 * brings its own `<main>`.
 *
 * Before these boundaries a server error anywhere but `/u/[handle]` fell
 * through to `global-error.tsx`, which rendered Next's bare error page:
 * a blank document with no navigation and no retry. That is what visitors
 * saw during the /communities outage (#470).
 *
 * Like the profile boundary it never shows the error's message or digest:
 * for a server-render failure Next passes the client a generic Error, and
 * the detail goes to Sentry (`useBoundaryReload`).
 */

import type { Route } from "next";
import Link from "next/link";

import { ReloadControl } from "@/components/errors/ReloadControl";
import { useBoundaryReload } from "@/components/errors/use-boundary-reload";
import { LoadFailure } from "@/components/ui/LoadFailure";

export function RouteError({
  error,
  reset,
  standalone = false,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** True outside the app shell: renders the page's own `<main>`. */
  standalone?: boolean;
}) {
  const { reload, isReloading } = useBoundaryReload(error, reset);

  const body = (
    <section className="mx-auto max-w-xl px-4 py-10 text-center" aria-busy={isReloading || undefined}>
      <LoadFailure message="This page is temporarily unavailable. Try again shortly." />
      <ReloadControl onReload={reload} isBusy={isReloading} testIdPrefix="route" />
      <nav className="mt-2 flex flex-wrap items-center justify-center gap-3" aria-label="Where to go instead">
        <Link href={"/" as Route} className="bcc-btn bcc-btn-sm bcc-btn-primary">
          Back to the Floor
        </Link>
      </nav>
    </section>
  );

  return standalone ? <main className="min-h-[60vh] py-10">{body}</main> : body;
}
