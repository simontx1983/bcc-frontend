"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FEEDBACK_COPY } from "@/lib/feedback/copy";
import { feedbackOrigin, feedbackPath, forgetFeedbackOrigin } from "@/lib/feedback/feedback-path";

/** The form on its own page: about the page it was opened from, if any. */
export function FeedbackPageForm() {
  const router = useRouter();
  useEffect(() => forgetFeedbackOrigin, []);
  return (
    <FeedbackForm
      intro={<p className="mt-2 font-serif text-base text-bcc-text-secondary">{FEEDBACK_COPY.pageText}</p>}
      readPath={() => feedbackPath(feedbackOrigin())}
      done={
        <button
          type="button"
          onClick={() => (feedbackOrigin() === null ? router.push("/") : router.back())}
          className={BUTTON_ROLE.secondary}
        >
          {FEEDBACK_COPY.back}
        </button>
      }
    />
  );
}
