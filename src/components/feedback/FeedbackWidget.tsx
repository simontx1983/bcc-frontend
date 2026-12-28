"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useViewerScope } from "@/hooks/useViewerScope";
import { ANON_SCOPE } from "@/lib/auth/viewer-scope";
import { FEEDBACK_COPY } from "@/lib/feedback/copy";

const FeedbackDialog = dynamic(
  () => import("@/components/feedback/FeedbackDialog").then((m) => m.FeedbackDialog),
  { ssr: false },
);

const BUTTON_CLASS = `${BUTTON_ROLE.secondary} mt-3 !w-full justify-center`;

/**
 * The box in the right column. It reads nothing, so it stands there while
 * its neighbours load or stay away. A visitor's button opens the contact page.
 */
export function FeedbackWidget() {
  // Not the session's status: that also reads "signed out" for a moment when
  // a read of it fails, and would take the window away from a writing member.
  const signedOut = useViewerScope() === ANON_SCOPE;
  const [open, setOpen] = useState(false);
  if (open && signedOut) setOpen(false);
  return (
    <section className="bcc-widget" aria-labelledby="bcc-feedback-box">
      <h2 id="bcc-feedback-box" className="bcc-widget-head">
        {FEEDBACK_COPY.boxHeading}
      </h2>
      <div className="bcc-widget-body">
        <p className="font-serif text-[15px] leading-snug text-bcc-text-secondary">{FEEDBACK_COPY.boxText}</p>
        {signedOut ? (
          <Link href="/contact" className={BUTTON_CLASS}>
            {FEEDBACK_COPY.open}
          </Link>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className={BUTTON_CLASS}>
            {FEEDBACK_COPY.open}
          </button>
        )}
      </div>
      {open && !signedOut && <FeedbackDialog onClose={() => setOpen(false)} />}
    </section>
  );
}
