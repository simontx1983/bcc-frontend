"use client";

/**
 * ReportThanks — what both report windows (a post, a member) show once the
 * report is on file. It stays until the reader closes it: a window that
 * closes by itself is gone before a slow reader or a screen reader is done.
 *
 * The pressed SUBMIT button leaves the page with the form, so the focus goes
 * to CLOSE, which is described by the message and so reads it out.
 */

import { useEffect, useId, useRef } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";

export function ReportThanks({
  status,
  onClose,
}: {
  status: "created" | "existing";
  onClose: () => void;
}) {
  const messageId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <div id={messageId} className="flex flex-col gap-2">
        <h2 className="bcc-stencil text-2xl text-bcc-text">Thank you.</h2>
        <p className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text-secondary">
          {status === "existing" ? "ALREADY REPORTED" : "REPORT SUBMITTED"}
        </p>
      </div>
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-describedby={messageId}
        className={`${BUTTON_ROLE.quiet} mt-2`}
      >
        CLOSE
      </button>
    </div>
  );
}
