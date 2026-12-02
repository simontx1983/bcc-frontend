"use client";

/**
 * Error boundary for the detail routes (post permalinks).
 *
 * The detail layout holds the page's one `<main>` on both of its branches:
 * AppShell's on desktop, its own on the bare phone branch. So the card
 * always renders in-shell, with no `<main>` of its own.
 *
 * On a phone nothing else on that branch applies the stored theme (no
 * header, no menu), so the card does (`syncTheme`). `useIsMobile` starts
 * false and corrects on mount, the same trade the layout makes; the
 * card's theme effect depends on `syncTheme`, so it runs when it flips.
 */

import { AppErrorPage } from "@/components/errors/AppErrorPage";
import { useIsMobile } from "@/hooks/useIsMobile";

export default function DetailShellError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isMobile = useIsMobile();
  return <AppErrorPage error={error} reset={reset} inShell syncTheme={isMobile} />;
}
