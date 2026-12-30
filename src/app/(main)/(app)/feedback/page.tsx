import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { FeedbackPageForm } from "@/components/feedback/FeedbackPageForm";
import { CONTAINER_CLASS, PAGE_HEADING_CLASS, PAGE_HEADING_STYLE, PageFrame } from "@/components/long-page/frame";
import { authOptions } from "@/lib/auth";
import { FEEDBACK_COPY } from "@/lib/feedback/copy";

export const metadata: Metadata = { title: FEEDBACK_COPY.heading, robots: { index: false } };

/** /feedback: the form for phones and tablets, and for a shared link. A visitor writes to us on /contact. */
export default async function FeedbackPage() {
  if ((await getServerSession(authOptions)) === null) redirect("/contact");
  return (
    <PageFrame kicker={"FLOOR \u00a0//\u00a0 FEEDBACK"}>
      <div className={`${CONTAINER_CLASS} pt-2`}>
        <div className="mx-auto max-w-xl">
          <h1 className={PAGE_HEADING_CLASS} style={PAGE_HEADING_STYLE}>
            {FEEDBACK_COPY.heading}
          </h1>
          <FeedbackPageForm />
        </div>
      </div>
    </PageFrame>
  );
}
