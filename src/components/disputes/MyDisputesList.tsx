"use client";

/**
 * MyDisputesList — page-owner view of the disputes they have filed.
 *
 * The reporter's outbox: every dispute the viewer opened, in any state.
 * Each case resolves via an open community vote (Rank Phase 6).
 * C10: rows carry NO tallies at any status — a reviewing row is
 * status-only, and the closed tally lives on the case detail's vote
 * breakdown.
 *
 * Where a dispute stands: disputeState + StatusBadge, the words of the
 * dispute's own page. The only place that says who gave the downvote.
 */

import Link from "next/link";

import { formatRelativeUTC } from "@/components/disputes/caseFileFormat";
import { disputeState, isUndecided } from "@/components/disputes/disputeState";
import { RoomNote } from "@/components/disputes/OpenDisputesList";
import { StatusBadge } from "@/components/disputes/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { safeUrlTransform } from "@/components/blog/markdown/url-allowlist";
import { useMyDisputes } from "@/hooks/useDisputes";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { Dispute } from "@/lib/api/types";

export function MyDisputesList() {
  const query = useMyDisputes();

  if (query.isPending) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <p className="sr-only">Loading your disputes…</p>
        <Skeleton className="h-20" count={2} />
      </div>
    );
  }

  const failure = query.isError ? (
    <div className="bcc-panel p-6">
      <LoadFailure
        /* §γ — copy is keyed on err.code; never render err.message. */
        message={humanizeCode(
          query.error,
          {
            bcc_unauthorized: "Sign in to see your filed disputes.",
            bcc_rate_limited: "Loading too fast — give it a moment and try again.",
            bcc_unavailable: "Disputes are temporarily unavailable. Try again shortly.",
          },
          "Couldn't load your filed disputes. Try again in a moment.",
        )}
        onRetry={() => void query.refetch()}
      />
    </div>
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the list: a blanket `isError` meant one failed refetch erased it.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return failure;
  }

  if (query.data.length === 0) {
    // "Clean record" is a claim about the server; a failed refresh does
    // not support it.
    return query.isRefetchError ? failure : <MyDisputesEmpty />;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* A failed REFRESH keeps the cases; the recovery sits above them. */}
      {failure}
      <ul className="flex flex-col gap-4">
        {query.data.map((dispute) => (
          <li key={dispute.id}>
            <MyDisputeRow dispute={dispute} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// MyDisputeRow — single filed dispute. Status-driven styling: a live
// case reads "vote open" or "waiting for staff" (status only — no running
// totals); a resolved case shows the verdict.
// ─────────────────────────────────────────────────────────────────────

function MyDisputeRow({ dispute }: { dispute: Dispute }) {
  const state = disputeState(dispute);
  // Scheme allowlist shared with blog markdown; "" means not a safe link.
  const evidenceHref = safeUrlTransform(dispute.evidence_url);

  return (
    <article className="bcc-panel p-5">
      <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-start">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="bcc-mono text-bcc-text-safety">CASE //</span>
            <Link
              href={`/disputes/${dispute.id}`}
              className="bcc-stencil text-2xl text-bcc-text underline-offset-4 transition hover:underline hover:decoration-safety"
            >
              {dispute.page_title || "Untitled page"}
            </Link>
          </div>
          <p className="mt-1 bcc-mono text-bcc-text-secondary">
            DISPUTING {dispute.voter_name.toUpperCase()}&rsquo;S DOWNVOTE
          </p>

          <div className="mt-4">
            <p className="bcc-mono text-bcc-text-secondary">YOUR CASE //</p>
            <p
              className="mt-1 font-serif text-bcc-text"
              style={{ fontSize: "14px", lineHeight: 1.5 }}
            >
              &ldquo;{dispute.reason}&rdquo;
            </p>
          </div>

          {dispute.evidence_url !== "" && (
            <div className="mt-3">
              <p className="bcc-mono text-bcc-text-secondary">EVIDENCE //</p>
              {evidenceHref !== "" ? (
                <a
                  href={evidenceHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="bcc-mono mt-1 inline-block break-all text-bcc-accent-text underline hover:text-bcc-text-safety"
                >
                  {dispute.evidence_url}
                </a>
              ) : (
                <p className="bcc-mono mt-1 break-all text-bcc-text-secondary">{dispute.evidence_url}</p>
              )}
            </div>
          )}

          <p className="bcc-mono mt-4 text-bcc-text-secondary">
            FILED {formatRelativeUTC(dispute.created_at)}
            {state === "reviewing" && " · COMMUNITY VOTE OPEN"}
            {!isUndecided(state) && dispute.resolved_at !== null && (
              ` · CLOSED ${formatRelativeUTC(dispute.resolved_at)}`
            )}
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <StatusBadge state={state} />
          <Link
            href={`/disputes/${dispute.id}`}
            className="bcc-mono inline-flex min-h-[44px] items-center text-bcc-text-secondary underline-offset-4 transition hover:text-bcc-text-safety hover:underline motion-reduce:transition-none"
          >
            VIEW CASE &rarr;
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Most members never file a dispute: a healthy state, not missing work. */
function MyDisputesEmpty() {
  return (
    <RoomNote
      hint={
        <>
          Disputes start from a page you own &mdash; open one when a downvote
          looks bogus. You&rsquo;ll find the option on your page&rsquo;s
          profile, next to the trust score.
        </>
      }
    >
      You haven&rsquo;t filed any disputes.
    </RoomNote>
  );
}
