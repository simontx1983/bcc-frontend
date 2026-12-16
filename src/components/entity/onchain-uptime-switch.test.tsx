/**
 * The way back: with `SHOW_VALIDATOR_UPTIME` on, the uptime figure renders
 * exactly as it did before it was hidden (the card strip's "99.9% UPTIME",
 * the On-chain tab's "Recent uptime" cell, and the four-cell tab layout).
 *
 * The switch is replaced here with `true`, so this file keeps the undo path
 * working while the default is off. When the server's figure is fixed and the
 * switch is turned on for good, this file and the hidden-state tests change
 * together.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/validator-uptime", () => ({ SHOW_VALIDATOR_UPTIME: true }));

import { OnchainSignalsStrip } from "@/components/cards/CardOnchainSignals";
import { OnchainSignalsBlock, onchainTabCells } from "@/components/entity/onchain-signals";
import type { OnchainSignals } from "@/lib/api/types";

afterEach(cleanup);

const FULL: OnchainSignals = {
  status: "active",
  uptime_30d: 0.999,
  commission_rate: 0.05,
  voting_power_rank: 12,
  total_stake: "1500000",
  self_stake: "25000",
  delegator_count: 340,
  jailed_count: 2,
  last_fetched_at: "2026-11-30T10:00:00Z",
};

describe("with the switch on", () => {
  it("the strip shows the figure after the status", () => {
    const { container } = render(<OnchainSignalsStrip signals={FULL} />);
    expect(container.textContent).toBe("ACTIVE · 99.9% UPTIME");
  });

  it("the tab shows the cell first, formatted, and the layout takes four cells", () => {
    expect(onchainTabCells(FULL, null).map((c) => c.key)).toEqual(["uptime", "total_stake", "self_stake", "jailed"]);
    const { container } = render(<OnchainSignalsBlock signals={FULL} chainSlug={null} />);
    expect(screen.getByText("RECENT UPTIME")).toBeInTheDocument();
    expect(screen.getByText("99.90%")).toBeInTheDocument();
    const grid = container.querySelector(".bcc-panel") as HTMLElement;
    expect(grid.children).toHaveLength(4);
    expect(grid.style.getPropertyValue("--cols")).toBe("4");
  });
});
