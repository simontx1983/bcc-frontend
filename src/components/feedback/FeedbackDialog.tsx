"use client";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { Dialog } from "@/components/ui/Dialog";
import { FEEDBACK_COPY } from "@/lib/feedback/copy";

/** The form in a window, so a member on a computer keeps their place. */
export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title={FEEDBACK_COPY.heading} onClose={onClose} center panelClassName="max-w-lg">
      <h2 className="bcc-stencil mb-5 pr-12 text-2xl text-bcc-text">{FEEDBACK_COPY.heading}</h2>
      <FeedbackForm
        done={
          <button type="button" onClick={onClose} className={BUTTON_ROLE.secondary}>
            {FEEDBACK_COPY.close}
          </button>
        }
      />
    </Dialog>
  );
}
