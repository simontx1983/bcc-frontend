/**
 * summarizeFleet: the numbers behind the "Your validators" strip, from the rows
 * the page already holds. Fixtures only.
 */

import { describe, expect, it } from "vitest";

import type { MeValidatorPageRow } from "@/lib/api/me-validator-pages-endpoints";
import { FLEET_MIN_VALIDATORS, reportedStatusWords, summarizeFleet } from "@/components/operator/fleet-summary";

let nextId = 1;
function row(over: Partial<MeValidatorPageRow> = {}): MeValidatorPageRow {
  const id = nextId++;
  return {
    claim_role: "operator",
    claim_status: "verified",
    page_id: 100 + id,
    page_slug: `page-${id}`,
    chain: { slug: "cosmoshub", name: "Cosmos Hub", type: "cosmos" },
    validator: { id, moniker: `Validator ${id}`, operator_address: `cosmosvaloper1${id}` },
    chain_reported_status: "active",
    ...over,
  };
}

const osmosis = { slug: "osmosis", name: "Osmosis", type: "cosmos" } as const;

describe("the threshold", () => {
  it("is two validators", () => {
    expect(FLEET_MIN_VALIDATORS).toBe(2);
  });

  it("0 rows and 1 row give no summary; 2 rows give one", () => {
    expect(summarizeFleet([])).toBeNull();
    expect(summarizeFleet([row()])).toBeNull();
    expect(summarizeFleet([row(), row()])).not.toBeNull();
  });
});

describe("chains", () => {
  it("two validators on one chain are one entry with a count of 2", () => {
    expect(summarizeFleet([row(), row()])?.chains).toEqual([
      { key: "cosmoshub", label: "Cosmos Hub", count: 2 },
    ]);
  });

  it("keeps first-appearance order, counting each chain's rows", () => {
    const summary = summarizeFleet([row({ chain: osmosis }), row(), row({ chain: osmosis }), row()]);
    expect(summary?.chains).toEqual([
      { key: "osmosis", label: "Osmosis", count: 2 },
      { key: "cosmoshub", label: "Cosmos Hub", count: 2 },
    ]);
  });

  it("a row with no chain row groups under 'Chain unavailable', as the page does", () => {
    const noChain = { slug: null, name: null, type: null } as unknown as MeValidatorPageRow["chain"];
    expect(summarizeFleet([row({ chain: noChain }), row({ chain: noChain })])?.chains).toEqual([
      { key: "__unknown__", label: "Chain unavailable", count: 2 },
    ]);
  });

  it("a chain with a slug but no name is labelled by its slug", () => {
    const slugOnly = { slug: "juno", name: null, type: "cosmos" } as unknown as MeValidatorPageRow["chain"];
    expect(summarizeFleet([row({ chain: slugOnly }), row({ chain: slugOnly })])?.chains).toEqual([
      { key: "juno", label: "juno", count: 2 },
    ]);
  });
});

describe("the chain-reported tally", () => {
  it("upper-cases and merges the same status in any case", () => {
    expect(
      summarizeFleet([row({ chain_reported_status: "active" }), row({ chain_reported_status: "ACTIVE" })])?.reported,
    ).toEqual([{ status: "ACTIVE", count: 2 }]);
  });

  it("passes an unrecognised status through, never mapping it", () => {
    expect(
      summarizeFleet([row({ chain_reported_status: "tombstoned" }), row({ chain_reported_status: "active" })])?.reported,
    ).toEqual([
      { status: "ACTIVE", count: 1 },
      { status: "TOMBSTONED", count: 1 },
    ]);
  });

  it("sorts by count descending, then status ascending", () => {
    const summary = summarizeFleet([
      row({ chain_reported_status: "jailed" }),
      row({ chain_reported_status: "active" }),
      row({ chain_reported_status: "inactive" }),
      row({ chain_reported_status: "inactive" }),
      row({ chain_reported_status: "active" }),
      row({ chain_reported_status: "active" }),
    ]);
    expect(summary?.reported).toEqual([
      { status: "ACTIVE", count: 3 },
      { status: "INACTIVE", count: 2 },
      { status: "JAILED", count: 1 },
    ]);
  });
});

describe("rows with no public page", () => {
  it("counts only rows whose page_slug is null", () => {
    const summary = summarizeFleet([
      row({ page_id: null, page_slug: null }),
      row(),
      row({ page_id: null, page_slug: null }),
    ]);
    expect(summary?.noPageCount).toBe(2);
  });

  it("a row with a page_id but no slug still counts, matching the page's own condition", () => {
    expect(summarizeFleet([row({ page_id: 55, page_slug: null }), row()])?.noPageCount).toBe(1);
  });

  it("is 0 when every row has a slug", () => {
    expect(summarizeFleet([row(), row()])?.noPageCount).toBe(0);
  });
});

describe("the words a reported status is shown in", () => {
  it.each([
    ["jailed", "LOCKED\u00a0OUT"],
    ["JAILED", "LOCKED\u00a0OUT"],
    ["active", "ACTIVE"],
    ["tombstoned", "TOMBSTONED"],
  ])("%s reads %s", (reported, shown) => {
    expect(reportedStatusWords(reported)).toBe(shown);
  });
});
