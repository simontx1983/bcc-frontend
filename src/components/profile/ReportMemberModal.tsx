"use client";

/**
 * ReportMemberModal — member-report dialog wired to POST /report-user
 * (api-contract §4.27). Opened from the REPORT action in
 * the "more" menu of a member page (MemberMoreActions, `/u/[handle]`), and
 * from "Report" in the operator's box on a validator page
 * (OperatorDescription). There it sends the page's id and names the page,
 * never a member: who runs a page can be a private matter.
 *
 * Mirrors the content-report ReportModal (components/feed/ReportButton.tsx)
 * with three differences driven by the §4.27 contract:
 *   1. Targets a member (`reported_user_id`), not a feed_item.
 *   2. Reason enum differs (fraud / inappropriate / impersonation in
 *      place of hate / violence).
 *   3. No idempotent success status — the endpoint returns only
 *      `{ message }`. Success → "REPORT SUBMITTED"; the "already filed"
 *      case comes back as the `already_reported` error code (409), which
 *      we render as a friendly terminal "ALREADY REPORTED" state rather
 *      than an error.
 *
 * Shell: the shared `Dialog` primitive in `bare` mode — it supplies the
 * portal, role/aria-modal, canonical z-band, focus trap, focus entry and
 * return, scroll lock, Escape and backdrop dismissal, while this module
 * keeps its own panel surface, padding and CLOSE control unchanged.
 * The thank-you stays until the reader closes it. Reduced-motion safe (no
 * animation here; transitions are motion-gated globally).
 */

import { useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ReportThanks } from "@/components/feed/ReportThanks";
import { BUTTON_ROLE, buttonRoleClass } from "@/components/ui/button-roles";
import { Dialog } from "@/components/ui/Dialog";
import { useDiscardGuard } from "@/components/ui/useDiscardGuard";
import { useReportUser } from "@/hooks/useReportUser";
import { humanizeCode } from "@/lib/api/errors";
import {
  USER_REPORT_DETAIL_MAX_LENGTH,
  USER_REPORT_DETAIL_MIN_LENGTH,
  type UserReportReason,
} from "@/lib/api/types";

type ReportMemberModalProps = { onClose: () => void } & (
  | { reportedUserId: number; page?: never }
  | { page: { id: number; name: string }; reportedUserId?: never }
);

interface ReasonOption {
  code: UserReportReason;
  label: string;
  blurb: string;
  /** True when reason_detail is server-required (reason_key === "other"). */
  requiresDetail: boolean;
}

const REASONS: ReasonOption[] = [
  { code: "spam",           label: "Spam",           blurb: "Repetitive, off-topic, or commercial.",            requiresDetail: false },
  { code: "harassment",     label: "Harassment",     blurb: "Targeted abuse, bullying, or threats.",            requiresDetail: false },
  { code: "fraud",          label: "Fraud",          blurb: "Scams, fake operators, or deceptive claims.",      requiresDetail: false },
  { code: "misinformation", label: "Misinformation", blurb: "Knowingly false claims about chains or operators.", requiresDetail: false },
  { code: "inappropriate",  label: "Inappropriate",  blurb: "Content that doesn't belong on the floor.",        requiresDetail: false },
  { code: "impersonation",  label: "Impersonation",  blurb: "Pretending to be someone they're not.",            requiresDetail: false },
  { code: "other",          label: "Other",          blurb: "Tell us what happened in the description.",        requiresDetail: true  },
];

export function ReportMemberModal({ reportedUserId, page, onClose }: ReportMemberModalProps) {
  const title = page === undefined ? "Report this member" : "Report this page";
  const [reason, setReason] = useState<UserReportReason | null>(null);
  const [detail, setDetail] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submittedState, setSubmittedState] = useState<"created" | "existing" | null>(null);

  const mutation = useReportUser({
    onSuccess: () => {
      setErrorText(null);
      setSubmittedState("created");
    },
    onError: (err) => {
      // `already_reported` (409) isn't a failure — the report is on file.
      // Surface the same friendly terminal state as a fresh submit.
      if (err.code === "already_reported") {
        setErrorText(null);
        setSubmittedState("existing");
        return;
      }
      setErrorText(humanizeError(err, page !== undefined));
    },
  });

  const reasonSpec = reason !== null ? REASONS.find((r) => r.code === reason) : null;
  const detailRequired = reasonSpec?.requiresDetail === true;
  const trimmedDetail = detail.trim();
  const overCap = detail.length > USER_REPORT_DETAIL_MAX_LENGTH;
  const canSubmit =
    reason !== null &&
    !overCap &&
    !mutation.isPending &&
    submittedState === null &&
    (!detailRequired || trimmedDetail.length >= USER_REPORT_DETAIL_MIN_LENGTH);

  const { requestClose, question } = useDiscardGuard({
    title: "Discard this report?",
    // Once it is sent there is nothing left to lose.
    hasText: submittedState === null && trimmedDetail !== "",
    sending: mutation.isPending,
    onClose,
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || reason === null) return;
    setErrorText(null);
    mutation.mutate({
      ...(page === undefined ? { reported_user_id: reportedUserId } : { page_id: page.id }),
      reason_key: reason,
      ...(trimmedDetail !== "" ? { reason_detail: trimmedDetail } : {}),
    });
  };

  return (
    // `bare` keeps this modal's own panel + CLOSE control exactly as they
    // were; Dialog contributes only the backdrop and the modal behaviour.
    // Backdrop tint is pinned to the original bg-ink/70 with no blur —
    // Dialog's default adds backdrop-blur-sm, which this surface never had.
    <Dialog
      title={title}
      onClose={requestClose}
      center
      bare
      backdropClassName="bg-ink/70"
      panelClassName="bcc-panel flex max-h-[90vh] max-w-md flex-col overflow-y-auto p-4 sm:p-6"
    >
      {submittedState !== null ? (
        <ReportThanks status={submittedState} onClose={onClose} />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <header className="flex items-baseline justify-between gap-3">
            <h2 className="bcc-stencil text-xl text-bcc-text">{title}</h2>
            <button
              type="button"
              onClick={requestClose}
              disabled={mutation.isPending}
              className={`bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text disabled:cursor-not-allowed disabled:opacity-50 ${HIT_AREA_44}`}
            >
              CLOSE
            </button>
          </header>

          {page !== undefined && (
            <div className="flex flex-col gap-1 font-serif text-sm text-bcc-text">
              <p className="break-words">
                You report what the operator of <strong className="font-semibold">{page.name}</strong> put on this page.
              </p>
              <p className="text-bcc-text-secondary">
                Staff look at it. The operator isn&apos;t told who reported it.
              </p>
            </div>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="bcc-mono mb-1 text-[10px] tracking-[0.24em] text-bcc-text-secondary">
              REASON
            </legend>
            {REASONS.map((opt) => {
              const checked = reason === opt.code;
              return (
                <label
                  key={opt.code}
                  className={
                    "flex min-h-[44px] cursor-pointer items-start gap-3 border-2 px-3 py-2 transition " +
                    (checked
                      ? "border-bcc-accent bg-bcc-surface-hover"
                      : "border-bcc-border hover:border-bcc-border-strong")
                  }
                >
                  <input
                    type="radio"
                    name="bcc-report-member-reason"
                    value={opt.code}
                    checked={checked}
                    onChange={() => setReason(opt.code)}
                    className="mt-1"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-serif text-bcc-text">{opt.label}</span>
                    <span className="bcc-mono text-[10px] text-bcc-text-secondary">
                      {opt.blurb}
                    </span>
                  </div>
                </label>
              );
            })}
          </fieldset>

          <label className="flex flex-col gap-1">
            <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
              DESCRIPTION {detailRequired ? `(required, at least ${USER_REPORT_DETAIL_MIN_LENGTH} characters)` : "(optional)"}
            </span>
            <textarea
              value={detail}
              onChange={(e) => {
                setDetail(e.target.value);
                if (errorText !== null) setErrorText(null);
              }}
              rows={3}
              maxLength={USER_REPORT_DETAIL_MAX_LENGTH + 100}
              placeholder={
                detailRequired
                  ? page === undefined
                    ? "What did this member do?"
                    : "What is wrong with this page?"
                  : "Add context if it helps."
              }
              className="bcc-mono w-full resize-y rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-bcc-text placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:outline-none focus:ring-1 focus:ring-bcc-accent"
            />
            <span
              className={
                "bcc-mono text-[10px] " + (overCap ? "text-bcc-text-error" : "text-bcc-text-secondary")
              }
            >
              {detail.length} / {USER_REPORT_DETAIL_MAX_LENGTH}
            </span>
          </label>

          {errorText !== null && (
            <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
              {errorText}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={requestClose}
              disabled={mutation.isPending}
              className={BUTTON_ROLE.quiet}
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              aria-disabled={!canSubmit}
              className={buttonRoleClass("primary", !canSubmit)}
            >
              {mutation.isPending ? "Sending…" : "SUBMIT REPORT"}
            </button>
          </div>
      </form>
    )}
      {question}
    </Dialog>
  );
}

function humanizeError(err: unknown, aboutPage: boolean): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to report.",
      bcc_rate_limited: "Too many reports just now. Wait a moment, then retry.",
      // F-311 (M5): /report-user's throttle sends the bare code (shared
      // with the dispute routes); without this the member saw "Try again".
      rate_limited: "Too many reports just now. Wait a moment, then retry.",
      report_limit_reached: "You've hit today's report limit. Try again later.",
      target_report_limit: aboutPage
        ? "This page already has reports under review."
        : "This member already has reports under review.",
      // One answer for every reason a page can't be reported, so it says
      // nothing about who runs it.
      page_not_reportable: "This page can't be reported right now.",
      cannot_self_report: "You can't report yourself.",
      user_not_found: "That member no longer exists.",
      detail_required: "Add a short description for this report.",
      db_error: "Couldn't file the report. Try again.",
    },
    "Couldn't file the report. Try again.",
  );
}
