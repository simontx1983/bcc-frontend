import { AppShell } from "@/components/layout/AppShell";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CelebrationGate } from "@/components/celebration/CelebrationGate";
import { MobileShell } from "@/components/layout/MobileShell";
import { type RightRailSeeds, startRightRailSeeds } from "@/components/layout/right-rail-seed";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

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
  //
  // Not during `next build`. The build renders this layout once for every
  // (app) page it tries to prerender, several at a time in each worker, and
  // keeps none of them: each page turns dynamic at the root layout's
  // session read. With the reads on, every build asked WordPress for both
  // lists once per page, dozens of requests in the same second, past the
  // hosting plan's limit of 20 new database connections a second, which the
  // live site and staging share. At request time nothing changes.
  const seeds: RightRailSeeds = process.env["NEXT_PHASE"] === PHASE_PRODUCTION_BUILD ? {} : startRightRailSeeds();

  return (
    <>
      <SiteHeader />
      <AppShell {...seeds}>
        {children}
      </AppShell>
      <CelebrationGate />
      <MobileShell />
    </>
  );
}
