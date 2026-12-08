"use client";

/**
 * Error boundary for every route inside the app shell. The shell's layout
 * wraps this boundary, so the header, search and sidebars stay mounted and
 * the viewer keeps every way out. Without it, a throw here reached the
 * root `app/error.tsx`, which replaces the whole page, chrome included.
 * More specific boundaries (`u/[handle]/error.tsx`) still win for their
 * routes.
 */

import { AppErrorPage } from "@/components/errors/AppErrorPage";

export default function AppShellError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppErrorPage error={error} reset={reset} inShell />;
}
