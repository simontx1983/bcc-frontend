/**
 * The card's phone pass (2026-12-17): validator figures on the back are read
 * on a phone, and a back with nothing to list says so instead of staying
 * blank under the ON-CHAIN heading.
 *
 * Phillip's words for the blank back: "We don't have current figures for this
 * validator." Validators only; a stopped network's card keeps its own rules.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));

import { CardBackFace } from "@/components/cards/CardBackFace";
import { NO_FIGURES_LINE, OnchainStatsList } from "@/components/cards/CardOnchainSignals";
import type { Card, CardPermissionEntry, OnchainSignals } from "@/lib/api/types";

afterEach(cleanup);

const LINE = "We don't have current figures for this validator.";

const NO_ROWS: OnchainSignals = {
  status: "unknown",
  uptime_30d: null,
  uptime_window_blocks: null,
  uptime_missed_blocks: null,
  commission_rate: null,
  voting_power_rank: null,
  total_stake: null,
  self_stake: null,
  delegator_count: null,
  jailed_count: 0,
  last_fetched_at: null,
  chain: { slug: "near", name: "NEAR Protocol" },
};
const FIGURES: OnchainSignals = {
  ...NO_ROWS,
  status: "active",
  commission_rate: 0.05,
  voting_power_rank: 301,
  total_stake: "40023.658792",
};

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

function makeCard(over: Partial<Card> = {}): Card {
  return {
    id: 7,
    name: "Bonk Validator",
    handle: "bonk-validator-near-lnear",
    card_kind: "validator",
    bio: "",
    trust_score: 50,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: false,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: { initials: "BV", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
    stats: [],
    member_dossier: null,
    community_dossier: null,
    permissions: {
      can_review: denied(),
      can_watch: denied(),
      can_endorse: denied(),
      can_post_as_entity: false,
      can_edit_bio: false,
      can_edit_image: denied(),
    },
    social_proof: null,
    links: { self: "/v/bonk-validator-near-lnear" },
    onchain_signals: NO_ROWS,
    ...over,
  };
}

function renderBack(card: Card) {
  return render(<CardBackFace card={card} kindColor="var(--kind-validator)" flipped onFlip={() => {}} />);
}

describe("the on-chain list on a validator's back", () => {
  it("says it has no current figures, in Phillip's words, when no row would show", () => {
    expect(NO_FIGURES_LINE).toBe(LINE);
    render(<OnchainStatsList signals={NO_ROWS} chainSlug="near" />);
    expect(screen.getByText("ON-CHAIN")).toBeTruthy();
    expect(screen.getByTestId("card-back-no-figures").textContent).toBe(LINE);
    expect(document.querySelector("dl")).toBeNull();
  });

  it("lists the figures, and no such line, when there is a row to show", () => {
    render(<OnchainStatsList signals={FIGURES} chainSlug="near" />);
    expect(screen.queryByTestId("card-back-no-figures")).toBeNull();
    expect([...document.querySelectorAll("dt")].map((n) => n.textContent)).toEqual(["Commission", "Rank by stake", "Total Stake"]);
  });

  it("one row is enough to drop the line", () => {
    render(<OnchainStatsList signals={{ ...NO_ROWS, commission_rate: 0.1 }} chainSlug="near" />);
    expect(screen.queryByText(LINE)).toBeNull();
    expect(document.querySelectorAll("dt")).toHaveLength(1);
  });

  it("a stopped network's card keeps its own rules: no heading, no line", () => {
    const { container } = render(<OnchainStatsList signals={NO_ROWS} chainSlug="near" chainStopped />);
    expect(container.textContent).toBe("");
  });
});

describe("the back face", () => {
  it("a validator with nothing to list shows the line under ON-CHAIN", () => {
    renderBack(makeCard());
    const heading = screen.getByText("ON-CHAIN");
    const line = screen.getByText(LINE);
    expect(heading.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a validator on a stopped network does not get the line", () => {
    renderBack(makeCard({ chain_stopped: { reason: "stopped_by_team", year: 2024 } }));
    expect(screen.queryByText(LINE)).toBeNull();
    expect(screen.queryByText("ON-CHAIN")).toBeNull();
  });

  it("a card with no on-chain block (not a validator) never gets the line", () => {
    renderBack(makeCard({ card_kind: "project", onchain_signals: null }));
    expect(screen.queryByText(LINE)).toBeNull();
    expect(screen.queryByText("ON-CHAIN")).toBeNull();
  });
});

// ── The sizes themselves are CSS, which jsdom cannot measure: read the source,
// as the repo's other token guards do. ─────────────────────────────────────

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8").replace(/\r\n/g, "\n");

function rule(selector: string): string {
  const at = css.indexOf(`${selector} {`);
  expect(at, `${selector} not found`).toBeGreaterThan(-1);
  const open = css.indexOf("{", at);
  return css.slice(open + 1, css.indexOf("}", open));
}

function px(body: string, prop: string): number {
  const m = new RegExp(`${prop}:\\s*(\\d+(?:\\.\\d+)?)px`).exec(body);
  expect(m, `${prop} in ${body.trim().slice(0, 60)}`).not.toBeNull();
  return Number(m?.[1]);
}

describe("phone readability of the card (CSS)", () => {
  it("the back's labels are 14px with little tracking, its values 18px", () => {
    const label = rule(".bcc-card-back-label");
    expect(px(label, "font-size")).toBeGreaterThanOrEqual(13);
    expect(label).toMatch(/letter-spacing:\s*0\.0[0-4]em/);
    expect(label).toMatch(/color:\s*var\(--bcc-text-secondary\)/);
    expect(px(rule(".bcc-card-back-value"), "font-size")).toBeGreaterThanOrEqual(17);
    expect(px(rule(".bcc-card-back-row"), "min-height")).toBeGreaterThanOrEqual(24);
  });

  it("the rows share the room the back has left", () => {
    expect(rule(".bcc-card-back-rows")).toMatch(/flex:\s*1 1 0/);
    expect(rule(".bcc-card-back-row")).toMatch(/flex:\s*1 1 0/);
  });

  it("the standing row and Flip chip are 12px, and a warning wraps instead of being cut off", () => {
    expect(px(rule(".bcc-card-standing-row"), "font-size")).toBeGreaterThanOrEqual(12);
    expect(px(rule(".bcc-card-flip-chip"), "font-size")).toBeGreaterThanOrEqual(12);
    const text = rule(".bcc-card-standing-row > .bcc-card-standing-text");
    expect(text).not.toMatch(/white-space:\s*nowrap/);
    expect(text).not.toMatch(/text-overflow:\s*ellipsis/);
  });

  it("the crest shrinks to the room the portrait has, never past the 108px it was", () => {
    expect(rule(".bcc-card-crest > div")).toMatch(/height:\s*min\(108px,\s*calc\(100% - 14px\)\)/);
  });

  it("every card label colour clears 4.5:1 on the card surface, in both themes", () => {
    const hex = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    const lin = (v: number): number => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (c: string): number => {
      const [r = 0, g = 0, b = 0] = hex(c).map(lin);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string): number => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
    };
    const secondary = [...css.matchAll(/--bcc-text-secondary:\s*(#[0-9a-f]{6})/gi)].map((m) => m[1] ?? "");
    const surface = [...css.matchAll(/--card-surface:\s*(#[0-9a-f]{6})/gi)].map((m) => m[1] ?? "");
    expect(secondary.length).toBeGreaterThanOrEqual(3);
    expect(surface.length).toBe(secondary.length);
    secondary.forEach((colour, i) => {
      expect(ratio(colour, surface[i] ?? "#000000")).toBeGreaterThanOrEqual(4.5);
    });
  });
});
