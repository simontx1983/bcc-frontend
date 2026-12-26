/**
 * /me/validator-pages/[pageId]/team — one validator page's team, for a
 * signed-in member (contract §4.37), read only.
 *
 * Server shell: signed-in only (an anonymous viewer goes through login
 * and comes back here), and a page id that isn't a positive whole number
 * is a 404. What the viewer may see is the API's call (route 5's
 * `viewer` and roster); a 403 or an unknown page renders inside the
 * screen.
 */

import type { Metadata, Route } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ValidatorTeamScreen } from "@/components/validator-team/ValidatorTeamScreen";
import { authOptions } from "@/lib/auth";

import { positiveId } from "./team-route";

export const metadata: Metadata = { title: "Team" };

interface PageProps {
  params: Promise<{ pageId: string }>;
}

export default async function ValidatorTeamPage({ params }: PageProps) {
  const pageId = positiveId((await params).pageId);
  if (pageId === null) notFound();

  const session = await getServerSession(authOptions);
  if (session === null) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/me/validator-pages/${pageId}/team`)}` as Route);
  }

  return (
    <div className="min-h-screen pb-24">
      <section className="mx-auto max-w-4xl px-4 pt-12 sm:px-8">
        <Link
          href={"/me/validator-pages" as Route}
          className={`${HIT_AREA_44} bcc-mono inline-block text-[10px] tracking-[0.24em] text-bcc-text-secondary hover:text-bcc-text`}
        >
          ← YOUR VALIDATOR PAGES
        </Link>
        <h1 className="bcc-stencil mt-2 text-4xl text-bcc-text md:text-5xl">Team</h1>
        <p className="mt-3 max-w-2xl font-serif text-bcc-text-secondary">
          Who helps run this validator page. A role starts once an invite is accepted.
        </p>
      </section>

      <section className="mx-auto mt-6 max-w-4xl px-4 sm:px-8">
        <ValidatorTeamScreen pageId={pageId} />
      </section>
    </div>
  );
}
