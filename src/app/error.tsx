"use client";

/**
 * Root error boundary: any server or render throw below the root layout
 * that no nearer `error.tsx` caught (the profile segment has its own).
 * It renders inside the root layout, so the fonts, theme and providers are
 * still there; the page itself is `AppErrorPage`.
 *
 * A throw in the root layout itself is past this boundary and lands in
 * `global-error.tsx`. `notFound()` never comes here: Next routes it to
 * `not-found.tsx`.
 */

import { AppErrorPage } from "@/components/errors/AppErrorPage";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppErrorPage error={error} reset={reset} />;
}
