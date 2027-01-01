"use client";

/**
 * BallotCard: the vote box of an open dispute, for every viewer.
 *
 * The server decides who may vote (`can_vote`), when a vote can be changed or
 * taken back (`next_action_at`) and how often (`changes_left`); this only says
 * it. A member who may not vote reads why, and has no buttons, because they
 * don't get the text either. A member who has voted and may no longer change
 * the vote sees the button locked, with the reason. Taking a vote back never
 * needs `can_vote`.
 *
 * No running count anywhere on this card.
 */

import { useEffect, useId, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DisabledReason } from "@/components/ui/DisabledReason";
import { BUTTON_GATED, BUTTON_ROLE, BUTTON_SIZE } from "@/components/ui/button-roles";
import { useCastDisputeVote, useWithdrawDisputeVote, VOTE_UNCLEAR } from "@/hooks/useDisputes";
import { humanizeCode, isCode } from "@/lib/api/errors";
import { BccApiError, type DisputeVoteChoice, type DisputeVoteViewerState } from "@/lib/api/types";
import { formatAbsoluteDateTime } from "@/lib/format";
import { minimumPoints, readGate } from "@/lib/points-gate";

import { ballotReasonCopy, NOT_ELIGIBLE, StandingLink } from "./ballot-reasons";
import { CHOICE_COPY } from "./dispute-copy";

/** The role's look at the box's full width; both answers weigh the same. */
const WIDE = "min-w-full";

export function BallotCard({ state, onRetry }: { state: DisputeVoteViewerState; onRetry: () => void }) {
  const disputeId = state.dispute_id;
  const { my_choice, can_change, can_withdraw, changes_left, next_action_at, can_vote } = state.viewer;
  const cast = useCastDisputeVote();
  const withdraw = useWithdrawDisputeVote();
  const busy = cast.isPending || withdraw.isPending;

  const [error, setError] = useState<string | null>(null);
  // Changing a vote and taking it back use something up, so both ask first.
  // A first vote does not.
  const [confirming, setConfirming] = useState<Confirm | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [tookBack, setTookBack] = useState(false);

  // The button that was pressed is gone after a vote. The focus goes to the
  // line that says what happened, once that line is there.
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [saved, setSaved] = useState<{ choice: DisputeVoteChoice | null } | null>(null);
  useEffect(() => {
    if (saved === null || confirming !== null || my_choice !== saved.choice) return;
    statusRef.current?.focus();
    setSaved(null);
  }, [saved, confirming, my_choice]);

  const noteId = useId();
  const gate = readGate(can_vote);
  const voted = my_choice !== null;
  const downvoteGone = state.case !== null && state.case.downvote === null;
  const reason =
    gate.state === "locked"
      ? (ballotReasonCopy(gate.reason, can_vote, voted) ?? NOT_ELIGIBLE)
      : gate.state === "unchecked"
        ? voted
          ? "We couldn't check whether you can vote. You can still try."
          : "We couldn't check whether you can vote."
        : null;
  const mayVote = gate.state !== "locked" && !downvoteGone && changes_left > 0;
  const asks = !voted && gate.state === "open" && mayVote;
  const points = minimumPoints(can_vote);

  const send = (choice: DisputeVoteChoice | null, onError: (message: string) => void) => {
    const callbacks = {
      onSuccess: () => {
        setConfirming(null);
        setTookBack(choice === null);
        setSaved({ choice });
      },
      onError: (err: unknown) => onError(ballotErrorCopy(err, voted, choice)),
    };
    if (choice === null) withdraw.mutate({ disputeId }, callbacks);
    else cast.mutate({ disputeId, request: { choice } }, callbacks);
  };

  const ask = (next: Confirm) => {
    setError(null);
    setConfirmError(null);
    setConfirming(next);
  };

  return (
    <section aria-label="Your vote" className="bcc-panel p-6">
      <p className="bcc-mono text-bcc-text-secondary">YOUR VOTE</p>

      {(voted || tookBack) && (
        <p ref={statusRef} tabIndex={-1} className="mt-3 font-serif text-lg text-bcc-text outline-none">
          {voted ? (
            <>You voted: {CHOICE_COPY[my_choice]}.</>
          ) : (
            <>You took your vote back.{asks && " You can vote again."}</>
          )}
        </p>
      )}

      {!voted && (
        <>
          {asks ? (
            <>
              <p className="mt-3 font-serif text-lg text-bcc-text">Was the downvote unfair?</p>
              <div className="mt-4 flex flex-col gap-2">
                {(["uphold", "reject"] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      send(choice, setError);
                    }}
                    className={`${BUTTON_ROLE.quiet} ${WIDE} text-bcc-text`}
                  >
                    {CHOICE_COPY[choice]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-3 font-serif leading-relaxed text-bcc-text">
              {reason ??
                (downvoteGone
                  ? "This downvote is no longer there, so there's nothing to vote on."
                  : "You've used both changes, so you can't vote again on this dispute.")}
            </p>
          )}
          {gate.state === "locked" && <StandingLink reason={gate.reason} />}
          {gate.state === "unchecked" && (
            <button type="button" onClick={onRetry} className={`${BUTTON_ROLE.quiet} mt-4`}>
              Try again
            </button>
          )}
        </>
      )}

      {voted && (
        <div className="mt-3 flex flex-col gap-3 font-serif leading-relaxed text-bcc-text-secondary">
          {next_action_at !== null && (
            <p>
              You can {mayVote ? "change your vote or take it back" : "take your vote back"} from{" "}
              {formatAbsoluteDateTime(next_action_at)}.
            </p>
          )}
          {downvoteGone && <p>This downvote is no longer there.</p>}
          {changes_left === 0 && can_withdraw && <p>{LAST_WORD}</p>}
          {can_change && !downvoteGone && (
            <div>
              <button
                type="button"
                disabled={busy || gate.state === "locked"}
                aria-describedby={reason !== null ? noteId : undefined}
                onClick={() => ask({ kind: "change", from: my_choice, to: my_choice === "uphold" ? "reject" : "uphold" })}
                className={`${gate.state === "locked" ? `${BUTTON_SIZE} ${BUTTON_GATED}` : BUTTON_ROLE.quiet} ${WIDE}`}
              >
                Change my vote
              </button>
              {reason !== null && <DisabledReason id={noteId}>{reason}</DisabledReason>}
            </div>
          )}
          {can_withdraw && (
            <button
              type="button"
              disabled={busy}
              onClick={() => ask({ kind: "takeBack" })}
              className={`${BUTTON_ROLE.quiet} ${WIDE}`}
            >
              Take it back
            </button>
          )}
          {reason !== null && !can_change && <p>{reason}</p>}
        </div>
      )}

      {error !== null && error !== reason && (
        <p role="alert" className="bcc-mono mt-4 text-bcc-text-error">
          {error}
        </p>
      )}

      {(asks || voted) && (
        <div className="mt-5 flex flex-col gap-2 border-t border-dashed border-bcc-border pt-4 font-serif text-sm leading-relaxed text-bcc-text-secondary">
          {points !== null && (
            // The points are read again when the votes are counted.
            <p>Your vote only counts if you have at least {points} earned on BCC when voting ends.</p>
          )}
          <p>You&rsquo;ll see the result once BCC staff have decided. Other members don&rsquo;t see how you voted.</p>
          {asks && (
            <p>
              {changes_left === 1
                ? "If you vote again, that uses your last change."
                : "You can change your vote twice, once every 24 hours. Voting again after you took it back counts as a change."}
            </p>
          )}
        </div>
      )}

      {confirming !== null && (
        <ConfirmDialog
          {...confirmCopy(confirming, changes_left, mayVote)}
          cancelLabel="Keep my vote"
          // Whoever is told to reload isn't also told to try again.
          {...(isUnclear(confirmError) ? {} : { retryLabel: "Try again" })}
          errorMessage={confirmError}
          pending={busy}
          onConfirm={() => {
            setConfirmError(null);
            send(confirming.kind === "change" ? confirming.to : null, setConfirmError);
          }}
          onCancel={() => setConfirming(null)}
        />
      )}
    </section>
  );
}

const LAST_WORD =
  "You've used both changes. If you take your vote back now, you can't vote again on this dispute.";

type Confirm = { kind: "change"; from: DisputeVoteChoice; to: DisputeVoteChoice } | { kind: "takeBack" };

function confirmCopy(c: Confirm, changesLeft: number, mayVote: boolean): { title: string; body: string; confirmLabel: string } {
  if (c.kind === "change") {
    return {
      title: "Change your vote?",
      body:
        `Change your vote from "${CHOICE_COPY[c.from]}" to "${CHOICE_COPY[c.to]}"? ` +
        (changesLeft === 1 ? "This is your last change." : "You can change it again after 24 hours."),
      confirmLabel: "Change my vote",
    };
  }
  return {
    title: "Take your vote back?",
    body:
      "Take your vote back? It won't count. " +
      (mayVote
        ? `You can vote again, but that uses ${changesLeft === 1 ? "your last change" : "one of your two changes"}.`
        : changesLeft === 0
          ? "You've used both changes, so you can't vote again on this dispute."
          : "You can't vote again right now."),
    confirmLabel: "Take it back",
  };
}

const UNCLEAR = {
  vote: "We couldn't check whether your vote was saved. Reload the page to see.",
  takeBack: "We couldn't check whether your vote was taken back. Reload the page to see.",
};
const isUnclear = (message: string | null) => message === UNCLEAR.vote || message === UNCLEAR.takeBack;

// Branch on the code and the documented reason, never on err.message.
function ballotErrorCopy(err: unknown, voted: boolean, choice: DisputeVoteChoice | null): string {
  if (isCode(err, "bcc_dispute_vote_forbidden") && err instanceof BccApiError) {
    return ballotReasonCopy(err.data?.["reason"], err.data, voted) ?? NOT_ELIGIBLE;
  }
  const tooFast = "Too fast. Wait a few seconds and try again.";
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to vote on disputes.",
      bcc_dispute_vote_recast_exhausted: "You've used both changes on this dispute.",
      bcc_dispute_vote_cooldown: "You can change or take back your vote once every 24 hours.",
      bcc_dispute_vote_not_found:
        choice === null ? "There's no vote to take back." : "This dispute doesn't exist, or you can't open it.",
      bcc_dispute_vote_closed: "Voting ended before your vote was saved.",
      [VOTE_UNCLEAR]: choice === null ? UNCLEAR.takeBack : UNCLEAR.vote,
      bcc_unavailable: "We couldn't check this right now. Please try again.",
      rate_limited: tooFast,
      bcc_rate_limited: tooFast,
    },
    choice === null ? "Your vote wasn't taken back. Try again." : "Your vote wasn't saved. Try again.",
  );
}
