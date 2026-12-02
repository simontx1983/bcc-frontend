"use client";

/**
 * Error boundary for the detail routes (post permalinks). The detail
 * layout wraps this boundary, so its shell stays mounted. Without it, a
 * throw here reached the root `app/error.tsx`, which replaces the whole
 * page, chrome included.
 */

import { AppErrorPage } from "@/components/errors/AppErrorPage";

export default function DetailShellError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppErrorPage error={error} reset={reset} inShell />;
}
