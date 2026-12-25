"use client";

/**
 * OpenDisputesList: the disputes this member may vote on, and the ended votes
 * they took part in. One request holds both (GET /disputes/open).
 *
 * A member who may not vote reads why in place of the first list. No row says
 * who gave the downvote, who has voted or how a vote stands.
 */

import type { Route } from "next";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDisputeRoom } from "@/hooks/useDisputes";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { EndedDisputeItem, OpenDisputeItem } from "@/lib/api/types";
import { dedupeById } from "@/lib/pagination";
import { readGate } from "@/lib/points-gate";

import { ballotReasonCopy, StandingLink } from "./ballot-reasons";
import { formatDayUTC } from "./caseFileFormat";
import { CHOICE_COPY, disputeTitle, RESULT_COPY } from "./dispute-copy";
import { endedState } from "./disputeState";
import { VotedBadge } from "./StatusBadge";

export function OpenDisputesList() {
  const query = useDisputeRoom();
  const pages = query.data?.pages ?? [];
  const items = dedupeById(pages.flatMap((page) => page.items));
  const ended = pages[0]?.ended ?? [];

  // A page can be empty while there are more: look on instead of saying that
  // there is nothing.
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  const looking = items.length === 0 && hasNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (looking && !isFetchingNextPage) void fetchNextPage();
  }, [looking, isFetchingNextPage, fetchNextPage]);

  // Only a first load that failed, or a refresh the server refused, takes the
  // place of the rows. After any other failure they stay, under the message.
  const blocked = query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error));
  const failure = query.isError ? (
    <div className="bcc-panel p-6">
      <LoadFailure
        message={humanizeCode(
          query.error,
          {
            bcc_unauthorized: "Sign in to see the open disputes.",
            bcc_rate_limited: "Loading too fast. Give it a moment and try again.",
          },
          "Couldn't load the open disputes. Try again.",
        )}
        onRetry={() => void (isFetchNextPageError ? fetchNextPage() : query.refetch())}
      />
    </div>
  ) : null;

  return (
    <>
      <RoomSection
        title="Open for your vote"
        hint="Members decide whether a downvote was fair. Read the case, then vote."
      >
        {!isFetchNextPageError && failure}
        {query.isPending || looking ? (
          <div aria-busy="true" className="flex flex-col gap-3">
            <p className="sr-only">Loading the open disputes…</p>
            <Skeleton className="h-28" count={2} />
          </div>
        ) : blocked ? null : items.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.id}>
                <OpenRow item={item} />
              </li>
            ))}
          </ul>
        ) : (
          // "Nothing open" is a claim a failed read doesn't support.
          failure === null && <NothingToVoteOn canVote={pages[0]?.viewer.can_vote} />
        )}
        {isFetchNextPageError && failure}
        {items.length > 0 && hasNextPage && !isFetchNextPageError && (
          <button
            type="button"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            className={`${BUTTON_ROLE.quiet} self-center`}
          >
            {isFetchingNextPage ? "Loading…" : "Show more"}
          </button>
        )}
      </RoomSection>

      {!blocked && ended.length > 0 && (
        <RoomSection title="Votes that ended">
          <ul className="flex flex-col gap-3">
            {ended.map((item) => (
              <li key={item.id}>
                <EndedRow item={item} />
              </li>
            ))}
          </ul>
        </RoomSection>
      )}
    </>
  );
}

/** One of the room's lists, under its heading. */
export function RoomSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="bcc-stencil text-2xl text-bcc-text">{title}</h2>
      {hint !== undefined && <p className="font-serif text-bcc-text-secondary">{hint}</p>}
      {children}
    </section>
  );
}

/** The quiet box where a list has nothing to show. */
export function RoomNote({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="bcc-panel p-5 font-serif text-bcc-text">
      <p>{children}</p>
      {hint !== undefined && <p className="mt-1 text-bcc-text-secondary">{hint}</p>}
    </div>
  );
}

function NothingToVoteOn({ canVote }: { canVote: Parameters<typeof readGate>[0] }) {
  const gate = readGate(canVote);
  if (gate.state !== "locked") {
    return (
      <RoomNote hint="When a page owner disputes a downvote, it shows up here.">No open disputes right now.</RoomNote>
    );
  }
  return (
    <div className="bcc-panel p-5">
      <p className="font-serif text-bcc-text">
        {ballotReasonCopy(gate.reason, canVote, false) ?? "You're not eligible to vote on disputes."}
      </p>
      <StandingLink reason={gate.reason} />
    </div>
  );
}

function OpenRow({ item }: { item: OpenDisputeItem }) {
  const title = disputeTitle(item.page);
  return (
    <article className="bcc-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <RowTitle id={item.id} title={title} />
        <p className="mt-1 line-clamp-2 break-words font-serif text-bcc-text">{item.reason}</p>
        {item.expires_at !== null && (
          <p className="bcc-mono mt-3 text-bcc-text-secondary">OPEN UNTIL {formatDayUTC(item.expires_at)}</p>
        )}
      </div>
      {item.my_choice !== null ? (
        <VotedBadge />
      ) : (
        <Link
          href={`/disputes/${item.id}` as Route}
          aria-label={`Read and vote: ${title}`}
          className={`${BUTTON_ROLE.primary} max-sm:min-w-full sm:shrink-0`}
        >
          Read and vote
        </Link>
      )}
    </article>
  );
}

function EndedRow({ item }: { item: EndedDisputeItem }) {
  const state = endedState(item);
  return (
    <article className="bcc-panel p-5">
      <RowTitle id={item.id} title={disputeTitle(item.page)} />
      {item.my_choice !== null && (
        <p className="mt-1 font-serif text-bcc-text-secondary">You voted: {CHOICE_COPY[item.my_choice]}.</p>
      )}
      <p className="mt-1 font-serif text-bcc-text">{RESULT_COPY[state] ?? "Waiting for BCC staff to decide."}</p>
      {item.closed_at !== null && (
        <p className="bcc-mono mt-3 text-bcc-text-secondary">VOTING ENDED {formatDayUTC(item.closed_at)}</p>
      )}
    </article>
  );
}

function RowTitle({ id, title }: { id: number; title: string }) {
  return (
    <h3 className="break-words">
      <Link
        href={`/disputes/${id}` as Route}
        className="bcc-stencil text-2xl text-bcc-text underline-offset-4 hover:underline hover:decoration-safety"
      >
        {title}
      </Link>
    </h3>
  );
}
