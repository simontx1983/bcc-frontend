/**
 * The validator's on-chain figures, split so that nothing shows twice on one
 * screen: the Facts side card (always visible) shows Status, Commission,
 * Rank by stake and Delegators; the On-chain tab shows every cell Facts does
 * not (the block figure, Total stake, Self stake, the lockout line) and LAST SYNCED.
 * `FACT_CELL_KEYS` is the one list: the tab is "everything else", so the two
 * can never drift into repeating a figure. The "Locked out by its network" warning chip
 * links to Facts, which holds the Status cell.
 *
 * Every figure is the server's, formatted only. Nothing is derived here
 * (§A2): a ratio such as self-stake over total stake would belong on the
 * server's view-model.
 */

import type { CSSProperties } from "react";

import { figuresChainSlug } from "@/components/cards/card-face-stats";
import type { Card, OnchainSignals } from "@/lib/api/types";
import { blockFigure } from "@/lib/validators/block-figure";
import { delegatorCountLabel, jailedCountRow, rankLabel } from "@/lib/validators/onchain-count-labels";

/**
 * What the tab says when the server sent none of the figures Facts does not
 * already show (block figure, total stake, self stake, the lockout line): an honest
 * line, not an empty box, and never a number of its own. It lives here, not
 * in lib/copy/, because the cadence-pressure guard scans src/components and
 * src/lib/copy.ts but not that folder.
 */
export const ONCHAIN_TAB_EMPTY = "No stake figures yet.";

interface OnchainCell {
  key: string;
  label: string;
  value: string;
  /** A second line under the value. */
  detail?: string | null;
}

/**
 * The Facts block: a validator's status, commission, rank by stake and
 * delegator count, formatted as every on-chain cell is (onchainCells). Never
 * stake amounts or dates. No chain row until page cards carry a chain field
 * (see the header chips).
 */
export const FACT_CELL_KEYS: ReadonlySet<string> = new Set(["status", "commission", "rank", "delegators"]);

/** Under "Status: Unknown": what that means. */
export const STATUS_UNKNOWN_NOTE = "We couldn't read this validator's current state from its chain.";

/** Under "Status: Inactive" on NEAR, when the chain still lists the validator. */
export const LISTED_WITHOUT_WORK_NOTE =
  "NEAR still lists this validator, but its record shows no work in this period.";

/** The sentence under the status, or null when the status says enough. */
function statusNote(signals: OnchainSignals): string | null {
  if (signals.status === "unknown") return STATUS_UNKNOWN_NOTE;
  if (signals.status === "inactive" && signals.listed_without_work === true) return LISTED_WITHOUT_WORK_NOTE;
  return null;
}

export interface EntityFact {
  label: string;
  value: string;
  /** A sentence right below the fact. */
  note?: string;
}

export function entityFacts(card: Card): EntityFact[] {
  if (card.onchain_signals == null) return [];
  // On a stopped network "Status: Unknown" says nothing the page's own line does not.
  const dropStatus = card.chain_stopped != null && card.onchain_signals.status === "unknown";
  const note = statusNote(card.onchain_signals);
  return onchainCells(card.onchain_signals, figuresChainSlug(card))
    .filter((cell) => FACT_CELL_KEYS.has(cell.key) && !(dropStatus && cell.key === "status"))
    .map((cell) => ({
      label: cell.label,
      value: cell.value,
      ...(cell.key === "status" && note !== null ? { note } : {}),
    }));
}

/** The On-chain tab's cells: every cell Facts does not show. `chainSlug` picks the chain's own words for the counts. */
export function onchainTabCells(signals: OnchainSignals, chainSlug: string | null): OnchainCell[] {
  return onchainCells(signals, chainSlug).filter((cell) => !FACT_CELL_KEYS.has(cell.key));
}

// ─────────────────────────────────────────────────────────────────────
// OnchainSignalsBlock — table-shaped breakdown of the on-chain data Facts
// does not show (stake, self stake, the lockout line, last refresh);
// lives in the On-chain tab.
//
// Each cell self-hides when its value is null so a partially-enriched
// validator doesn't render "—%" placeholders that look like missing UI. When
// every cell is null the tab says so in one line, not an empty box.
// ─────────────────────────────────────────────────────────────────────

/** Every on-chain cell, keyed, in display order. Facts takes `FACT_CELL_KEYS`; the tab takes the rest. */
function onchainCells(signals: OnchainSignals, chainSlug: string | null): OnchainCell[] {
  const cells: OnchainCell[] = [];

  cells.push({ key: "status", label: "Status", value: formatStatus(signals.status) });

  const figure = blockFigure(signals, chainSlug);
  if (figure !== null) {
    cells.push({ key: "blocks", label: figure.label, value: figure.percent, detail: figure.detail });
  }
  if (signals.commission_rate !== null) {
    cells.push({
      key: "commission", label: "Commission",
      value: `${(signals.commission_rate * 100).toFixed(2)}%`,
    });
  }
  if (signals.voting_power_rank !== null) {
    cells.push({
      key: "rank", label: rankLabel(chainSlug),
      value: `#${signals.voting_power_rank}`,
    });
  }
  if (signals.total_stake !== null) {
    cells.push({
      key: "total_stake", label: "Total Stake",
      value: formatStake(signals.total_stake),
    });
  }
  if (signals.self_stake !== null) {
    cells.push({
      key: "self_stake", label: "Self Stake",
      value: formatStake(signals.self_stake),
    });
  }
  if (signals.delegator_count !== null) {
    cells.push({
      key: "delegators", label: delegatorCountLabel(chainSlug),
      value: signals.delegator_count.toLocaleString(),
    });
  }
  const lockout = jailedCountRow(chainSlug, signals.jailed_count, signals.status);
  if (lockout !== null) {
    cells.push({ key: "jailed", ...lockout });
  }
  return cells;
}

export function OnchainSignalsBlock({ signals, chainSlug }: { signals: OnchainSignals; chainSlug: string | null }) {
  const cells = onchainTabCells(signals, chainSlug);

  return (
    <>
      {cells.length > 0 ? (
        // Theme tokens, as the side cards beside it: the cells are the panel's
        // own surface, the hairlines between them its border colour. `p-0`:
        // the cells fill the panel, so the hairline grid reads as one table.
        //
        // Columns: at most two below `sm` (four cells stay four columns on a
        // 390px screen and a long value was cut off by its neighbour), one per
        // cell up to four from `sm`. The custom properties carry the counts
        // because an inline style cannot hold a breakpoint. With an odd count
        // the last cell spans both phone columns, so the panel's border
        // colour (the hairlines) never shows through as an empty block.
        <div
          className="bcc-panel grid gap-px overflow-hidden p-0 [grid-template-columns:repeat(var(--cols-phone),minmax(0,1fr))] sm:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
          style={
            {
              "--cols": Math.min(cells.length, 4),
              "--cols-phone": Math.min(cells.length, 2),
              background: "var(--bcc-border)",
            } as CSSProperties
          }
        >
          {cells.map((cell, i) => (
            <div
              key={cell.key}
              className={[
                "flex min-w-0 flex-col items-start gap-1 bg-bcc-surface px-4 py-4",
                cells.length > 1 && cells.length % 2 === 1 && i === cells.length - 1
                  ? "col-span-2 sm:col-span-1"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {/* Long values wrap inside the cell; nothing is clipped. */}
              <span className="bcc-mono max-w-full text-[10px] tracking-[0.18em] text-bcc-text-secondary [overflow-wrap:anywhere]">
                {cell.label.toUpperCase()}
              </span>
              <span className="bcc-stencil max-w-full text-xl text-bcc-text [overflow-wrap:anywhere]">
                {cell.value}
              </span>
              {cell.detail != null && (
                <span className="bcc-mono max-w-full text-[11px] text-bcc-text-secondary [overflow-wrap:anywhere]">
                  {cell.detail}
                </span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="font-serif italic text-bcc-text-secondary">
          {ONCHAIN_TAB_EMPTY}
        </p>
      )}
      {signals.last_fetched_at !== null && (
        <p className="bcc-mono mt-3 text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          LAST SYNCED · {formatLastFetched(signals.last_fetched_at)}
        </p>
      )}
    </>
  );
}

function formatStatus(status: OnchainSignals["status"]): string {
  switch (status) {
    case "active":
      return "Active";
    case "inactive":
      return "Inactive";
    case "jailed":
      return "Locked out";
    default:
      return "Unknown";
  }
}

// Stake values arrive as strings to preserve Cosmos token precision.
// Render with thousands separators and trim trailing zeros after the
// decimal. Chain-aware token-unit formatting is V1.7; today we surface
// the raw number so operators can sanity-check what the indexer captured.
function formatStake(raw: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return raw;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    })}K`;
  }
  return num.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function formatLastFetched(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) {
    return iso;
  }
  const minutesAgo = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (minutesAgo < 1) {
    return "just now";
  }
  if (minutesAgo < 60) {
    return `${minutesAgo}m ago`;
  }
  const hoursAgo = Math.floor(minutesAgo / 60);
  if (hoursAgo < 24) {
    return `${hoursAgo}h ago`;
  }
  const daysAgo = Math.floor(hoursAgo / 24);
  return `${daysAgo}d ago`;
}
