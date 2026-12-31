"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { Dialog } from "@/components/ui/Dialog";
import { FEEDBACK_COPY } from "@/lib/feedback/copy";
import { feedbackPath } from "@/lib/feedback/feedback-path";

/** The form in a window, so a member on a computer keeps their place. */
export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [sending, setSending] = useState(false);
  return (
    <Dialog
      title={FEEDBACK_COPY.heading}
      // Closing drops nothing: the text is kept. Only while it is being sent
      // the window waits for the answer.
      onClose={() => {
        if (!sending) onClose();
      }}
      closeDisabled={sending}
      center
      panelClassName="max-w-lg"
    >
      <h2 className="bcc-stencil mb-5 pr-12 text-2xl text-bcc-text">{FEEDBACK_COPY.heading}</h2>
      <FeedbackForm
        readPath={() => feedbackPath(pathname)}
        onSendingChange={setSending}
        done={
          <button type="button" onClick={onClose} className={BUTTON_ROLE.secondary}>
            {FEEDBACK_COPY.close}
          </button>
        }
      />
    </Dialog>
  );
}
