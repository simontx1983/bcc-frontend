"use client";

/**
 * DisputesPanel — panel listing disputes the member has opened
 * against downvotes on pages they own. Status pill on the left
 * (open/resolved/dismissed via data-status), subject + body in the
 * middle, time on the right.
 *
 * Voice note: prior copy on this surface used "signed" and "on-chain
 * attestations" — that was loose language. BCC reads chain data but
 * doesn't write to chain; disputes are pure reputation-engine records.
 * Copy here reflects the real mental model: a page owner opens a
 * dispute against a downvote → the community votes → verdict.
 *
 * Lazy-fetches via useUserDisputes on mount.
 */

import type { ReactNode } from "react";

import { useUserDisputes } from "@/hooks/useUserActivity";
import { ProfileReadFailure } from "@/components/profile/ProfilePrivateNotice";
import { PanelEmpty, PanelTitle } from "@/components/ui/PanelParts";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import type { MemberDispute } from "@/lib/api/types";

interface DisputesPanelProps {
  handle: string;
}

export function DisputesPanel({ handle }: DisputesPanelProps) {
  const query = useUserDisputes(handle);

  if (query.isPending) {
    return (
      <article className="bcc-panel">
        <PanelTitle>Disputes opened</PanelTitle>
        <div className="py-8 text-center">
          <p className="bcc-mono text-bcc-text-secondary">Loading disputes…</p>
        </div>
      </article>
    );
  }

  const failure = query.isError ? (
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
    return (
      <article className="bcc-panel">
        <PanelTitle>Disputes opened</PanelTitle>
        <div className="py-8">{failure}</div>
      </article>
    );
  }

  // A failed REFRESH keeps what loaded; the recovery sits under the header.
  const notice = query.isRefetchError ? <div>{failure}</div> : null;

  if (query.data.hidden) {
    return (
      <article className="bcc-panel">
        <PanelTitle>Disputes opened</PanelTitle>
        {notice}
        <PanelEmpty
          heading="Disputes are hidden."
          hint="This member has chosen to keep their dispute history off the public page. The record persists."
        />
      </article>
    );
  }

  return <DisputesPanelStatic disputes={query.data.items} notice={notice} />;
}

// ──────────────────────────────────────────────────────────────────────
// Static variant — renders an array.
// ──────────────────────────────────────────────────────────────────────

function DisputesPanelStatic({
  disputes,
  notice,
}: {
  disputes: MemberDispute[];
  /** A failed-refresh notice. While present, the empty state is withheld:
   *  "no disputes" is a claim a failed read does not support. */
  notice: ReactNode;
}) {
  return (
    <article className="bcc-panel">
      <PanelTitle>Disputes opened</PanelTitle>
      {notice}

      {disputes.length === 0 ? (
        notice === null ? (
          <PanelEmpty
            heading="No disputes opened."
            hint="When a downvote on a page you own looks invalid, you open a dispute — the community votes on the case and decides. Filed disputes land here, open or resolved."
          />
        ) : null
      ) : (
        <ul>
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
                  style={{ fontSize: "8.5px", letterSpacing: "0.16em", fontStyle: "normal" }}
                >
                  {dispute.scope_label}
                </em>
              </div>
              <span
                className="bcc-mono text-bcc-text-secondary"
                style={{ fontSize: "9px", letterSpacing: "0.12em" }}
              >
                {dispute.posted_at_label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
