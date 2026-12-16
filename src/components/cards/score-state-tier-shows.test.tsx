import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Phillip, 2026-12-15: the tier shows from the start, on every kind, beside
 * the server's number: an unscored card's standing strip keeps its tier row,
 * a member card's RankChip keeps its tier dot, a panel's RankChip keeps its
 * tier, and the /v, /p, /c and /u share image keeps its tier chip. This
 * replaces the 2026-12-03 rule that hid the tier while the card said "No
 * score yet". Only the GOOD STANDING / UNDER REVIEW verdict stays hidden
 * until the score moves (see score-state-server-number.test.tsx).
 */

vi.mock("@/components/cards/CardActionBar", () => ({
  ActionBar: () => null,
  CommunityActionBar: () => null,
}));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

import { CardFrontFace } from "@/components/cards/CardFrontFace";
import { CardStandingStrip } from "@/components/cards/CardStandingStrip";
import { RankChip } from "@/components/profile/RankChip";
import { ReputationSummaryPanel } from "@/components/profile/ReputationSummaryPanel";
import type { Card, CardPermissionEntry } from "@/lib/api/types";
import { entityCardData } from "@/lib/og/entity-card-data";

afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

/** "absent" leaves the key off, as a community card or an older build does. */
type ScoreStateCase = "unscored" | "scored" | null | "absent";
const STATES: readonly ScoreStateCase[] = ["unscored", "scored", null, "absent"];

function makeCard(scoreState: ScoreStateCase, over: Partial<Card> = {}): Card {
  const card: Card = {
    id: 42,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    bio: "",
    trust_score: 50,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: true,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: { initials: "AV", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
    stats: [{ key: "trust", label: "Trust", value: "50", raw: 50, format: "score" }],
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
    links: { self: "/v/anvil" },
    ...over,
  };
  if (scoreState !== "absent") card.score_state = scoreState;
  return card;
}

function renderStrip(card: Card) {
  return render(<CardStandingStrip card={card} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} />);
}

describe("an entity card's standing strip: the tier row shows from the start", () => {
  // Unclaimed, as in CardStandingStrip.test.tsx: a claimed entity's identity
  // row would outrank the tier fact (T4 before T4.5) and hide the difference.
  const strip = (state: ScoreStateCase, over: Partial<Card> = {}) =>
    renderStrip(makeCard(state, { is_claimed: false, ...over }));

  it.each(STATES)("%s: the Neutral fact row shows", (state) => {
    strip(state);
    expect(screen.getByText("Neutral").closest(".bcc-card-standing-row")?.getAttribute("data-tone")).toBe("identity");
  });

  it.each(STATES)("%s: a warning tier warns", (state) => {
    strip(state, { reputation_tier: "caution", reputation_tier_label: "Caution" });
    expect(screen.getByText("Caution").closest(".bcc-card-standing-row")?.getAttribute("data-tone")).toBe("alarm");
  });

  it("unscored: a real alarm still shows too", () => {
    strip("unscored", { flags: ["suspended"] });
    expect(screen.getByText("Suspended")).toBeInTheDocument();
  });
});

describe("RankChip", () => {
  it("names the tier and tints the chip", () => {
    const { container } = render(<RankChip reputationTier="neutral" tierLabel="Neutral" rankLabel="Apprentice" size="card" />);
    const chip = container.querySelector(".bcc-rank-chip") as HTMLElement;
    expect(chip.getAttribute("title")).toBe("Apprentice rank · Neutral reputation tier");
    expect(chip.style.getPropertyValue("--chip-tier")).not.toBe("");
  });
});

describe("a member card's header RankChip: the tier shows from the start", () => {
  const member = (state: ScoreStateCase) =>
    makeCard(state, { card_kind: "member", rank_label: "Apprentice", links: { self: "/u/anvil" } });
  const chipOf = (container: HTMLElement) => container.querySelector(".bcc-rank-chip") as HTMLElement;

  it("unscored: the tier stays beside the rank word", () => {
    const { container } = render(
      <CardFrontFace card={member("unscored")} kindColor="var(--kind-member)" flipped={false} onFlip={() => {}} isPulled={false} />,
    );
    expect(chipOf(container).getAttribute("title")).toBe("Apprentice rank · Neutral reputation tier");
    expect(chipOf(container).className).not.toContain("bcc-rank-chip-untiered");
  });

  it.each(["scored", null, "absent"] as const)("%s: the tier stays", (state) => {
    const { container } = render(
      <CardFrontFace card={member(state)} kindColor="var(--kind-member)" flipped={false} onFlip={() => {}} isPulled={false} />,
    );
    expect(chipOf(container).getAttribute("title")).toBe("Apprentice rank · Neutral reputation tier");
  });
});

describe("the detail page's RankChip: the tier shows while unscored", () => {
  it("an unscored page's panel keeps the tier beside the rank", () => {
    const { container } = render(
      <ReputationSummaryPanel
        showHeadline={false}
        reputationScore={61}
        reliabilityStanding={null}
        reputationTier="neutral"
        tierLabel="Neutral"
        rankLabel="Apprentice"
        isInGoodStanding
        flags={[]}
        divergenceState={null}
        underReview={false}
        reputationVolatile={false}
        unresolvedClaimsCount={0}
        scoreState="unscored"
      />,
    );
    expect(container.querySelector(".bcc-rank-chip")?.getAttribute("title")).toBe("Apprentice rank · Neutral reputation tier");
  });
});

describe("the share image: the tier chip, then the server's number, whatever score_state says", () => {
  const card = (state: ScoreStateCase, over: Partial<Card> = {}) =>
    makeCard(state, {
      trust_score: 61,
      onchain_signals: { status: "active" } as unknown as NonNullable<Card["onchain_signals"]>,
      ...over,
    });
  const chips = (c: Card, label: string) => entityCardData(c, label).chips;

  it.each(["validator", "project", "creator", "member"] as const)("%s: tier chip, REP and status, unscored or not", (kind) => {
    for (const state of STATES) {
      const out = chips(card(state, { card_kind: kind }), kind.toUpperCase());
      expect(out[0]).toEqual({ text: "Neutral", accent: true });
      expect(out[1]).toEqual({ text: "REP 61", accent: false });
      expect(out.map((c) => c.text)).not.toContain("No score yet");
    }
  });

  it("every state is covered", () => {
    expect(STATES).toHaveLength(4);
  });
});
