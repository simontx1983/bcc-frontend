"use client";

/**
 * DisputeDetail — full-page case-file surface for /disputes/[id].
 *
 * Mounted at /disputes/{id} after the server route validates the param.
 * No detail endpoint exists; we resolve the row by id from the
 * /disputes/mine query cache. When the query succeeds but doesn't hold
 * the id, we render a "case not found" state — that lets a stale
 * deeplink land gracefully without a network 404 shape we don't have a
 * handler for.
 *
 * The community-vote surface (Rank Phase 6) rides GET /disputes/{id}/vote:
 *   - while the vote is OPEN, the aside shows the viewer's own ballot
 *     (cast / change / withdraw) and nothing else — C10: tallies stay
 *     sealed until the vote closes;
 *   - once CLOSED but not decided by staff, the aside says so and shows
 *     no result;
 *   - once DECIDED, the aside shows <VoteResultBreakdown> (staff's
 *     decision + counted voters + the weighted uphold/reject bar).
 *
 * OLD-BACKEND TOLERANCE: production may still run the panel-era backend
 * where the vote route 404s. useDisputeVote surfaces that as undefined
 * data and the aside renders NOTHING — never fabricate viewer state.
 *
 * Phase 3.3 split: this file keeps the cache-resolution shell + the
 * CaseFile composition; the panels live in sibling modules
 * (CaseFileChrome / CaseHeader / CaseBody / VoteResultBreakdown).
 */

import { useId, useState } from "react";

import {
  useCastDisputeVote,
  useDisputeVote,
  useMyDisputes,
  useWithdrawDisputeVote,
} from "@/hooks/useDisputes";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DisabledReason } from "@/components/ui/DisabledReason";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { humanizeCode, isCode, isPermissionDenial } from "@/lib/api/errors";
import {
  BccApiError,
  type Dispute,
  type DisputeVoteChoice,
  type DisputeVoteViewerState,
} from "@/lib/api/types";
import { minimumPoints, pointsNeeded, readGate, type PointsSource } from "@/lib/points-gate";

import { CaseBody } from "./CaseBody";
import {
  CaseFileChrome,
  CaseFileError,
  CaseFileMissing,
  CaseFileSkeleton,
} from "./CaseFileChrome";
import { formatAbsoluteUTC } from "./caseFileFormat";
import { CaseHeader } from "./CaseHeader";
import { disputeState } from "./disputeState";
import { VoteResultBreakdown } from "./VoteResultBreakdown";

interface DisputeDetailProps {
  id: number;
}

export function DisputeDetail({ id }: DisputeDetailProps) {
  const myDisputes = useMyDisputes();
  const voteState = useDisputeVote(id);

  const dispute = myDisputes.data?.find((d) => d.id === id) ?? null;

  if (myDisputes.isPending) {
    return <CaseFileChrome>{<CaseFileSkeleton />}</CaseFileChrome>;
  }

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    myDisputes.error,
    {
      bcc_unauthorized: "Sign in to view this case.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "This case is temporarily unavailable. Try again shortly.",
    },
    "Couldn't load this case.",
  );

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the case file. Casting or withdrawing a ballot invalidates
  // this query, so a blanket `isError` meant one failed refetch swapped
  // the case — ballot and all — for an error mid-vote.
  if (
    myDisputes.isLoadingError ||
    (myDisputes.isRefetchError && isPermissionDenial(myDisputes.error))
  ) {
    return (
      <CaseFileChrome>
        <CaseFileError message={failureCopy} />
      </CaseFileChrome>
    );
  }

  // A failed REFRESH keeps the case file; the recovery sits above it.
  const notice = myDisputes.isRefetchError ? (
    <div className="mt-10">
      <LoadFailure message={failureCopy} onRetry={() => void myDisputes.refetch()} />
    </div>
  ) : null;

  if (dispute === null) {
    return (
      <CaseFileChrome>
        {notice}
        <CaseFileMissing id={id} />
      </CaseFileChrome>
    );
  }

  return (
    <CaseFileChrome caseNumber={dispute.id}>
      {notice}
      <CaseFile dispute={dispute} voteState={voteState.data} />
    </CaseFileChrome>
  );
}

// ─────────────────────────────────────────────────────────────────────
// CaseFile — the populated case-file surface. Composition:
//   • Header block (CASE №id + status pill + page title quote + meta)
//     overlaid with a diagonal verdict stamp when resolved.
//   • Two-column body (md+):
//       LEFT  — the reason, evidence, chain-of-custody timeline.
//       RIGHT — the community-vote aside: the viewer's own ballot while
//               the vote is open, a note while staff decide, the result
//               after. Empty when no viewer state exists (old backend).
// ─────────────────────────────────────────────────────────────────────

function CaseFile({
  dispute,
  voteState,
}: {
  dispute: Dispute;
  voteState: DisputeVoteViewerState | undefined;
}) {
  const state = disputeState(dispute, voteState);

  return (
    <article className="mt-10">
      <CaseHeader dispute={dispute} state={state} />

      <div className="mt-12 grid gap-10 md:grid-cols-[1fr_minmax(320px,400px)] md:gap-12">
        <CaseBody dispute={dispute} state={state} />

        <aside className="flex flex-col gap-8 md:sticky md:top-24 md:self-start">
          {state === "awaiting_staff" && <WaitingForStaff />}
          {state === "reviewing" && voteState?.status === "open" && (
            <BallotCard disputeId={dispute.id} state={voteState} />
          )}
          {state !== "awaiting_staff" && voteState?.status === "closed" && (
            <VoteResultBreakdown state={voteState} gone={state === "closed"} />
          )}
        </aside>
      </div>
    </article>
  );
}

/** Voting has ended. No result and no count until staff have decided. */
function WaitingForStaff() {
  return (
    <section aria-label="Waiting for staff" className="border-2 border-bcc-border p-6">
      <p className="bcc-mono text-bcc-text-secondary">THE VOTE //</p>
      <p className="mt-3 font-serif leading-relaxed text-bcc-text">
        Voting has ended. BCC staff confirm the result. You&rsquo;ll see it here when they have
        decided.
      </p>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// BallotCard — the viewer's own ballot while the community vote is
// open. Shows the viewer's choice + effective weight, cast controls
// when no ballot exists, change/withdraw controls when the server says
// so (can_change / can_withdraw). Eligibility lives entirely on the
// server: `can_vote` says it before a click, and a deny comes back as
// bcc_dispute_vote_forbidden with the same machine reasons, which we map to
// copy. A member who may not vote sees the buttons locked with the reason.
// Withdrawing never needs `can_vote`.
//
// C10: no running totals anywhere on this card; its last line says so.
// ─────────────────────────────────────────────────────────────────────

function BallotCard({
  disputeId,
  state,
}: {
  disputeId: number;
  state: DisputeVoteViewerState;
}) {
  const cast = useCastDisputeVote();
  const withdraw = useWithdrawDisputeVote();
  const [error, setError] = useState<string | null>(null);
  // Changing or withdrawing an existing ballot spends something the
  // engine rations (the recast budget; the 24h cooldown), so both go
  // through a ConfirmDialog. A first cast does not.
  const [confirming, setConfirming] = useState<BallotConfirm | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const { my_choice, my_effective_weight, can_change, can_withdraw, can_vote } =
    state.viewer;
  const gate = readGate(can_vote);
  const locked = gate.state === "locked";
  const gateNote = locked
    ? (ballotReasonCopy(gate.reason, can_vote, my_choice !== null) ?? NOT_ELIGIBLE)
    : gate.state === "unchecked"
      ? "We couldn't check whether you can vote. You can still try."
      : null;
  const gateNoteId = useId();
  // The points are read again when the votes are counted.
  const needed = locked && my_choice === null ? null : minimumPoints(can_vote);
  const busy = cast.isPending || withdraw.isPending;

  const openConfirm = (next: BallotConfirm): void => {
    setError(null);
    setConfirmError(null);
    setConfirming(next);
  };

  const closeConfirm = (): void => {
    setConfirming(null);
    setConfirmError(null);
  };

  const handleCast = (choice: DisputeVoteChoice): void => {
    if (busy) return;
    if (my_choice !== null) {
      openConfirm({ kind: "recast", from: my_choice, to: choice });
      return;
    }
    setError(null);
    cast.mutate(
      { disputeId, request: { choice } },
      { onError: (err) => setError(humanizeBallotError(err, false)) },
    );
  };

  const handleWithdraw = (): void => {
    if (busy) return;
    openConfirm({ kind: "withdraw" });
  };

  const handleConfirm = (): void => {
    if (confirming === null) return;
    setConfirmError(null);
    const callbacks = {
      onSuccess: closeConfirm,
      onError: (err: unknown) => setConfirmError(humanizeBallotError(err, true)),
    };
    if (confirming.kind === "recast") {
      cast.mutate({ disputeId, request: { choice: confirming.to } }, callbacks);
    } else {
      withdraw.mutate({ disputeId }, callbacks);
    }
  };

  const showCastControls = my_choice === null || can_change;

  return (
    <section
      aria-label="Your ballot"
      className="border-2 border-bcc-border p-6"
    >
      <p className="bcc-mono text-bcc-text-secondary">YOUR BALLOT //</p>

      {my_choice === null ? (
        !locked && (
          <p className="mt-3 font-serif leading-relaxed text-bcc-text">
            Weigh the reason and the evidence, then make the call.
          </p>
        )
      ) : (
        <p className="bcc-stencil mt-3 text-2xl text-bcc-text">
          {CHOICE_LABEL[my_choice]}
          {my_effective_weight !== null && (
            <span className="bcc-mono ml-3 align-middle text-[12px] tracking-[0.18em] text-bcc-text-secondary">
              WEIGHT {my_effective_weight.toFixed(2)}
            </span>
          )}
        </p>
      )}

      {showCastControls && (
        <div className="mt-5 flex flex-col gap-2">
          <ChoiceButton
            label="UPHOLD THE DISPUTE"
            active={my_choice === "uphold"}
            locked={locked}
            disabled={busy || locked || my_choice === "uphold"}
            describedBy={gateNote !== null ? gateNoteId : undefined}
            onClick={() => handleCast("uphold")}
          />
          <ChoiceButton
            label="REJECT THE DISPUTE"
            active={my_choice === "reject"}
            locked={locked}
            disabled={busy || locked || my_choice === "reject"}
            describedBy={gateNote !== null ? gateNoteId : undefined}
            onClick={() => handleCast("reject")}
          />
          {gateNote !== null && <DisabledReason id={gateNoteId}>{gateNote}</DisabledReason>}
        </div>
      )}

      {can_withdraw && (
        <button
          type="button"
          onClick={handleWithdraw}
          disabled={busy}
          className="bcc-mono mt-3 text-bcc-text-secondary underline underline-offset-4 transition hover:text-bcc-text-safety disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
        >
          {withdraw.isPending ? "WITHDRAWING…" : "WITHDRAW BALLOT"}
        </button>
      )}

      {error !== null && (
        <p role="alert" className="bcc-mono mt-4 text-bcc-text-error">
          {error}
        </p>
      )}

      <p className="mt-5 border-t border-dashed border-bcc-border pt-4 font-serif text-sm leading-relaxed text-bcc-text-secondary">
        {needed !== null && <>Your vote only counts if you have at least {needed} earned on BCC when voting ends. </>}
        The count stays hidden until BCC staff have decided. Voting ends by{" "}
        {formatAbsoluteUTC(state.expires_at)} at the latest.
      </p>

      {confirming !== null && (
        <ConfirmDialog
          {...ballotConfirmCopy(confirming)}
          retryLabel="TRY AGAIN"
          errorMessage={confirmError}
          pending={busy}
          onConfirm={handleConfirm}
          onCancel={closeConfirm}
        />
      )}
    </section>
  );
}

type BallotConfirm =
  | { kind: "recast"; from: DisputeVoteChoice; to: DisputeVoteChoice }
  | { kind: "withdraw" };

/**
 * The view-model carries no remaining-recast count (`DisputeVoteViewer`
 * exposes only `can_change`), so the recast copy states the limit
 * without a number rather than inventing one.
 */
function ballotConfirmCopy(c: BallotConfirm): {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
} {
  if (c.kind === "recast") {
    return {
      title: "Change your vote?",
      body: `Your ballot changes from ${CHOICE_LABEL[c.from]} to ${CHOICE_LABEL[c.to]}. You can only change your vote a limited number of times.`,
      confirmLabel: "CHANGE VOTE",
      cancelLabel: "KEEP MY VOTE",
    };
  }
  return {
    title: "Withdraw your ballot?",
    body: "Withdrawing removes your vote. You'll have to wait 24 hours before you can vote on this dispute again.",
    confirmLabel: "WITHDRAW",
    cancelLabel: "KEEP MY VOTE",
  };
}

const CHOICE_LABEL: Record<DisputeVoteChoice, string> = {
  uphold: "UPHOLD",
  reject: "REJECT",
};

function ChoiceButton({
  label,
  active,
  locked,
  disabled,
  describedBy,
  onClick,
}: {
  label: string;
  active: boolean;
  /** May not vote: readable for as long as that lasts, not dimmed like a busy button. */
  locked: boolean;
  disabled: boolean;
  describedBy: string | undefined;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-describedby={describedBy}
      className={
        "bcc-stencil border px-4 py-2.5 text-left text-[12px] tracking-[0.2em] transition motion-reduce:transition-none " +
        (active
          ? "border-safety text-bcc-text-safety"
          : locked
            ? "cursor-not-allowed border-dashed border-bcc-border-strong text-bcc-text-secondary"
            : disabled
              ? "cursor-not-allowed border-bcc-border text-bcc-text-muted"
              : "border-bcc-border text-bcc-text hover:border-safety hover:text-bcc-text-safety")
      }
    >
      {label}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Ballot error humanizer — §γ: branch on err.code (and the documented
// machine `data.reason` of bcc_dispute_vote_forbidden), never on
// err.message. Copy is authored here, not echoed from the server.
// ─────────────────────────────────────────────────────────────────────

const FORBIDDEN_REASON_COPY: Record<string, string> = {
  not_authenticated: "Sign in to vote on disputes.",
  suspended: "Suspended accounts can't vote on disputes.",
  rank_required: "Reach Apprentice rank to vote on disputes.",
  tier_required: "Reach Neutral standing to vote on disputes.",
  // Only the member who filed a dispute can open its page.
  party_to_dispute:
    "This is your dispute, so you can't vote on it. Other members vote, and BCC staff confirm the result.",
  party_check_unavailable: "This dispute isn't accepting votes right now.",
  fraud_blocked: "Voting is temporarily unavailable for this account.",
  dispute_resolved: "Voting on this dispute has ended.",
  poll_closed: "Voting on this dispute has ended.",
};

const NOT_ELIGIBLE = "You're not eligible to vote on this dispute.";

/** The line for a reason, before a click and after one. Null for a reason without words. */
function ballotReasonCopy(
  reason: unknown,
  source: PointsSource | null | undefined,
  hasVoted: boolean,
): string | null {
  if (reason === "points_required") {
    const goal = hasVoted ? "change your vote" : "vote on disputes";
    return pointsNeeded((points) => `You need ${points} earned on BCC to ${goal}.`, source);
  }
  return typeof reason === "string" ? (FORBIDDEN_REASON_COPY[reason] ?? null) : null;
}

function humanizeBallotError(err: unknown, hasVoted: boolean): string {
  if (isCode(err, "bcc_dispute_vote_forbidden") && err instanceof BccApiError) {
    return ballotReasonCopy(err.data?.["reason"], err.data, hasVoted) ?? NOT_ELIGIBLE;
  }
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to vote on disputes.",
      bcc_dispute_vote_recast_exhausted:
        "You've used all your ballot changes on this dispute.",
      bcc_dispute_vote_cooldown:
        "You withdrew recently — ballots reopen after a 24-hour cooldown.",
      bcc_dispute_vote_not_found:
        "No active ballot to act on. Refresh and try again.",
      bcc_dispute_vote_closed:
        "Voting ended before your vote was saved.",
      bcc_unavailable: "We couldn't check this right now. Please try again.",
      rate_limited: "Too fast — wait a few seconds and try again.",
      bcc_rate_limited: "Too fast — wait a few seconds and try again.",
    },
    "Couldn't record your ballot. Try again.",
  );
}
