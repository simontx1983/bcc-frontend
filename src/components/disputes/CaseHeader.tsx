/**
 * CaseHeader: what the dispute is about, where it stands and its dates.
 */

import type { Route } from "next";
import Link from "next/link";

import type { DisputePage } from "@/lib/api/types";

import { formatDayUTC } from "./caseFileFormat";
import { disputeTitle } from "./dispute-copy";
import type { DisputeState } from "./disputeState";
import { StatusBadge } from "./StatusBadge";

export interface CaseDates {
  filed: string | null;
  /** The last day of an open vote. */
  openUntil?: string | null | undefined;
  /** When voting ended. */
  ended?: string | null | undefined;
}

export function CaseHeader({
  id,
  page,
  state,
  dates,
}: {
  id: number;
  /** Null for a viewer who may not read the dispute. */
  page: DisputePage | null;
  state: DisputeState;
  dates: CaseDates;
}) {
  const title = page !== null ? disputeTitle(page) : `Dispute №${id}`;
  const line = [
    dates.filed != null ? `FILED ${formatDayUTC(dates.filed)}` : null,
    state === "reviewing" && dates.openUntil != null ? `OPEN UNTIL ${formatDayUTC(dates.openUntil)} AT THE LATEST` : null,
    state !== "reviewing" && dates.ended != null ? `VOTING ENDED ${formatDayUTC(dates.ended)}` : null,
  ].filter((part) => part !== null);

  return (
    <header className="flex flex-col items-start gap-3">
      <p className="bcc-mono text-bcc-text-safety">DISPUTE</p>
      <h1
        className="bcc-stencil max-w-full break-words leading-none text-bcc-text"
        style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)" }}
      >
        {page !== null && page.url !== null ? (
          <Link
            href={page.url as Route}
            className="text-bcc-text underline-offset-8 hover:underline hover:decoration-safety hover:decoration-2"
          >
            {title}
          </Link>
        ) : (
          title
        )}
      </h1>
      {line.length > 0 && <p className="bcc-mono text-bcc-text-secondary">{line.join(" · ")}</p>}
      <StatusBadge state={state} />
    </header>
  );
}
