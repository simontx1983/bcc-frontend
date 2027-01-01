/**
 * VoteResultBreakdown: the box beside a dispute once voting has ended. What
 * staff decided and, apart from it, the members' vote: the two can differ.
 *
 * It shows only what the server sent. A viewer who gets no result reads that
 * voting has ended, and nothing about how it went.
 */

import { LoadFailure } from "@/components/ui/LoadFailure";
import type { DisputeVoteTally, DisputeVoteViewerState } from "@/lib/api/types";

import { CHOICE_COPY, RESULT_COPY, VOTING_ENDED } from "./dispute-copy";
import type { DisputeState } from "./disputeState";

export function VoteResultBreakdown({
  vote,
  state,
  onRetry,
}: {
  vote: DisputeVoteViewerState;
  state: DisputeState;
  onRetry: () => void;
}) {
  const result = RESULT_COPY[state];
  const myChoice = vote.viewer.my_choice;
  // Who may read the dispute after the vote also gets its result.
  const getsResult = vote.case !== null;

  return (
    <section aria-label="Result of the dispute" className="bcc-panel p-6">
      <p className="bcc-mono text-bcc-text-secondary">RESULT</p>

      {result !== undefined ? (
        <p className="mt-3 font-serif text-lg text-bcc-text">{result}</p>
      ) : state === "awaiting_staff" && getsResult ? (
        <p className="mt-3 font-serif text-lg text-bcc-text">
          Voting has ended. BCC staff confirm the result. You&rsquo;ll see it here when they have decided.
        </p>
      ) : (
        <p className="mt-3 font-serif text-lg text-bcc-text">{VOTING_ENDED}</p>
      )}

      {myChoice !== null && (
        <p className="mt-2 font-serif text-bcc-text-secondary">You voted: {CHOICE_COPY[myChoice]}.</p>
      )}

      {/* A member who voted gets the result: without one, it couldn't be read. */}
      {state === "ended" && vote.status === "closed" && myChoice !== null && (
        <LoadFailure message="Couldn't load the result. Try again." onRetry={onRetry} />
      )}

      {vote.outcome != null && (
        <div className="mt-5 border-t border-dashed border-bcc-border pt-4 font-serif text-sm leading-relaxed text-bcc-text-secondary">
          {/* No count, or null: both mean the same. */}
          {vote.tally == null ? (
            <p>Too few votes counted to show the numbers.</p>
          ) : (
            <Tally tally={vote.tally} />
          )}
          <p className="mt-2">Members vote, then BCC staff make the final decision.</p>
        </div>
      )}
    </section>
  );
}

function Tally({ tally }: { tally: DisputeVoteTally }) {
  const total = tally.weight_uphold + tally.weight_reject;
  const yes = total > 0 ? Math.round((tally.weight_uphold / total) * 100) : null;
  return (
    <>
      <p className="text-base text-bcc-text">
        {tally.counted_voters} {tally.counted_voters === 1 ? "vote" : "votes"} counted.
        {yes !== null && ` Yes ${yes}%, no ${100 - yes}%.`}
      </p>
      {yes !== null && (
        <>
          <div aria-hidden className="mt-2 flex h-3 w-full overflow-hidden border border-bcc-border">
            <span style={{ width: `${yes}%`, background: "var(--verified)" }} />
            <span style={{ width: `${100 - yes}%`, background: "var(--safety)" }} />
          </div>
          <p className="mt-2">Votes from members with a higher rank and standing count more.</p>
        </>
      )}
    </>
  );
}
