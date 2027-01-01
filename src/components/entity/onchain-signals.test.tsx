import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { removeComments } from "@/app/source-comments.testing";
import {
  FACT_CELL_KEYS,
  entityFacts,
  ONCHAIN_TAB_EMPTY,
  OnchainSignalsBlock,
  onchainTabCells,
} from "@/components/entity/onchain-signals";
import type { Card, OnchainSignals } from "@/lib/api/types";

/**
 * Phillip's rulings on BRIEF-4 (2026-12-15): the On-chain tab stops using the
 * cream cardstock cells and takes the theme's own tokens; and the Facts side
 * card and the tab stop repeating the same numbers on one screen.
 *
 *   Facts (always visible):  Status · Commission · Rank by stake · Delegators
 *   On-chain tab:            Block figure · Total stake · Self stake ·
 *                            Locked out now (+ LAST SYNCED); never a figure
 *                            Facts shows
 *
 * The block figure's own words and cases are in
 * `cards/validator-block-figure.test.tsx`; the payloads here carry no block
 * counts, so it stays out of them.
 *   Nothing to show in the tab → one honest line, not an empty box.
 */

afterEach(cleanup);

const FULL: OnchainSignals = {
  status: "active",
  uptime_30d: 0.999,
  commission_rate: 0.05,
  voting_power_rank: 12,
  total_stake: "1500000",
  self_stake: "25000",
  delegator_count: 340,
  jailed_count: 1,
  last_fetched_at: "2026-11-30T10:00:00Z",
};

const BARE: OnchainSignals = {
  status: "active",
  uptime_30d: null,
  commission_rate: 0.05,
  voting_power_rank: 12,
  total_stake: null,
  self_stake: null,
  delegator_count: 340,
  jailed_count: 0,
  last_fetched_at: null,
};

/** A page card as the server sends it for a validator: tier crest, and the chain only on an unclaimed page's claim target. */
const asCard = (signals: OnchainSignals | null) =>
  ({
    onchain_signals: signals,
    card_kind: "validator",
    crest: { background_kind: "tier", background_value: "neutral" },
    claim_target: null,
  }) as unknown as Card;

describe("Facts and the On-chain tab never repeat a figure", () => {
  it("Facts: status, commission, rank, delegators, in that order", () => {
    expect(entityFacts(asCard(FULL)).map((f) => f.label)).toEqual([
      "Status",
      "Commission",
      "Rank by stake",
      "Delegators",
    ]);
  });

  it("an inactive NEAR validator the chain still lists says so, and only then", () => {
    const status = (signals: Partial<OnchainSignals>) => entityFacts(asCard({ ...FULL, ...signals }))[0];

    expect(status({ status: "inactive", listed_without_work: true })).toEqual({
      label: "Status",
      value: "Inactive",
      note: "NEAR still lists this validator, but its record shows no work in this period.",
    });
    expect(status({ status: "inactive", listed_without_work: false })).toEqual({ label: "Status", value: "Inactive" });
    expect(status({ status: "inactive" })).toEqual({ label: "Status", value: "Inactive" });
    expect(status({ status: "active", listed_without_work: true })).toEqual({ label: "Status", value: "Active" });
    expect(
      entityFacts(asCard({ ...FULL, status: "inactive", listed_without_work: true })).filter((fact) => fact.note !== undefined),
    ).toHaveLength(1);
  });

  it("an unknown status says what that means; an active one needs nothing", () => {
    expect(entityFacts(asCard({ ...BARE, status: "unknown" }))[0]).toEqual({
      label: "Status",
      value: "Unknown",
      note: "We couldn't read this validator's current state from its chain.",
    });
    expect(entityFacts(asCard(FULL)).some((fact) => fact.note !== undefined)).toBe(false);
  });

  it("the tab: total stake, self stake, the lockout line", () => {
    expect(onchainTabCells(FULL, null).map((c) => c.key)).toEqual([
      "total_stake",
      "self_stake",
      "jailed",
    ]);
  });

  it("no cell is in both lists, for a full and for a partial payload", () => {
    for (const signals of [FULL, BARE]) {
      const factLabels = new Set(entityFacts(asCard(signals)).map((f) => f.label));
      for (const cell of onchainTabCells(signals, null)) {
        expect(factLabels.has(cell.label), `${cell.label} is in both`).toBe(false);
        expect(FACT_CELL_KEYS.has(cell.key), `${cell.key} is a Facts key`).toBe(false);
      }
    }
  });

  it("every Facts key is a cell the payload can produce (the list cannot silently go stale)", () => {
    expect(entityFacts(asCard(FULL))).toHaveLength(FACT_CELL_KEYS.size);
  });

  it("no on-chain payload: no Facts at all", () => {
    expect(entityFacts(asCard(null))).toEqual([]);
  });
});

describe("the On-chain tab block", () => {
  it("shows its cells with the server's figures, formatted only, and LAST SYNCED", () => {
    render(<OnchainSignalsBlock signals={{ ...FULL, status: "inactive" }} chainSlug="cosmos" />);
    expect(screen.queryByText("RECENT UPTIME")).toBeNull();
    expect(screen.queryByText("99.90%")).toBeNull();
    expect(screen.getByText("1.5M")).toBeInTheDocument();
    expect(screen.getByText("25K")).toBeInTheDocument();
    expect(screen.getByText("LOCKED OUT NOW")).toBeInTheDocument();
    expect(screen.getByText(/LAST SYNCED/)).toBeInTheDocument();
  });

  it("repeats nothing Facts shows", () => {
    const { container } = render(<OnchainSignalsBlock signals={FULL} chainSlug={null} />);
    for (const word of ["STATUS", "COMMISSION", "RANK BY STAKE", "DELEGATORS"]) {
      expect(within(container).queryByText(word)).toBeNull();
    }
  });

  it("a hidden null cell leaves no placeholder", () => {
    render(<OnchainSignalsBlock signals={{ ...FULL, self_stake: null, jailed_count: 0 }} chainSlug={null} />);
    expect(screen.queryByText("SELF STAKE")).toBeNull();
    expect(screen.queryByText("LOCKED OUT NOW")).toBeNull();
  });

  it("every tab cell is null: one honest line, no empty box", () => {
    const { container } = render(<OnchainSignalsBlock signals={BARE} chainSlug={null} />);
    expect(screen.getByText(ONCHAIN_TAB_EMPTY)).toBeInTheDocument();
    expect(container.querySelector(".bcc-panel")).toBeNull();
    expect(screen.queryByText(/LAST SYNCED/)).toBeNull();
  });

  it("empty but synced: the line, and LAST SYNCED still says when", () => {
    render(<OnchainSignalsBlock signals={{ ...BARE, last_fetched_at: "2026-11-30T10:00:00Z" }} chainSlug={null} />);
    expect(screen.getByText(ONCHAIN_TAB_EMPTY)).toBeInTheDocument();
    expect(screen.getByText(/LAST SYNCED/)).toBeInTheDocument();
  });

  it("the empty line is a statement of absence: no figure and no pressure", () => {
    expect(ONCHAIN_TAB_EMPTY).toBe("No stake figures yet.");
    expect(ONCHAIN_TAB_EMPTY).not.toMatch(/\d/);
  });
});

describe("the tab takes the theme's tokens, not the cream cardstock", () => {
  const SRC = removeComments(
    readFileSync(resolve(process.cwd(), "src/components/entity/onchain-signals.tsx"), "utf8"),
    "onchain-signals.tsx",
  );

  it("the cells are theme surface and theme text, the hairlines the theme border", () => {
    render(<OnchainSignalsBlock signals={FULL} chainSlug={null} />);
    const cell = screen.getByText("TOTAL STAKE").parentElement as HTMLElement;
    expect(cell.className).toContain("bg-bcc-surface");
    expect(screen.getByText("TOTAL STAKE").className).toContain("text-bcc-text-secondary");
    expect(screen.getByText("1.5M").className).toContain("text-bcc-text");
    const grid = cell.parentElement as HTMLElement;
    expect(grid.getAttribute("style") ?? "").toContain("var(--bcc-border)");
  });

  it("no cardstock, ink or ink-rgb spelling is left in the block's source", () => {
    expect(SRC).not.toMatch(/cardstock/);
    expect(SRC).not.toMatch(/\btext-ink(-soft)?\b/);
    expect(SRC).not.toMatch(/ink-rgb/);
    expect(SRC).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe("phone layout: never more than two columns, no empty hairline block, nothing clipped", () => {
  const ONE: OnchainSignals = { ...BARE, total_stake: "1500000" };
  const TWO: OnchainSignals = { ...ONE, self_stake: "25000" };
  const THREE: OnchainSignals = { ...TWO, jailed_count: 2 };
  const FOUR: OnchainSignals = { ...THREE, uptime_30d: 0.999, uptime_window_blocks: 80000, uptime_missed_blocks: 80 };

  function gridOf(signals: OnchainSignals) {
    const { container } = render(<OnchainSignalsBlock signals={signals} chainSlug={null} />);
    const grid = container.querySelector(".bcc-panel") as HTMLElement;
    return { grid, cells: Array.from(grid.children) as HTMLElement[] };
  }

  it.each([
    ["one cell", ONE, 1, "1"],
    ["two cells", TWO, 2, "2"],
    ["three cells", THREE, 3, "2"],
    ["four cells", FOUR, 4, "2"],
  ] as const)("%s: %s columns from sm, never above %s below it", (_name, signals, count, phone) => {
    const { grid, cells } = gridOf(signals);
    expect(cells).toHaveLength(count);
    expect(grid.style.getPropertyValue("--cols")).toBe(String(count));
    expect(grid.style.getPropertyValue("--cols-phone")).toBe(phone);
    // The class that reads the counts: phone first, then from sm.
    expect(grid.className).toContain("[grid-template-columns:repeat(var(--cols-phone),minmax(0,1fr))]");
    expect(grid.className).toContain("sm:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]");
  });

  it("an odd count (three) spans the last cell across both phone columns, so no hairline block shows", () => {
    const { cells } = gridOf(THREE);
    expect(cells.map((c) => c.className.includes("col-span-2 sm:col-span-1"))).toEqual([false, false, true]);
  });

  it("a single cell, and an even count, span nothing", () => {
    for (const signals of [ONE, TWO]) {
      const { cells } = gridOf(signals);
      expect(cells.every((c) => !c.className.includes("col-span"))).toBe(true);
      cleanup();
    }
  });

  it("every cell may shrink and its text wraps inside it, so a long value is never cut off", () => {
    const { cells } = gridOf({ ...THREE, total_stake: "123456789012345678901234567890.123456" });
    for (const cell of cells) {
      expect(cell.className).toContain("min-w-0");
      for (const text of Array.from(cell.children)) {
        expect(text.className).toContain("[overflow-wrap:anywhere]");
        expect(text.className).toContain("max-w-full");
      }
    }
  });
});
