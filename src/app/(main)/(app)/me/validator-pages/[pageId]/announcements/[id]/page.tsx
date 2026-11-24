/**
 * /me/validator-pages/[pageId]/announcements/[id] — the confirm page behind
 * the held delegator notice email (`?cancel_notice=1`).
 *
 * Shows the announcement's title and its notice state, and a button that
 * cancels the notice. A GET never acts: the email link only opens this page,
 * and the POST runs on the button's click (NoticeCancelConfirm).
 *
 * The announcement comes from the existing detail read
 * (`GET /validators/:pageId/announcements/:id`) with the viewer's token: it
 * carries `delegator_notice` only for the owner and the team, and
 * `cancellable` only for the owner while the hold is open. A missing,
 * hidden or malformed id 404s, the same as the public detail route.
 *
 * Signed-in only, like /me/validator-pages: anonymous viewers go to
 * `/login?callbackUrl=…` and come back to this same page.
 */

import type { Metadata, Route } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { NoticeCancelConfirm } from "@/components/announcements/NoticeCancelConfirm";
import { authOptions } from "@/lib/auth";
import { getAnnouncement } from "@/lib/api/announcement-endpoints";
import { tokenFromSession } from "@/lib/api/client";
import { humanizeCode } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import type { AnnouncementDetail } from "@/lib/api/types";

export const metadata: Metadata = {
  title: "Delegator notice",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ pageId: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DelegatorNoticePage({ params, searchParams }: PageProps) {
  const { pageId: rawPageId, id } = await params;
  const query = await searchParams;

  const session = await getServerSession(authOptions);
  if (session === null) {
    const back =
      `/me/validator-pages/${encodeURIComponent(rawPageId)}/announcements/${encodeURIComponent(id)}` +
      (query["cancel_notice"] === "1" ? "?cancel_notice=1" : "");
    redirect(`/login?callbackUrl=${encodeURIComponent(back)}`);
  }

  if (!/^\d+$/.test(rawPageId) || Number(rawPageId) <= 0) {
    notFound();
  }
  const pageId = Number(rawPageId);

  let announcement: AnnouncementDetail | null = null;
  let errorMessage: string | null = null;
  try {
    announcement = await getAnnouncement(pageId, id, tokenFromSession(session));
  } catch (err) {
    // 400 is an id the client refused to send (see pathId); 403/404 never
    // confirm the row exists.
    if (err instanceof BccApiError && [400, 403, 404].includes(err.status)) {
      notFound();
    }
    errorMessage = humanizeCode(
      err,
      {
        bcc_unauthorized: "Your session expired. Sign in again to see this notice.",
        bcc_rate_limited: "Loading too fast. Give it a moment and try again.",
        bcc_unavailable: "Announcements are temporarily unavailable. Try again shortly.",
      },
      "Couldn't load this announcement. Try again in a moment.",
    );
  }

  return (
    <main className="pb-24">
      <header className="mx-auto max-w-2xl px-4 pt-12 sm:px-7">
        <p className="bcc-mono text-bcc-text-safety">DELEGATOR NOTICE</p>
        <h1
          className="bcc-stencil mt-3 leading-[0.95] text-bcc-text"
          style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)", wordBreak: "break-word" }}
        >
          {announcement?.title ?? "Delegator notice"}
        </h1>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-8 sm:px-7">
        {announcement === null ? (
          <p
            role="status"
            className="border border-dashed border-bcc-border px-5 py-6 font-serif text-bcc-text-secondary"
          >
            {errorMessage}
          </p>
        ) : (
          <div className="flex flex-col gap-6 border border-dashed border-bcc-border px-5 py-6">
            <NoticeCancelConfirm
              pageId={pageId}
              announcementId={announcement.id}
              notice={announcement.delegator_notice}
            />
            <Link
              href={announcement.links.self as Route}
              className="bcc-mono inline-flex w-fit items-center text-sm text-bcc-text underline-offset-2 hover:underline"
              style={{ minHeight: "44px" }}
            >
              VIEW THE ANNOUNCEMENT
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
