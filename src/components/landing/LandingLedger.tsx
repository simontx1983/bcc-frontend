/**
 * LandingLedger — the hero's reputation ledger, from GET /floor/ledger
 * (contract §4.36): recent reviews, vouches and backs, newest first.
 *
 * It used to scroll a hard-coded list of invented events under a live dot.
 * A newcomer could look those names up and find nobody, on a page whose
 * pitch is reputation you can't fake, so there is no sample data any more.
 * The panel shows real events or nothing:
 *   - under MIN_ITEMS events, or on any failure, it renders nothing. The
 *     contract's empty list means "a quiet week" and "the server could not
 *     tell" alike, and both mean show nothing;
 *   - the server applies every privacy gate (suspension, public profile,
 *     shadow limit, search opt-out, page visibility, the Reviews switch),
 *     and the client renders the list as given;
 *   - there are no ids and no timestamps by design, so rows are keyed by
 *     index and the header says "This week", nothing finer.
 *
 * Server component. The answer is viewer-independent, so it is fetched
 * without a token and cached for FLOOR_LEDGER_REVALIDATE_SECONDS, the same
 * 300 s as the endpoint's own cache. FloorIntro wraps it in Suspense, so
 * the hero never waits for it.
 *
 * Motion: from LOOP_MIN_ITEMS events the list scrolls as a pure-CSS loop
 * over two copies, the second inert and hidden from assistive tech. Fewer
 * events don't fill the panel, so they sit still in a panel sized to them.
 * Hovering or focusing the panel pauses the loop, so its links can be used.
 */

import type { Route } from "next";
import Link from "next/link";

import { reviewGradeTone } from "@/components/feed/review-grade-tones";
import { FLOOR_LEDGER_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getFloorLedger } from "@/lib/api/floor-endpoints";
import type { FloorLedgerItem, FloorLedgerResponse } from "@/lib/api/types";

/** The contract's floor: below five events the landing page omits the panel. */
export const MIN_ITEMS = 5;
/** Enough rows to overfill the panel, so a two-copy loop has no gap. */
export const LOOP_MIN_ITEMS = 8;
/** Ask for more than the loop needs; privacy gates can shorten the page. */
export const LEDGER_LIMIT = 12;

/** The verb per kind is the only copy the client adds (contract §4.36). */
const VERB: Record<FloorLedgerItem["kind"], string> = {
  review: "reviewed",
  vouch: "vouched for",
  stand_behind: "backed",
};

const DOT_COLOR: Record<FloorLedgerItem["kind"], string> = {
  review: "var(--bcc-info)",
  vouch: "var(--bcc-trust-trusted)",
  stand_behind: "var(--bcc-trust-elite)",
};

/** `window` is a display label, "7d" today; anything else is shown as sent. */
function windowLabel(span: string): string {
  return span === "7d" ? "This week" : span;
}

function LedgerRow({ item }: { item: FloorLedgerItem }) {
  const tone = item.kind === "review" ? reviewGradeTone(item.grade) : undefined;
  return (
    <li className="bcc-ldg-row">
      <span
        aria-hidden
        className="bcc-ldg-row-dot"
        style={{ background: DOT_COLOR[item.kind], color: DOT_COLOR[item.kind] }}
      />
      <div className="bcc-ldg-row-body">
        <div className="bcc-ldg-row-l1">
          <Link href={item.actor.links.self as Route} className="h">
            {item.actor.display_name}
          </Link>{" "}
          <span className="v">{VERB[item.kind]}</span>{" "}
          <Link href={item.target.links.self as Route}>{item.target.name}</Link>
          {tone !== undefined && (
            <span className="bcc-ldg-tag" style={{ color: tone.accent }}>
              {tone.label}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export function LedgerPanel({ items, window: span }: FloorLedgerResponse) {
  const loops = items.length >= LOOP_MIN_ITEMS;
  const label = windowLabel(span);
  const rows = items.map((item, idx) => <LedgerRow key={idx} item={item} />);
  return (
    <section
      className={loops ? "bcc-ldg-ledger" : "bcc-ldg-ledger bcc-ldg-ledger--static"}
      aria-label={`Reputation ledger, ${label.toLowerCase()}`}
    >
      <div className="bcc-ldg-ledger-head">
        <span className="t">Reputation Ledger</span>
        <span className="bcc-ldg-ledger-live">
          <i aria-hidden />
          {label}
        </span>
      </div>
      {loops && <div className="bcc-ldg-ledger-scan" aria-hidden />}
      <div className="bcc-ldg-ledger-feed">
        <div className="bcc-ldg-ledger-col">
          <ul>{rows}</ul>
          {loops && (
            <ul aria-hidden="true" inert>
              {rows}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export async function LandingLedger() {
  let ledger: FloorLedgerResponse;
  try {
    ledger = await getFloorLedger(LEDGER_LIMIT, {
      revalidate: FLOOR_LEDGER_REVALIDATE_SECONDS,
    });
  } catch {
    return null;
  }
  if (ledger.items.length < MIN_ITEMS) return null;
  return <LedgerPanel items={ledger.items} window={ledger.window} />;
}
