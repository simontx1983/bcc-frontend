"use client";

/**
 * DisputeDetail: /disputes/[id], one dispute for everybody who may open it.
 *
 * Everything comes from one read, GET /disputes/{id}/vote: the text (`case`,
 * null for a viewer who may not read it), the viewer's own vote and, once
 * staff have decided, the result.
 *
 * That read answers "not found" for two disputes their owner still has in
 * their list: an old one members never voted on, and one about a page that is
 * no longer open to the owner. So on "not found", and only then, the page
 * looks in the viewer's own list and shows what stands there.
 */

import type { ReactNode } from "react";

import { useDisputeVote, useMyDisputes } from "@/hooks/useDisputes";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { humanizeCode, isCode, isPermissionDenial } from "@/lib/api/errors";
import type { Dispute, DisputeVoteViewerState } from "@/lib/api/types";

import { BallotCard } from "./BallotCard";
import { CaseBody } from "./CaseBody";
import { CaseFileChrome, CaseFileError, CaseFileMissing, CaseFileSkeleton } from "./CaseFileChrome";
import { CaseHeader } from "./CaseHeader";
import { disputeState, voteState } from "./disputeState";
import { VoteResultBreakdown } from "./VoteResultBreakdown";

export function DisputeDetail({ id }: { id: number }) {
  return (
    <CaseFileChrome id={id}>
      <DisputeContent id={id} />
    </CaseFileChrome>
  );
}

function DisputeContent({ id }: { id: number }) {
  const vote = useDisputeVote(id);
  // The server's latest answer, so it also counts on a refresh.
  const notFound = vote.isError && isCode(vote.error, "bcc_dispute_vote_not_found");
  const mine = useMyDisputes({ enabled: notFound });
  const query = notFound ? mine : vote;

  if (query.isPending) return <CaseFileSkeleton />;

  const failure = humanizeCode(
    query.error,
    {
      bcc_unauthorized: "Sign in to see this dispute.",
      bcc_rate_limited: "Loading too fast. Give it a moment and try again.",
    },
    "Couldn't load this dispute. Try again.",
  );
  const retry = () => void query.refetch();

  // Only a first load that failed, or a refresh the server refused, replaces
  // the dispute. After any other failure it stays, under the message.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return <CaseFileError message={failure} onRetry={retry} />;
  }
  const notice = query.isRefetchError ? <LoadFailure message={failure} onRetry={retry} /> : null;

  if (notFound) {
    const filed = mine.data?.find((dispute) => dispute.id === id);
    if (filed !== undefined) return <>{notice}<FiledDispute dispute={filed} /></>;
    return notice ?? <CaseFileMissing />;
  }
  if (vote.data === undefined) return <CaseFileSkeleton />;
  return (
    <>
      {notice}
      <DisputeWithVote vote={vote.data} onRetry={retry} />
    </>
  );
}

function DisputeWithVote({ vote, onRetry }: { vote: DisputeVoteViewerState; onRetry: () => void }) {
  const state = voteState(vote);
  return (
    <>
      <CaseHeader
        id={vote.dispute_id}
        page={vote.case?.page ?? null}
        state={state}
        dates={{ filed: vote.case?.filed_at ?? null, openUntil: vote.expires_at, ended: vote.closed_at }}
      />
      <Columns
        text={vote.case !== null && <CaseBody text={vote.case} />}
        box={
          state === "reviewing" ? (
            <BallotCard state={vote} onRetry={onRetry} />
          ) : (
            <VoteResultBreakdown vote={vote} state={state} onRetry={onRetry} />
          )
        }
      />
    </>
  );
}

/** From the owner's own list: what it holds, and no vote box. */
function FiledDispute({ dispute }: { dispute: Dispute }) {
  const page = { kind: null, title: dispute.page_title, url: null };
  return (
    <>
      <CaseHeader id={dispute.id} page={page} state={disputeState(dispute)} dates={{ filed: dispute.created_at }} />
      <CaseBody
        own
        text={{
          page,
          reason: dispute.reason,
          evidence_url: dispute.evidence_url !== "" ? dispute.evidence_url : null,
          filed_at: dispute.created_at,
        }}
      />
    </>
  );
}

/**
 * The text, and the box beside it where the page is wide enough for both; the
 * side bars decide that, not the window. Under it on a narrow page.
 */
function Columns({ text, box }: { text: ReactNode; box: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start gap-8">
      {text !== false && <div className="min-w-0 flex-[1_1_19rem]">{text}</div>}
      <aside className="sticky top-24 min-w-0 flex-[1_1_17rem]">{box}</aside>
    </div>
  );
}
