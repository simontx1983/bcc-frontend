import { AppShell } from "@/components/layout/AppShell";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CelebrationGate } from "@/components/celebration/CelebrationGate";
import { MobileShell } from "@/components/layout/MobileShell";
import { startRightRailSeeds } from "@/components/layout/right-rail-seed";

// TourProvider is mounted inside AppShell (co-located with the sidebar that
// consumes it), so every surface rendering the shell — (app) AND (detail) —
// gets the tour context. That's why it isn't wrapped here.
export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The right rail's two public lists, read on the server from the shared
  // copy and NOT awaited: the page renders and streams without them, and
  // the rail reads them when it mounts. Each fails open to the browser's
  // own read (see right-rail-seed).
  const { trendingSeed, newestSeed } = startRightRailSeeds();

  return (
    <>
      <SiteHeader />
      <AppShell trendingSeed={trendingSeed} newestSeed={newestSeed}>
        {children}
      </AppShell>
      <CelebrationGate />
      <MobileShell />
    </>
  );
}
