"use client";

/**
 * Error boundary for the detail routes (post permalinks).
 *
 * The detail layout splits on viewport (`useIsMobile`), and so does this:
 * - Desktop: the layout mounts `SiteHeader` + `AppShell` around this
 *   boundary, so the card renders in the shell (`inShell`) and the nav
 *   stays.
 * - Mobile: the layout renders bare (no header, shell or `<main>`; the
 *   page's own back button was its header), so the card renders as the
 *   full page: its own `<main>`, full height, and the theme sync nothing
 *   else on that branch does.
 *
 * `useIsMobile` starts false and corrects on mount, so a phone paints the
 * in-shell card for one frame, the same trade the layout makes. The
 * page's theme effect depends on `inShell`, so the sync still runs when it
 * flips.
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
  return <AppErrorPage error={error} reset={reset} inShell={!isMobile} />;
}
