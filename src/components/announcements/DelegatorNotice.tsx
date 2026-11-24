"use client";

/**
 * DelegatorNotice — the hold on a team announcement's delegator notice, on
 * the announcement row and the detail page.
 *
 * The server sends `delegator_notice` only to the owner and the team, so
 * its presence is the gate; this never decides who may see it.
 *
 *   held      → "Notifying delegators at 3:42 PM" (or "soon" without a time)
 *   cancelled → "Delegator notice cancelled."
 *   sent, absent, unknown → nothing
 *
 * Cancel exists only while held and only when `cancellable === true`
 * (exactly true: the owner). Same two layers as AnnouncementOwnerActions:
 * the button is absent otherwise, and the handler re-checks before the POST.
 * It confirms first, stops the NOTICE only (the post stays), and its errors
 * are keyed on code, never on server text.
 */

import { useState } from "react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useCancelAnnouncementNotice } from "@/hooks/useAnnouncements";
import { humanizeCode } from "@/lib/api/errors";
import { formatTimeOfDay } from "@/lib/format";

export interface DelegatorNoticeView {
  status: "held" | "sent" | "cancelled";
  /** "" when the server sent none. */
  sendAt: string;
  cancellable: boolean;
}

export function readDelegatorNotice(value: unknown): DelegatorNoticeView | null {
  if (value === null || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const status = record["status"];
  if (status !== "held" && status !== "sent" && status !== "cancelled") return null;
  const sendAt = record["send_at"];
  return {
    status,
    sendAt: typeof sendAt === "string" ? sendAt : "",
    cancellable: record["cancellable"] === true,
  };
}

/** The status line, or null when the notice shows nothing. */
export function delegatorNoticeLine(view: DelegatorNoticeView | null): string | null {
  if (view === null) return null;
  if (view.status === "held") {
    const at = formatTimeOfDay(view.sendAt);
    return at === "" ? "Notifying delegators soon" : `Notifying delegators at ${at}`;
  }
  return view.status === "cancelled" ? "Delegator notice cancelled." : null;
}

/** True when {@link DelegatorNotice} would render anything for this value. */
export function hasDelegatorNoticeLine(value: unknown): boolean {
  return delegatorNoticeLine(readDelegatorNotice(value)) !== null;
}

export function canCancelNotice(view: DelegatorNoticeView | null): boolean {
  return view !== null && view.status === "held" && view.cancellable === true;
}

export const NOTICE_COPY = {
  cancel: "Cancel notice",
  confirmTitle: "Cancel the delegator notice",
  confirmBody: "Stops the delegator notice. The post stays.",
  keep: "Keep notice",
  retry: "Try again",
} as const;

export function noticeCancelErrorCopy(error: unknown): string {
  return humanizeCode(
    error,
    {
      bcc_unauthorized: "Your session expired. Sign in again to cancel the notice.",
      bcc_forbidden: "Only the page's owner can cancel this notice.",
      bcc_permission_denied: "Only the page's owner can cancel this notice.",
      bcc_not_found: "This announcement isn't available any more.",
      bcc_conflict: "This notice can't be cancelled now. It may already have gone out.",
      bcc_rate_limited: "Too many tries. Give it a moment and try again.",
      bcc_unavailable: "Couldn't reach the server. Nothing changed. Try again.",
    },
    "Couldn't cancel the notice. Try again in a moment.",
  );
}

const TONE = {
  paper: { line: "text-ink", button: "border-cardstock-edge text-ink" },
  panel: { line: "text-bcc-text", button: "border-bcc-border text-bcc-text" },
} as const;

export function DelegatorNotice({
  pageId,
  announcementId,
  notice,
  surface,
}: {
  /** Absent → the line only, never a Cancel (no route to send it to). */
  pageId?: number | undefined;
  announcementId: string;
  /** The wire `delegator_notice`, unvalidated. */
  notice: unknown;
  surface: "paper" | "panel";
}) {
  const cancel = useCancelAnnouncementNotice(pageId ?? 0);
  const [confirming, setConfirming] = useState(false);

  // After a cancel, the response is the server's word on this notice.
  const view = readDelegatorNotice(cancel.isSuccess ? cancel.data.delegator_notice : notice);
  const line = delegatorNoticeLine(view);
  if (line === null) return null;

  const tone = TONE[surface];
  const cancellable = pageId !== undefined && canCancelNotice(view);

  function handleConfirm() {
    // Re-check at the call site: the button's presence is presentation.
    if (pageId === undefined || !canCancelNotice(view)) return;
    cancel.mutate({ announcementId });
  }

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="delegator-notice">
      <p role="status" className={`bcc-mono text-[11px] ${tone.line}`}>
        {line}
      </p>
      {cancellable && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-haspopup="dialog"
          className={`bcc-mono rounded-sm border px-3 py-2 uppercase ${tone.button}`}
          style={{ minHeight: "44px", fontSize: "11px" }}
        >
          {NOTICE_COPY.cancel}
        </button>
      )}
      {confirming && !cancel.isSuccess && (
        <ConfirmDialog
          title={NOTICE_COPY.confirmTitle}
          body={NOTICE_COPY.confirmBody}
          confirmLabel={NOTICE_COPY.cancel}
          cancelLabel={NOTICE_COPY.keep}
          retryLabel={NOTICE_COPY.retry}
          errorMessage={cancel.isError ? noticeCancelErrorCopy(cancel.error) : null}
          pending={cancel.isPending}
          onConfirm={handleConfirm}
          onCancel={() => {
            setConfirming(false);
            cancel.reset();
          }}
        />
      )}
    </div>
  );
}
