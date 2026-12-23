"use client";

/**
 * ReportMemberModal — member-report dialog wired to POST /report-user
 * (api-contract §4.27). Opened from the REPORT action in
 * AttestationActionCluster on a member profile (`/u/[handle]`).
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
 * Auto-closes ~1.4s after the thank-you state. Reduced-motion safe (no
 * animation here; transitions are motion-gated globally).
 */

import { useEffect, useState } from "react";

import { Dialog } from "@/components/ui/Dialog";
import { useDiscardGuard } from "@/components/ui/useDiscardGuard";
import { useReportUser } from "@/hooks/useReportUser";
import { humanizeCode } from "@/lib/api/errors";
import {
  USER_REPORT_DETAIL_MAX_LENGTH,
  USER_REPORT_DETAIL_MIN_LENGTH,
  type UserReportReason,
} from "@/lib/api/types";

interface ReportMemberModalProps {
  reportedUserId: number;
  onClose: () => void;
}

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

export function ReportMemberModal({ reportedUserId, onClose }: ReportMemberModalProps) {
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
      setErrorText(humanizeError(err));
    },
  });

  // Auto-close after the thank-you state.
  useEffect(() => {
    if (submittedState === null) return;
    const t = window.setTimeout(onClose, 1_400);
    return () => window.clearTimeout(t);
  }, [submittedState, onClose]);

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
      reported_user_id: reportedUserId,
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
      title="Report this member"
      onClose={requestClose}
      center
      bare
      backdropClassName="bg-ink/70"
      panelClassName="bcc-panel flex max-h-[90vh] max-w-md flex-col overflow-y-auto p-4 sm:p-6"
    >
      {submittedState !== null ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <h2 className="bcc-stencil text-2xl text-bcc-text">Thank you.</h2>
          <p className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text-secondary">
            {submittedState === "existing" ? "ALREADY REPORTED" : "REPORT SUBMITTED"}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <header className="flex items-baseline justify-between gap-3">
            <h2 className="bcc-stencil text-xl text-bcc-text">
              Report this member
            </h2>
            <button
              type="button"
              onClick={requestClose}
              disabled={mutation.isPending}
              className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary hover:text-bcc-text disabled:cursor-not-allowed disabled:opacity-50"
            >
              CLOSE
            </button>
          </header>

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
                  ? "What did this member do?"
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
              className="bcc-mono border-2 rounded-bcc-md border-bcc-border px-4 py-2 text-[11px] tracking-[0.18em] text-bcc-text-secondary hover:border-bcc-border-strong hover:text-bcc-text disabled:cursor-not-allowed disabled:opacity-50"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              aria-disabled={!canSubmit}
              className={
                "bcc-stencil rounded-bcc-md px-5 py-2 text-[12px] tracking-[0.2em] transition " +
                (canSubmit
                  ? "bg-bcc-accent text-bcc-on-accent hover:bg-bcc-accent-light"
                  : "cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted")
              }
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

function humanizeError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to report.",
      bcc_rate_limited: "Too many reports just now. Wait a moment, then retry.",
      // F-311 (M5): /report-user's throttle sends the bare code (shared
      // with the dispute routes); without this the member saw "Try again".
      rate_limited: "Too many reports just now. Wait a moment, then retry.",
      report_limit_reached: "You've hit today's report limit. Try again later.",
      target_report_limit: "This member already has reports under review.",
      cannot_self_report: "You can't report yourself.",
      user_not_found: "That member no longer exists.",
      detail_required: "Add a short description for this report.",
      db_error: "Couldn't file the report. Try again.",
    },
    "Couldn't file the report. Try again.",
  );
}
