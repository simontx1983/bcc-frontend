/**
 * LandingLedger — the hero's reputation ledger, from GET /floor/ledger
 * (contract §4.36): recent reviews, vouches and backs, newest first.
 *
 * It used to scroll a hard-coded list of invented events under a live dot.
 * A newcomer could look those names up and find nobody, on a page whose
 * pitch is reputation you can't fake, so there is no sample data any more.
 * The panel shows real events or nothing:
 *   - under MIN_ITEMS usable events, or on any failure, there is no panel.
 *     The contract's empty list means "a quiet week" and "the server could
 *     not tell" alike, and both mean show nothing. A response that breaks
 *     the contract (no `items` array) counts as a failure, and a row that
 *     breaks it (missing names or links, or a kind this client has no verb
 *     for yet) is dropped, so a bad row can never take the landing page
 *     down or render without a verb;
 *   - with no panel, a hidden marker tells the hero to collapse to one
 *     column (`.bcc-ldg-hero:has(> .bcc-ldg-ledger-none)`). The hero keeps
 *     two columns while the ledger is pending, so the common case, a panel,
 *     never shifts the layout;
 *   - the server applies every privacy gate (suspension, public profile,
 *     shadow limit, search opt-out, page visibility, the Reviews switch),
 *     and the client renders the list as given;
 *   - there are no ids and no timestamps by design, so rows are keyed by
 *     index and the header says "This week", nothing finer.
 *
 * Server component. The answer is viewer-independent, so it is fetched
 * without a token and cached for FLOOR_LEDGER_REVALIDATE_SECONDS (60 s; it
 * names members, so it is kept as short as the profile pages' copy).
 * FloorIntro wraps it in Suspense, so the hero never waits for it.
 *
 * Motion: from LOOP_MIN_ITEMS events the list scrolls as a pure-CSS loop
 * over two copies. The second copy is hidden from assistive tech and out
 * of the Tab order (aria-hidden, links at tabIndex -1), but still takes
 * clicks: `inert` would make a third to a half of the names on screen dead
 * to the mouse. Fewer events don't fill the panel, so they sit still in a
 * panel sized to them. Hover or focus pauses the loop; keyboard focus
 * (`:focus-visible`) also stops it at the top and hides the copy, so every
 * focused link can be scrolled into view (globals.css).
 */

import type { Route } from "next";
import Link from "next/link";

import { reviewGradeTone } from "@/components/feed/review-grade-tones";
import { FLOOR_LEDGER_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getFloorLedger } from "@/lib/api/floor-endpoints";
import type { FloorLedgerItem, FloorLedgerResponse } from "@/lib/api/types";

/** The contract's floor: below five events the landing page omits the panel. */
export const MIN_ITEMS = 5;
/**
 * Enough one-line rows (about 44 px each) to overfill the ~371 px window,
 * so a two-copy loop never shows a gap: 8 rows left a 22 px strip.
 */
export const LOOP_MIN_ITEMS = 9;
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

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

/** A placeholder origin, used only to resolve a path and compare. */
const PATH_BASE = "https://h.invalid";

/**
 * A site path from the server, never another origin or a script URL.
 *
 * Judged by where the browser would actually go, not by its spelling: the URL
 * parser turns "/\host" into "//host" and strips TAB, LF and CR, so "/" + TAB
 * + "/host" is another origin too. A string check misses that class, so the
 * path is resolved against a placeholder origin and must stay on it.
 */
function isSitePath(x: unknown): x is string {
  if (typeof x !== "string" || !x.startsWith("/")) return false;
  try {
    return new URL(x, PATH_BASE).origin === PATH_BASE;
  } catch {
    return false;
  }
}

/**
 * Whether a row has everything the panel renders, in the contract's shape
 * (§4.36), and a kind this client has a verb for. Not a policy check: the
 * server decides what may be listed; this only refuses to draw a row that
 * would render broken.
 */
export function isUsableRow(x: unknown): x is FloorLedgerItem {
  if (!isRecord(x) || typeof x["kind"] !== "string" || !Object.hasOwn(VERB, x["kind"])) return false;
  const { actor, target } = x;
  if (!isRecord(actor) || !isRecord(target)) return false;
  if (typeof actor["display_name"] !== "string" || actor["display_name"] === "") return false;
  if (typeof target["name"] !== "string" || target["name"] === "") return false;
  if (!isRecord(actor["links"]) || !isSitePath(actor["links"]["self"])) return false;
  if (!isRecord(target["links"]) || !isSitePath(target["links"]["self"])) return false;
  return x["kind"] !== "review" || typeof x["grade"] === "string";
}

function LedgerRow({ item, copy = false }: { item: FloorLedgerItem; copy?: boolean }) {
  // The loop's second copy stays clickable but out of the Tab order.
  const tab = copy ? { tabIndex: -1 } : {};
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
          <Link href={item.actor.links.self as Route} className="h" {...tab}>
            {item.actor.display_name}
          </Link>{" "}
          <span className="v">{VERB[item.kind]}</span>{" "}
          <Link href={item.target.links.self as Route} {...tab}>
            {item.target.name}
          </Link>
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
  const copyRows = items.map((item, idx) => <LedgerRow key={idx} item={item} copy />);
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
            <ul aria-hidden="true">{copyRows}</ul>
          )}
        </div>
      </div>
    </section>
  );
}

/** Rendered in place of the panel: tells the hero to collapse to one column. */
function NoLedger() {
  return <span className="bcc-ldg-ledger-none" hidden />;
}

export async function LandingLedger() {
  let items: FloorLedgerItem[];
  let span: string;
  try {
    const ledger: unknown = await getFloorLedger(LEDGER_LIMIT, {
      revalidate: FLOOR_LEDGER_REVALIDATE_SECONDS,
    });
    if (!isRecord(ledger) || !Array.isArray(ledger["items"])) return <NoLedger />;
    items = ledger["items"].filter(isUsableRow);
    span = typeof ledger["window"] === "string" && ledger["window"] !== "" ? ledger["window"] : "7d";
  } catch {
    return <NoLedger />;
  }
  if (items.length < MIN_ITEMS) return <NoLedger />;
  return <LedgerPanel items={items} window={span} />;
}
