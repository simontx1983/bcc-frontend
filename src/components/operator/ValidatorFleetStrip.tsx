/**
 * "Your validators": a short summary above the owned-pages list when a member
 * has several claimed validators (see `summarizeFleet`). Renders nothing at
 * zero or one, so the page is unchanged for them.
 *
 * Server-compatible: no state, no hooks, no request, and not interactive
 * (no button, no link). It reads only the rows the page already fetched.
 *
 * ⚠⚠ The status words are the chain's last REPORT, shown under that label in
 * the neutral colour. Never "in the active set" / "not in the current set",
 * never a good-or-bad colour: the contract says the field cannot establish
 * current membership (see the page's header comment).
 */

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";
import { reportedStatusWords, summarizeFleet } from "@/components/operator/fleet-summary";

export const FLEET_REPORTED_NOTE = "This is what each chain last reported. It may have changed since.";

/** Keeps a count and its word on one line ("3 ACTIVE" never wraps between them). */
const NBSP = "\u00a0";

export function ValidatorFleetStrip({ rows }: { rows: readonly MeValidatorPageRow[] }) {
  const fleet = summarizeFleet(rows);
  if (fleet === null) {
    return null;
  }

  return (
    <section aria-labelledby="fleet-heading" className="mb-10">
      <h2 id="fleet-heading" className="bcc-stencil mb-4 text-2xl text-bcc-text">
        Your validators
      </h2>
      <ul className="flex flex-wrap gap-3">
        {fleet.chains.map((chain) => (
          <li
            key={chain.key}
            className="border border-dashed border-bcc-border px-4 py-3"
          >
            <p className="font-serif text-lg text-bcc-text">{chain.label}</p>
            <p className="bcc-mono mt-1 text-xs text-bcc-text-secondary">
              {chain.count}
              {NBSP}
              {chain.count === 1 ? "VALIDATOR" : "VALIDATORS"}
            </p>
          </li>
        ))}
      </ul>
      <p className="bcc-mono mt-4 text-xs text-bcc-text-secondary">
        CHAIN REPORTED:{" "}
        {fleet.reported.map((entry, index) => (
          <span key={entry.status}>
            {index > 0 && <>&nbsp;//&nbsp;</>}
            {entry.count}
            {NBSP}
            {reportedStatusWords(entry.status)}
          </span>
        ))}
      </p>
      <p className="mt-1 font-serif text-sm text-bcc-text-secondary">{FLEET_REPORTED_NOTE}</p>
      {fleet.noPageCount > 0 && (
        <p className="mt-3 font-serif text-sm text-bcc-text-secondary">
          {fleet.noPageCount === 1
            ? `1${NBSP}validator has no public page yet.`
            : `${fleet.noPageCount}${NBSP}validators have no public page yet.`}
        </p>
      )}
    </section>
  );
}
