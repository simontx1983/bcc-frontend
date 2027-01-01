"use client";

/**
 * OpenDisputeModal — §D5 file-a-dispute flow.
 *
 * Triggered from <DisputeCallout> on /v/[slug], /p/[slug], /c/[slug]
 * when the viewer is the page owner (server gate via card.permissions.
 * can_open_dispute), and on a member's own profile for a review of them.
 * Two-step modal:
 *
 *   1. Pick — list the downvotes, newest first, older ones on request.
 *   2. Reason — textarea (20..1000 chars) + optional evidence URL.
 *
 * On success: invalidate every read about disputes (in the picker the row
 * drops off because already_disputed flips to true server-side) and
 * the user's profile dispute tab so the new entry surfaces. The callout
 * behind the window says that it worked (`onOpened`).
 *
 * Constraints we enforce client-side AHEAD of the server (better UX,
 * not a security gate):
 *   - downvotes only (server 400s on upvote)
 *   - reason length 20..1000 (server 400s outside)
 *   - evidence_url is optional; trimmed empty → omitted
 *
 * The 60s submit throttle is server-enforced; we don't replicate it
 * client-side beyond disabling the button while the request is in flight.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { counterToneClass } from "@/lib/counter-tone";
import { Dialog, FOCUSABLE } from "@/components/ui/Dialog";
import { useDiscardGuard } from "@/components/ui/useDiscardGuard";

import {
  DISPUTES_QUERY_KEY_ROOT,
  useDisputableVotes,
  useOpenDispute,
} from "@/hooks/useDisputes";
import { USER_DISPUTES_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { BUTTON_ROLE, buttonRoleClass } from "@/components/ui/button-roles";
import { humanizeCode } from "@/lib/api/errors";
import { dedupeById } from "@/lib/pagination";
import {
  DISPUTE_REASON_MAX_LENGTH,
  DISPUTE_REASON_MIN_LENGTH,
  type DisputableVote,
} from "@/lib/api/types";

interface OpenDisputeModalProps {
  pageId: number;
  /** Null: about a review of the member themself. */
  pageName: string | null;
  /** The dispute is open; the window closes by itself. */
  onOpened: (disputeId: number) => void;
  onClose: () => void;
}

export function OpenDisputeModal({
  pageId,
  pageName,
  onOpened,
  onClose,
}: OpenDisputeModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const votesQuery = useDisputableVotes(pageId);
  const submit = useOpenDispute();

  const [selectedVote, setSelectedVote] = useState<DisputableVote | null>(null);
  const [reason, setReason] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const downvotes = dedupeById(votesQuery.data?.pages.flat() ?? []).filter(
    (v) => v.vote_type === "downvote",
  );
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = votesQuery;
  const failed = votesQuery.isError && !isFetchNextPageError && downvotes.length === 0;

  // "Show older downvotes" and "Retry" go away when they are pressed or have
  // worked. The focus goes to the first row they brought (to the last row
  // when there was none), to the new "Retry", or to the note that there is
  // nothing. Not when the member has moved to another control meanwhile.
  const failedRef = useRef<HTMLDivElement>(null);
  const noneRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const asked = useRef<{ button: Element | null; shown: number } | null>(null);
  const ask = (load: () => Promise<unknown>) => {
    asked.current = { button: document.activeElement, shown: downvotes.length };
    void load();
  };
  const { dataUpdatedAt, errorUpdateCount } = votesQuery;
  useEffect(() => {
    if (asked.current === null) return;
    const { button, shown } = asked.current;
    asked.current = null;
    const active = document.activeElement;
    if (active !== button && active?.matches(FOCUSABLE)) return;
    const rows = listRef.current?.children;
    const row = rows?.[Math.min(shown, rows.length - 1)] as HTMLElement | undefined;
    (failedRef.current?.querySelector("button") ?? row ?? noneRef.current)?.focus();
  }, [dataUpdatedAt, errorUpdateCount]);
  const disputableDownvotes = downvotes.filter((v) => !v.already_disputed);

  const reasonTrimmed = reason.trim();
  const reasonLength = reasonTrimmed.length;
  const reasonTooShort = reasonLength < DISPUTE_REASON_MIN_LENGTH;
  const reasonTooLong = reason.length > DISPUTE_REASON_MAX_LENGTH;

  const evidenceTrimmed = evidenceUrl.trim();
  const canSubmit =
    selectedVote !== null &&
    !reasonTooShort &&
    !reasonTooLong &&
    !submit.isPending;

  const { requestClose, question } = useDiscardGuard({
    title: "Discard this dispute?",
    hasText: reasonTrimmed !== "" || evidenceTrimmed !== "",
    sending: submit.isPending,
    onClose,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || selectedVote === null) return;
    setError(null);
    try {
      const opened = await submit.mutateAsync({
        vote_id: selectedVote.id,
        reason: reasonTrimmed,
        ...(evidenceTrimmed !== "" ? { evidence_url: evidenceTrimmed } : {}),
      });
      // Everything read about disputes is out of date: the picker, where
      // already_disputed flips, and the viewer's own list, which the page
      // behind "View dispute" falls back on. Also the user's profile
      // dispute tab, so the new row surfaces. The
      // /v/{slug} surface is server-rendered, so router.refresh re-pulls
      // the card view-model with refreshed permissions.
      void queryClient.invalidateQueries({
        queryKey: DISPUTES_QUERY_KEY_ROOT,
      });
      void queryClient.invalidateQueries({
        queryKey: USER_DISPUTES_QUERY_KEY_ROOT,
      });
      router.refresh();
      onOpened(opened.dispute_id);
      onClose();
    } catch (err) {
      setError(humanizeError(err));
    }
  };

  return (
    <Dialog
      title={pageName === null ? "Open a dispute about a review of you" : `Open a dispute on ${pageName}`}
      onClose={requestClose}
      closeDisabled={submit.isPending}
    >
      <header className="mb-5">
        <p className="bcc-mono text-bcc-text-safety">OPEN A DISPUTE //</p>
        <h3 className="bcc-stencil mt-1 text-3xl text-bcc-text">
          {pageName ?? "A review of you"}
        </h3>
        <p className="mt-2 max-w-prose font-serif text-bcc-text-secondary">
          Flag a downvote you believe is invalid. Members vote on whether it
          was fair, and BCC staff confirm the result. Disputes are public and
          permanent — file when you have grounds, not just disagreement.
          If BCC staff keep the downvote, you can lose 5 points.
        </p>
      </header>

      {votesQuery.isPending && (
        <div className="bcc-panel p-6">
          <p className="bcc-mono text-bcc-text-secondary">Loading downvotes…</p>
        </div>
      )}

      {failed && (
        <div ref={failedRef} className="bcc-panel p-6">
          <LoadFailure message={votesErrorCopy(votesQuery.error)} onRetry={() => ask(votesQuery.refetch)} />
        </div>
      )}

      {votesQuery.isSuccess && downvotes.length === 0 && !hasNextPage && (
        // The last stop for Tab: from here it goes round in the window. With
        // -1 the browser would go on to the page behind it.
        <div ref={noneRef} tabIndex={0} className="bcc-panel p-6 text-center">
          <p className="bcc-mono mb-2 text-bcc-text-secondary">CLEAN SLATE</p>
          <h4 className="bcc-stencil text-2xl text-bcc-text">
            No downvotes to dispute.
          </h4>
          <p className="mt-2 font-serif italic text-bcc-text-secondary">
            {pageName === null
              ? "Only downvotes can be disputed. There are none."
              : "Only downvotes are disputable. Your page hasn't taken any."}
          </p>
        </div>
      )}

      {votesQuery.data !== undefined && (downvotes.length > 0 || hasNextPage) && (
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="flex flex-col gap-5"
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="bcc-mono mb-2 text-bcc-text-secondary">
              PICK THE DOWNVOTE //
            </legend>
            <ul
              ref={listRef}
              className="flex flex-col gap-2"
              role="radiogroup"
              aria-label="Downvotes you can dispute"
            >
              {downvotes.map((vote) => (
                <li key={vote.id} tabIndex={-1}>
                  <VoteOption
                    vote={vote}
                    selected={selectedVote?.id === vote.id}
                    disabled={vote.already_disputed}
                    onSelect={() => {
                      if (!vote.already_disputed) setSelectedVote(vote);
                    }}
                  />
                </li>
              ))}
            </ul>
            {isFetchNextPageError && (
              <div ref={failedRef}>
                <LoadFailure message={votesErrorCopy(votesQuery.error)} onRetry={() => ask(votesQuery.fetchNextPage)} />
              </div>
            )}
            {hasNextPage && !isFetchNextPageError && (
              <button
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => ask(votesQuery.fetchNextPage)}
                className={`${BUTTON_ROLE.quiet} mt-1 self-center`}
              >
                {isFetchingNextPage ? "Loading…" : "Show older downvotes"}
              </button>
            )}
            {disputableDownvotes.length === 0 && !hasNextPage && (
              <p className="bcc-mono mt-1 text-bcc-text-secondary">
                Every downvote here already has a dispute.
              </p>
            )}
          </fieldset>

          <div>
            <label
              htmlFor="dispute-reason"
              className="bcc-mono mb-2 block text-bcc-text-secondary"
            >
              YOUR REASON //
              <span className="ml-2 text-bcc-text-secondary">
                ({DISPUTE_REASON_MIN_LENGTH}–{DISPUTE_REASON_MAX_LENGTH} chars)
              </span>
            </label>
            <textarea
              id="dispute-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={5}
              maxLength={DISPUTE_REASON_MAX_LENGTH}
              placeholder="What's wrong with this downvote? Be specific — voters need facts, not feelings."
              aria-describedby="dispute-reason-note"
              className="bcc-panel w-full resize-y border-bcc-input-border bg-bcc-input-bg p-3 font-serif text-bcc-text outline-none placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent"
            />
            <p id="dispute-reason-note" className="mt-2 font-serif text-sm text-bcc-text-secondary">
              Members who vote can read this and open your link. Don&apos;t name the person who gave the downvote.
            </p>
            <div className="bcc-mono mt-1 flex items-center justify-between text-[10px] tracking-[0.18em]">
              <span
                className={
                  reasonTooShort
                    ? "text-bcc-text"
                    : "text-bcc-text-secondary"
                }
              >
                {reasonTooShort
                  ? `${DISPUTE_REASON_MIN_LENGTH - reasonLength} more characters`
                  : "READY"}
              </span>
              <span
                className={
                  // `reasonTooLong` tests the UNTRIMMED length while the
                  // counter displays the trimmed one, so it stays an outer
                  // guard rather than being folded into the helper — passing
                  // the trimmed value would quietly move the top rung.
                  reasonTooLong
                    ? "text-bcc-text-error"
                    : counterToneClass(
                        reasonLength,
                        DISPUTE_REASON_MAX_LENGTH,
                        DISPUTE_REASON_MAX_LENGTH - 100,
                      )
                }
              >
                {reasonLength}/{DISPUTE_REASON_MAX_LENGTH}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="dispute-evidence"
              className="bcc-mono mb-2 block text-bcc-text-secondary"
            >
              EVIDENCE URL //
              <span className="ml-2 text-bcc-text-secondary">(optional)</span>
            </label>
            <input
              id="dispute-evidence"
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://… link a tx, screenshot, or document voters should see"
              className="bcc-panel w-full border-bcc-input-border bg-bcc-input-bg p-3 font-serif text-bcc-text outline-none placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent"
              maxLength={2083}
            />
          </div>

          {error !== null && (
            <p role="alert" className="bcc-mono text-bcc-text-error">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={requestClose}
              disabled={submit.isPending}
              className={`${BUTTON_ROLE.quiet} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              aria-disabled={!canSubmit}
              className={buttonRoleClass("primary", !canSubmit)}
            >
              {submit.isPending ? "FILING…" : "OPEN DISPUTE"}
            </button>
          </div>
        </form>
      )}
      {question}
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────
// VoteOption — one row in the picker. Uses radio semantics for the
// selection (single choice). already_disputed votes are disabled and
// labelled so the owner sees why they can't pick that one.
// ─────────────────────────────────────────────────────────────────────

function VoteOption({
  vote,
  selected,
  disabled,
  onSelect,
}: {
  vote: DisputableVote;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      onClick={onSelect}
      disabled={disabled}
      className={
        "bcc-panel w-full p-3 text-left transition " +
        (selected
          ? "border-bcc-accent bg-bcc-accent-subtle"
          : disabled
            ? "cursor-not-allowed opacity-50"
            : "hover:border-bcc-border-strong")
      }
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="bcc-stencil text-bcc-text">{vote.voter_name}</span>
        <span className="bcc-mono text-bcc-text-secondary">
          weight {vote.weight.toFixed(2)}
          {disabled && " · ALREADY DISPUTED"}
        </span>
      </div>
      {vote.reason !== "" && (
        <p className="mt-1 font-serif italic text-bcc-text-secondary">
          &ldquo;{vote.reason}&rdquo;
        </p>
      )}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Error humanizer — typed mapping per §L2. Surfaces the controller's
// known error codes verbatim where they're already user-friendly,
// translates the rest to action-oriented copy.
// ─────────────────────────────────────────────────────────────────────

function votesErrorCopy(err: unknown): string {
  // §γ — copy is keyed on err.code; never render err.message.
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to see these votes.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "Votes are temporarily unavailable. Try again shortly.",
    },
    "Couldn't load the votes. Try again in a moment.",
  );
}

function humanizeError(err: unknown): string {
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in first.",
      not_page_owner: "You can only dispute a downvote on your own page or your own profile.",
      upvote_not_disputable: "Only downvotes can be disputed.",
      already_disputed: "This vote already has an active dispute.",
      dispute_limit_reached:
        "This page or profile has reached its dispute limit. Please try again later.",
      reporter_limit_reached:
        "You have too many open disputes. Wait for one to resolve before filing another.",
      vote_no_longer_active:
        "That vote was removed before the dispute landed. Refresh and pick another.",
      dispute_subsystem_unhealthy:
        "Dispute filing is temporarily unavailable. Our team has been notified.",
      db_transient: "Connection blip — please try again.",
      bcc_rate_limited: "Too many dispute attempts — wait a moment.",
    },
    "Couldn't file the dispute. Try again.",
  );
}