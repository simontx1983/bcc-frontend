/**
 * /disputes — the dispute room (open community voting, Rank Phase 6).
 *
 * Server-component shell wrapping the client <DisputesRoom>.
 * Unauthenticated viewers get redirected to /login with /disputes as
 * the callback. The lists live in the client component because they run
 * live queries against /disputes/open and /disputes/mine; votes are cast on
 * the dispute's own page (/disputes/[id]).
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { DisputesRoom } from "@/components/disputes/DisputesRoom";
import { TourAutoStart } from "@/components/tour/TourAutoStart";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = { title: "Disputes" };

export default async function DisputesPage() {
  const session = await getServerSession(authOptions);
  if (session === null) {
    redirect("/login?callbackUrl=/disputes");
  }

  return (
    <>
      <TourAutoStart tourId="disputes" />
      <DisputesRoom />
    </>
  );
}