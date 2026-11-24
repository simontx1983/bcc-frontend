"use client";

/**
 * The body of the held-notice email's confirm page
 * (/me/validator-pages/:pageId/announcements/:id?cancel_notice=1).
 *
 * NOTHING happens on load. Opening the link only shows the notice's state;
 * the POST runs on the button's click and nowhere else. The click is the
 * confirmation, so there is no second dialog here.
 *
 * Cancelling stops the NOTICE only: the post stays. There is no "delete the
 * post too": no announcement delete exists.
 */

import { useEffect, useRef } from "react";

import {
  canCancelNotice,
  delegatorNoticeLine,
  noticeCancelErrorCopy,
  readDelegatorNotice,
} from "@/components/announcements/DelegatorNotice";
import { useCancelAnnouncementNotice } from "@/hooks/useAnnouncements";

export const CONFIRM_PAGE_COPY = {
  button: "Cancel the delegator notice",
  done: "The delegator notice is cancelled. The post stays.",
  sent: "The delegator notice has already gone out.",
  none: "This announcement has no delegator notice to cancel.",
  ownerOnly: "Only the page's owner can cancel the notice.",
} as const;

export function NoticeCancelConfirm({
  pageId,
  announcementId,
  notice,
}: {
  pageId: number;
  announcementId: string;
  /** The wire `delegator_notice`, unvalidated. */
  notice: unknown;
}) {
  const cancel = useCancelAnnouncementNotice(pageId);
  // One-shot latch, as in ConfirmDialog: `isPending` lags a same-frame
  // double click. A failure releases it, which is when a retry is due.
  const firedRef = useRef(false);
  useEffect(() => {
    if (cancel.isError) firedRef.current = false;
  }, [cancel.isError]);

  if (cancel.isSuccess) {
    return (
      <p role="status" className="font-serif text-lg text-bcc-text" data-testid="notice-cancel-done">
        {CONFIRM_PAGE_COPY.done}
      </p>
    );
  }

  const view = readDelegatorNotice(notice);
  const stateLine =
    delegatorNoticeLine(view) ?? (view?.status === "sent" ? CONFIRM_PAGE_COPY.sent : CONFIRM_PAGE_COPY.none);
  const cancellable = canCancelNotice(view);

  function handleClick() {
    if (!canCancelNotice(view) || cancel.isPending || firedRef.current) return;
    firedRef.current = true;
    cancel.mutate({ announcementId });
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="bcc-mono text-sm text-bcc-text" data-testid="notice-cancel-state">
        {stateLine}
      </p>
      {view?.status === "held" && !cancellable && (
        <p className="font-serif text-bcc-text-secondary">{CONFIRM_PAGE_COPY.ownerOnly}</p>
      )}
      {cancellable && (
        <button
          type="button"
          onClick={handleClick}
          disabled={cancel.isPending}
          className="bcc-btn bcc-btn-primary disabled:cursor-wait disabled:opacity-50"
          style={{ minHeight: "44px" }}
        >
          {cancel.isPending ? "Working…" : CONFIRM_PAGE_COPY.button}
        </button>
      )}
      {cancel.isError && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {noticeCancelErrorCopy(cancel.error)}
        </p>
      )}
    </div>
  );
}
