import { AppShell } from "@/components/layout/AppShell";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CelebrationGate } from "@/components/celebration/CelebrationGate";
import { MobileShell } from "@/components/layout/MobileShell";
import { type RightRailSeeds, startRightRailSeeds } from "@/components/layout/right-rail-seed";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { cookies } from "next/headers";

/**
 * Whether the request carries a sign-in cookie (`__Secure-` on https, `.0`,
 * `.1` when split). Only its presence: the session is not read here, nothing
 * is decided about the visitor and nothing redirects, because this layout is
 * on the way to /connect/return (`connect-return-source.test.ts`). An
 * expired cookie counts too; the browser then asks for itself.
 */
async function carriesSignInCookie(): Promise<boolean> {
  return (await cookies()).getAll().some(({ name }) => name.includes("next-auth.session-token"));
}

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
  // own read (see right-rail-seed). Newest members is read for signed-out
  // visitors only: a member's rail never uses the server's list.
  //
  // Not during `next build`. The build renders this layout once for every
  // (app) page it tries to prerender, several at a time in each worker, and
  // keeps none of them: each page turns dynamic at the root layout's
  // session read. With the reads on, every build sent a burst of API reads,
  // both lists once per page, past the hosting plan's database connection
  // limit. At request time nothing changes.
  const seeds: RightRailSeeds = process.env["NEXT_PHASE"] === PHASE_PRODUCTION_BUILD ? {} : startRightRailSeeds(carriesSignInCookie());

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
