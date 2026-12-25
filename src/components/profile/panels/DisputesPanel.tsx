"use client";

/**
 * DisputesPanel — panel listing disputes the member has opened
 * against downvotes on pages they own and on reviews of them. Status pill on the left
 * (open/resolved/dismissed via data-status), subject + body in the
 * middle, time on the right.
 *
 * Voice note: prior copy on this surface used "signed" and "on-chain
 * attestations" — that was loose language. BCC reads chain data but
 * doesn't write to chain; disputes are pure reputation-engine records.
 * Copy here reflects the real mental model: a page owner opens a
 * dispute against a downvote → members vote → staff confirm the result.
 *
 * Lazy-fetches via useUserDisputes on mount, twenty at a time.
 */

import type { ReactNode } from "react";

import { usePanelPager, usePanelPaging } from "@/components/profile/panels/panel-paging";
import { useUserDisputes } from "@/hooks/useUserActivity";
import { ProfileReadFailure } from "@/components/profile/ProfilePrivateNotice";
import { PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { MemberDispute } from "@/lib/api/types";

interface DisputesPanelProps {
  handle: string;
}

export function DisputesPanel({ handle }: DisputesPanelProps) {
  const paging = usePanelPaging(handle);
  const query = useUserDisputes(handle, paging.page);
  const { topRef, isBusy, pager } = usePanelPager(paging, query);

  // One frame for every state, so the page buttons keep their place in it,
  // and with it the focus.
  const frame = (body: ReactNode) => (
    <article ref={topRef} tabIndex={-1} className="bcc-panel scroll-mt-24">
      <PanelTitle>Disputes opened</PanelTitle>
      {body}
      {pager}
    </article>
  );
  const loading = (
    <div className="py-8 text-center">
      <p className="bcc-mono text-bcc-text-secondary">Loading disputes…</p>
    </div>
  );

  if (query.isPending) return frame(loading);

  // No rows although the server counts some on this page: a read that went
  // wrong on its side, not a member without disputes.
  const missing = query.data?.items.length === 0 && query.data.pagination.total > 0;
  const failure = query.isError || missing ? (
    <ProfileReadFailure
      error={query.error}
      /* §γ — copy is keyed on err.code; never render err.message. */
      message={humanizeCode(
        query.error,
        {
          bcc_unauthorized: "Sign in to read disputes.",
          bcc_rate_limited: "Loading too fast — give it a moment and try again.",
          bcc_unavailable: "Disputes are temporarily unavailable. Try again shortly.",
        },
        "Couldn't load disputes. Try again in a moment.",
      )}
      onRetry={() => void query.refetch()}
    />
  ) : null;

  // Only a first-load failure, or a REFRESH the server refused, may
  // replace the panel. A blanket `isError` was also true when a background
  // refresh failed with the disputes already on screen, and erased them. A
  // refused refresh keeps the old whole-panel state rather than stale rows.
  if (query.isLoadingError || (query.isRefetchError && isPermissionDenial(query.error))) {
    return frame(<div className="py-8">{failure}</div>);
  }
  // The rows are of the page before; without any there is nothing to keep.
  if (missing) return frame(isBusy ? loading : <div className="py-8">{failure}</div>);

  // A failed REFRESH keeps what loaded; the recovery sits under the header.
  const notice = query.isRefetchError ? <div>{failure}</div> : null;

  if (query.data.hidden) {
    return frame(
      <>
        {notice}
        <PanelEmpty
          heading="Disputes are hidden."
          hint="This member has chosen to keep their dispute history off the public page. The record persists."
        />
      </>,
    );
  }

  return frame(<DisputesPanelStatic disputes={query.data.items} notice={notice} isBusy={isBusy} />);
}

// ──────────────────────────────────────────────────────────────────────
// Static variant — renders an array.
// ──────────────────────────────────────────────────────────────────────

function DisputesPanelStatic({
  disputes,
  notice,
  isBusy,
}: {
  disputes: MemberDispute[];
  /** Another page is on its way; these rows are of the one before. */
  isBusy: boolean;
  /** A failed-refresh notice. While present, the empty state is withheld:
   *  "no disputes" is a claim a failed read does not support. */
  notice: ReactNode;
}) {
  return (
    <>
      {notice}

      {disputes.length === 0 ? (
        notice === null ? (
          <PanelEmpty
            heading="No disputes opened"
            hint="When a downvote on your page or on a review of you looks unfair, you can open a dispute. Members vote on it, and BCC staff confirm the result. Your disputes show up here."
          />
        ) : null
      ) : (
        <ul aria-busy={isBusy || undefined} className={isBusy ? "opacity-60" : undefined}>
          {disputes.map((dispute) => (
            <li
              key={dispute.id}
              className="grid grid-cols-[auto_1fr_auto] items-start gap-4 border-b border-dashed border-bcc-border py-4 last:border-b-0 last:pb-0"
            >
              <span className="bcc-pill mt-1" data-status={dispute.status}>
                {dispute.status_label}
              </span>
              <div className="font-serif text-bcc-text" style={{ fontSize: "13.5px", lineHeight: 1.4 }}>
                <strong
                  className="bcc-stencil block text-bcc-text"
                  style={{ fontSize: "15px", letterSpacing: "0.02em", marginBottom: "4px", fontWeight: 800 }}
                >
                  {dispute.subject}
                </strong>
                {dispute.body}
                <em
                  className="bcc-mono mt-2 block text-bcc-text-secondary"
                  style={{ fontSize: "10px", letterSpacing: "0.16em", fontStyle: "normal" }}
                >
                  {dispute.scope_label}
                </em>
              </div>
              <span
                className="bcc-mono text-bcc-text-secondary"
                style={{ fontSize: "10px", letterSpacing: "0.12em" }}
              >
                {dispute.posted_at_label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
