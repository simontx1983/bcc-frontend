"use client";

/**
 * AppErrorPage — the branded page for an error no nearer boundary caught.
 * Rendered by `app/error.tsx` (inside the root layout) and by
 * `app/global-error.tsx` (when the root layout itself failed), so both
 * look and recover the same way. UI audit B-05: without these, a server
 * or render throw showed a blank page or Next's bare default.
 *
 * - **One `<main>`**, holding one `.bcc-panel` card: no app chrome, since
 *   at this level the chrome is part of what failed.
 * - **Nothing from the error reaches the page.** For a server-render
 *   error Next replaces the message anyway (only `digest` survives); the
 *   copy here is fixed and local, plain, and blames no one. The error goes
 *   to the existing reporters only: Sentry, and the consent-gated
 *   analytics capture (`captureAnalyticsException`), as
 *   `global-error.tsx` always did.
 * - **The recovery** is `useBoundaryRetry` (refresh AND reset, latched)
 *   behind `ReloadControl` (labelled a reload, warned before it is
 *   pressed), the same pair the profile boundary uses. "Back to the
 *   Floor" beside it is the exit that costs nothing.
 * - **No motion.** Nothing here animates, and the opt-out marker keeps
 *   the opening logo animation off the page (UI audit B-02; see
 *   preloader-gate.ts).
 * - **Theme:** synced from the stored preference on mount, as every
 *   standalone surface does (see `NotFoundContent`). Best-effort: storage
 *   can throw, and an error page must not.
 *
 * **`inShell`:** the same card, for the boundaries inside the app shell
 * (`(main)/(app)/error.tsx`, `(main)/(detail)/error.tsx`). There the
 * shell's header, search and sidebars are still mounted and already hold
 * the page's one `<main>` and its theme, so the card renders in a plain
 * box: no second `<main>`, no full-screen height, no theme sync.
 */

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect, useId } from "react";

import { ReloadControl } from "@/components/errors/ReloadControl";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useBoundaryRetry } from "@/hooks/useBoundaryRetry";
import { captureAnalyticsException } from "@/lib/analytics/posthog";
import { applyTheme, getStoredAccent, getStoredTheme } from "@/lib/theme";

export const APP_ERROR_MESSAGE =
  "It may be a brief problem. Reload to try again, or go back to the Floor.";

export function AppErrorPage({
  error,
  reset,
  inShell = false,
  syncTheme = !inShell,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** Rendered inside a layout that holds the page's `<main>`: no `<main>` of its own. */
  inShell?: boolean;
  /**
   * Apply the stored theme on mount. Defaults to the full-page form only.
   * The post-page layout's phone branch holds the `<main>` but mounts
   * nothing that syncs the theme, so its boundary asks for both.
   */
  syncTheme?: boolean;
}) {
  const { retry, isRetrying } = useBoundaryRetry(error, reset);
  const headingId = useId();

  useEffect(() => {
    Sentry.captureException(error);
    captureAnalyticsException(error);
  }, [error]);

  useEffect(() => {
    if (!syncTheme) return; // the shell already applied the theme
    try {
      applyTheme(getStoredTheme(), getStoredAccent());
    } catch {
      // Storage unavailable: keep the server's default theme.
    }
  }, [syncTheme]);

  const card = (
    <section
      aria-labelledby={headingId}
      aria-busy={isRetrying || undefined}
      className="bcc-panel w-full max-w-md p-6 text-center sm:p-8"
    >
      <h1
        id={headingId}
        className="bcc-stencil text-bcc-text"
        style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1, letterSpacing: "0.02em" }}
      >
        This page didn&rsquo;t load
      </h1>
      <LoadFailure message={APP_ERROR_MESSAGE} />
      <ReloadControl onReload={retry} isBusy={isRetrying} testIdPrefix="app-error" />
      <nav aria-label="Where to go instead" className="mt-4 flex justify-center">
        <Link href="/" className={BUTTON_ROLE.primary}>
          Back to the Floor
        </Link>
      </nav>
    </section>
  );

  if (inShell) {
    return (
      <div data-bcc-no-preloader="" className="flex justify-center px-4 py-10">
        {card}
      </div>
    );
  }

  return (
    <main
      id="main"
      tabIndex={-1}
      data-bcc-no-preloader=""
      className="flex items-center justify-center px-4 py-16"
      style={{ minHeight: "100dvh", background: "var(--bcc-bg)" }}
    >
      {card}
    </main>
  );
}
