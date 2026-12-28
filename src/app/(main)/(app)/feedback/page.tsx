import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { CONTAINER_CLASS, PAGE_HEADING_CLASS, PAGE_HEADING_STYLE, PageFrame } from "@/components/long-page/frame";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { authOptions } from "@/lib/auth";
import { FEEDBACK_COPY } from "@/lib/feedback/copy";

export const metadata: Metadata = { title: FEEDBACK_COPY.heading, robots: { index: false } };

export default async function FeedbackPage() {
  if ((await getServerSession(authOptions)) === null) redirect("/contact");
  return (
    <PageFrame kicker={"FLOOR \u00a0//\u00a0 FEEDBACK"}>
      <div className={`${CONTAINER_CLASS} pt-2`}>
        <div className="mx-auto max-w-xl">
          <h1 className={PAGE_HEADING_CLASS} style={PAGE_HEADING_STYLE}>{FEEDBACK_COPY.heading}</h1>
          <FeedbackForm
            intro={<p className="mt-2 font-serif text-base text-bcc-text-secondary">{FEEDBACK_COPY.pageText}</p>}
            done={<Link href="/" className={BUTTON_ROLE.secondary}>{FEEDBACK_COPY.back}</Link>}
          />
        </div>
      </div>
    </PageFrame>
  );
}
