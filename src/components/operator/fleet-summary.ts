/**
 * The fleet summary for /me/validator-pages: what a member with several
 * claimed validators can read at a glance, computed ONLY from the rows the
 * page already fetched. No request, no new field.
 *
 * Pure and framework-free. `chain_reported_status` is counted raw (upper
 * case, nothing mapped to a label): the contract says it is the last status
 * a provider reported, not a statement about the chain's current set, and
 * the set of values can grow.
 */

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";

/** The strip appears from this many claimed validators; below it the page is unchanged. */
export const FLEET_MIN_VALIDATORS = 2;

export interface FleetChain {
  key: string;
  label: string;
  count: number;
}

export interface FleetReported {
  status: string;
  count: number;
}

export interface FleetSummary {
  chains: FleetChain[];
  reported: FleetReported[];
  noPageCount: number;
}

export function summarizeFleet(rows: readonly MeValidatorPageRow[]): FleetSummary | null {
  if (rows.length < FLEET_MIN_VALIDATORS) {
    return null;
  }

  // Same key and label rule as the page's own chain grouping, so a tile and
  // the section below it always agree (a test pins that they do).
  const chains = new Map<string, FleetChain>();
  const reported = new Map<string, number>();
  let noPageCount = 0;

  for (const row of rows) {
    const key = row.chain.slug ?? "__unknown__";
    const label = row.chain.name ?? row.chain.slug ?? "Chain unavailable";
    const chain = chains.get(key);
    if (chain === undefined) {
      chains.set(key, { key, label, count: 1 });
    } else {
      chain.count += 1;
    }

    const status = row.chain_reported_status.toUpperCase();
    reported.set(status, (reported.get(status) ?? 0) + 1);

    if (row.page_slug === null) {
      noPageCount += 1;
    }
  }

  return {
    chains: [...chains.values()],
    reported: [...reported.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count || a.status.localeCompare(b.status)),
    noPageCount,
  };
}

/**
 * The chain's reported status as a screen shows it: the server's word in
 * upper case, except a lockout, which the site calls "locked out". The
 * value itself stays `jailed`.
 */
export function reportedStatusWords(status: string): string {
  const upper = status.toUpperCase();
  // Unbroken, so a count never ends a line between the two words.
  return upper === "JAILED" ? "LOCKED\u00a0OUT" : upper;
}
