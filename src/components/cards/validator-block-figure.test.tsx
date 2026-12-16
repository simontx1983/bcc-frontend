/**
 * A validator's block figure, on the card's front strip and the On-chain tab.
 *
 *   Cosmos (the server sends block counts)  "Blocks signed" · "99.87%" ·
 *                                           "Missed 104 of the last 80,000"
 *   NEAR (a figure, counts null)            "Blocks produced" · "99.87%"
 *   No figure, or a server with no counts   nothing
 *
 * The figure is never rounded up, and nothing calls it "uptime".
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => <span data-testid="crest" /> }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));

import { CardFrontFace } from "@/components/cards/CardFrontFace";
import { OnchainSignalsStrip } from "@/components/cards/CardOnchainSignals";
import { OnchainSignalsBlock, onchainTabCells } from "@/components/entity/onchain-signals";
import type { Card, OnchainSignals } from "@/lib/api/types";
import { blockFigure } from "@/lib/validators/block-figure";

afterEach(cleanup);

const BASE: OnchainSignals = {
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
const COSMOS: OnchainSignals = { ...BASE, uptime_30d: 0.9987, uptime_window_blocks: 80000, uptime_missed_blocks: 104 };
const NEAR: OnchainSignals = { ...BASE, uptime_30d: 0.9987, uptime_window_blocks: null, uptime_missed_blocks: null };
const NO_FIGURE: OnchainSignals = { ...BASE, uptime_window_blocks: null, uptime_missed_blocks: null };
/** What a server before the block counts sends: a figure and no such fields. */
const OLD_SERVER: OnchainSignals = { ...BASE, uptime_30d: 0.9987 };

describe("blockFigure", () => {
  it("Cosmos: blocks signed, with how many were missed of how many", () => {
    expect(blockFigure(COSMOS, "cosmos")).toEqual({
      label: "Blocks signed",
      percent: "99.87%",
      detail: "Missed 104 of the last 80,000",
    });
  });

  it("Cosmos with no chain on the card still reads blocks signed: the counts say so", () => {
    expect(blockFigure(COSMOS, null)?.label).toBe("Blocks signed");
  });

  it("NEAR: blocks produced, no second line", () => {
    expect(blockFigure(NEAR, "near")).toEqual({ label: "Blocks produced", percent: "99.87%", detail: null });
  });

  it.each([
    ["no figure", NO_FIGURE, "cosmos"],
    ["a server with no count fields, Cosmos", OLD_SERVER, "cosmos"],
    ["a server with no count fields, NEAR", OLD_SERVER, "near"],
    ["a figure with null counts on a chain that is not NEAR", NEAR, "solana"],
    ["a figure with null counts and no chain known", NEAR, null],
    ["one count without the other", { ...COSMOS, uptime_missed_blocks: null }, "cosmos"],
  ] as const)("%s shows nothing", (_name, signals, chain) => {
    expect(blockFigure(signals, chain)).toBeNull();
  });

  it.each([
    [0.9999, "99.99%"],
    [0.999999, "99.99%"],
    [0.99996, "99.99%"],
    [0.57, "57.00%"],
    [0.99875, "99.87%"],
    [0, "0.00%"],
  ])("%s reads %s, never rounded up", (ratio, percent) => {
    expect(blockFigure({ ...COSMOS, uptime_30d: ratio }, "cosmos")?.percent).toBe(percent);
  });
});

describe("On-chain tab", () => {
  it("Cosmos: the cell comes first, with the label, figure and missed line", () => {
    const { container } = render(<OnchainSignalsBlock signals={COSMOS} chainSlug="cosmos" />);
    expect(onchainTabCells(COSMOS, "cosmos").map((c) => c.key)).toEqual(["blocks"]);
    expect(screen.getByText("BLOCKS SIGNED")).toBeInTheDocument();
    expect(screen.getByText("99.87%")).toBeInTheDocument();
    expect(screen.getByText("Missed 104 of the last 80,000")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/uptime/i);
  });

  it("NEAR: blocks produced and no missed line", () => {
    const { container } = render(<OnchainSignalsBlock signals={NEAR} chainSlug="near" />);
    expect(screen.getByText("BLOCKS PRODUCED")).toBeInTheDocument();
    expect(screen.getByText("99.87%")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/missed|uptime/i);
  });

  it("a server with no count fields leaves the figure out altogether", () => {
    const { container } = render(<OnchainSignalsBlock signals={OLD_SERVER} chainSlug="cosmos" />);
    expect(container.textContent).not.toMatch(/blocks|uptime|99\.8/i);
  });
});

describe("the percentage", () => {
  const percentOf = (signals: OnchainSignals, chain: string) => blockFigure(signals, chain)?.percent;

  it("the server's 99.99% arrives a hair low and still reads 99.99%", () => {
    expect(percentOf({ ...COSMOS, uptime_30d: 0.9998999999999999 }, "cosmos")).toBe("99.99%");
    expect(percentOf({ ...NEAR, uptime_30d: 0.9998999999999999 }, "near")).toBe("99.99%");
  });

  it("every two-decimal percentage the server can send reads as sent", () => {
    // The server holds a percentage with two decimals and sends it divided by 100.
    const wrong: string[] = [];
    for (let hundredths = 0; hundredths <= 10_000; hundredths++) {
      const sent = hundredths / 100;
      const missed = hundredths === 10_000 ? 0 : 1;
      const shown = percentOf({ ...COSMOS, uptime_30d: sent / 100, uptime_missed_blocks: missed }, "cosmos");
      if (shown !== `${sent.toFixed(2)}%`) wrong.push(`${sent.toFixed(2)} read ${shown}`);
    }
    expect(wrong).toEqual([]);
  });

  it("reads 100.00% when nothing was missed", () => {
    expect(percentOf({ ...COSMOS, uptime_30d: 1, uptime_missed_blocks: 0 }, "cosmos")).toBe("100.00%");
    expect(percentOf({ ...NEAR, uptime_30d: 1 }, "near")).toBe("100.00%");
  });

  it("never reads 100.00% when a block was missed", () => {
    expect(percentOf({ ...COSMOS, uptime_30d: 1, uptime_missed_blocks: 1 }, "cosmos")).toBe("99.99%");
    expect(percentOf({ ...COSMOS, uptime_30d: 0.99999999999, uptime_missed_blocks: 1 }, "cosmos")).toBe("99.99%");
    expect(percentOf({ ...NEAR, uptime_30d: 0.99999999999 }, "near")).toBe("99.99%");
  });
});

describe("card strip", () => {
  it("says what the page says, after the status", () => {
    const { container } = render(<OnchainSignalsStrip signals={COSMOS} chainSlug="cosmos" />);
    expect(container.textContent).toBe("ACTIVE · 99.87% BLOCKS SIGNED");
    cleanup();
    const near = render(<OnchainSignalsStrip signals={NEAR} chainSlug="near" />);
    expect(near.container.textContent).toBe("ACTIVE · 99.87% BLOCKS PRODUCED");
  });

  it("never turns 99.99% into 100%", () => {
    const { container } = render(<OnchainSignalsStrip signals={{ ...COSMOS, uptime_30d: 0.9999 }} chainSlug="cosmos" />);
    expect(container.textContent).toBe("ACTIVE · 99.99% BLOCKS SIGNED");
  });

  it("shows the status alone with no figure, and for a server with no count fields", () => {
    for (const signals of [NO_FIGURE, OLD_SERVER]) {
      const { container } = render(<OnchainSignalsStrip signals={signals} chainSlug="cosmos" />);
      expect(container.textContent).toBe("ACTIVE");
      cleanup();
    }
  });

  it("names each status, and draws nothing for one it has no word for", () => {
    for (const [status, label] of [["active", "ACTIVE"], ["inactive", "INACTIVE"], ["jailed", "LOCKED OUT"]] as const) {
      const { container } = render(<OnchainSignalsStrip signals={{ ...NO_FIGURE, status }} chainSlug="cosmos" />);
      expect(container.textContent).toBe(label);
      cleanup();
    }
    // A figure the page would not show is not a reason to draw a strip.
    const unnamed = "syncing" as unknown as OnchainSignals["status"];
    const { container } = render(<OnchainSignalsStrip signals={{ ...OLD_SERVER, status: unnamed }} chainSlug="cosmos" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("the card front hands the strip its chain", () => {
    const card = {
      id: 42,
      name: "Anvil Validator",
      handle: "anvil",
      card_kind: "validator",
      bio: "",
      trust_score: 72,
      reputation_tier: "trusted",
      reputation_tier_label: "Trusted",
      rank_label: null,
      is_in_good_standing: true,
      flags: [],
      is_claimed: false,
      claim_target: { chain_slug: "near" },
      chains: null,
      crest: { initials: "AV", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "trusted", image_url: null },
      stats: [],
      member_dossier: null,
      community_dossier: null,
      onchain_signals: NEAR,
      permissions: {},
      social_proof: null,
      links: { self: "/v/anvil" },
    } as unknown as Card;
    render(<CardFrontFace card={card} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} />);
    expect(screen.getByText("ACTIVE · 99.87% BLOCKS PRODUCED")).toBeInTheDocument();
  });
});
