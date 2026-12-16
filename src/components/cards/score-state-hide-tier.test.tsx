import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Phillip, 2026-12-03: while nothing has moved a card's trust score
 * (`score_state: "unscored"`), no tier shows. The tier is then only the
 * starting tier, and "NEUTRAL" beside "No score yet" reads like a verdict.
 * One rule, scoreShowsWords (card-face-stats.ts), read in three places:
 *   - an entity card's standing strip (its tier row);
 *   - a card's header RankChip (its tier dot; the rank word stays);
 *   - the /v, /p and /c share image (its tier chip).
 * "scored", null (could not tell) and an absent key keep the tier.
 *
 * Phillip, 2026-12-15: a MEMBER is the exception. Every account starts at the
 * server's number (50), so a new member shows it under the normal "Trust"
 * label and keeps the tier from the start. The member cases below pin the tier
 * STAYING while the validator (and project, creator) cases pin it still going.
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
import type { Card, CardPermissionEntry } from "@/lib/api/types";
import { CARD_NO_SCORE_YET } from "@/lib/copy/card";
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

describe("an entity card's standing strip: no tier row while unscored", () => {
  // Unclaimed, as in CardStandingStrip.test.tsx: a claimed entity's identity
  // row would outrank the tier fact (T4 before T4.5) and hide the difference.
  const strip = (state: ScoreStateCase, over: Partial<Card> = {}) =>
    renderStrip(makeCard(state, { is_claimed: false, ...over }));

  it("unscored: the Neutral fact row is gone", () => {
    strip("unscored");
    expect(screen.queryByText("Neutral")).toBeNull();
  });

  it.each(["scored", null, "absent"] as const)("%s: the Neutral fact row stays", (state) => {
    strip(state);
    expect(screen.getByText("Neutral").closest(".bcc-card-standing-row")?.getAttribute("data-tone")).toBe("identity");
  });

  it("unscored: a warning tier goes too; it can't come from a score that doesn't exist yet", () => {
    strip("unscored", { reputation_tier: "caution", reputation_tier_label: "Caution" });
    expect(screen.queryByText("Caution")).toBeNull();
  });

  it("scored: a warning tier still warns", () => {
    strip("scored", { reputation_tier: "caution", reputation_tier_label: "Caution" });
    expect(screen.getByText("Caution").closest(".bcc-card-standing-row")?.getAttribute("data-tone")).toBe("alarm");
  });

  it("unscored: a real alarm still shows; it isn't a tier row", () => {
    strip("unscored", { flags: ["suspended"] });
    expect(screen.getByText("Suspended")).toBeInTheDocument();
  });
});

describe("RankChip showTier", () => {
  it("false: the rank only, with no dot, tint or tier in the tooltip or screen-reader text", () => {
    const { container } = render(
      <RankChip reputationTier="neutral" tierLabel="Neutral" rankLabel="Apprentice" size="card" showTier={false} />,
    );
    const chip = container.querySelector(".bcc-rank-chip") as HTMLElement;
    expect(chip.getAttribute("title")).toBe("Apprentice rank");
    expect(chip.textContent).not.toMatch(/Neutral/);
    expect(chip.className).toContain("bcc-rank-chip-untiered");
    expect(chip.style.getPropertyValue("--chip-tier")).toBe("");
  });

  it("default: the tier is named and tints the chip, as before", () => {
    const { container } = render(<RankChip reputationTier="neutral" tierLabel="Neutral" rankLabel="Apprentice" size="card" />);
    const chip = container.querySelector(".bcc-rank-chip") as HTMLElement;
    expect(chip.getAttribute("title")).toBe("Apprentice rank · Neutral reputation tier");
    expect(chip.style.getPropertyValue("--chip-tier")).not.toBe("");
  });
});

describe("a member card's header RankChip: the tier shows from the start (2026-12-15)", () => {
  const member = (state: ScoreStateCase) =>
    makeCard(state, { card_kind: "member", rank_label: "Apprentice", links: { self: "/u/anvil" } });
  const chipOf = (container: HTMLElement) => container.querySelector(".bcc-rank-chip") as HTMLElement;

  it("unscored: the tier stays beside the rank word, unlike a validator's", () => {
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

describe("a non-member card's RankChip: still no tier dot while unscored", () => {
  // The rank chip only sits in a member card's header, so this drives the
  // panel the detail page uses for every kind: scoreState "unscored" without
  // the member flag hides the tier, as ruled 2026-12-03.
  it("RankChip showTier=false is what the panel hands it for an unscored validator", async () => {
    const { ReputationSummaryPanel } = await import("@/components/profile/ReputationSummaryPanel");
    const { container } = render(
      <ReputationSummaryPanel
        showHeadline={false}
        reputationScore={50}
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
    expect(container.querySelector(".bcc-rank-chip")?.getAttribute("title")).toBe("Apprentice rank");
  });
});

describe("the /v, /p and /c share image: no tier chip while unscored", () => {
  const validator = (state: ScoreStateCase) =>
    makeCard(state, {
      onchain_signals: { status: "active" } as unknown as NonNullable<Card["onchain_signals"]>,
    });
  const chips = (c: Card) => entityCardData(c, "VALIDATOR").chips;

  it("unscored: NO SCORE YET · ACTIVE, with no tier chip", () => {
    const out = chips(validator("unscored"));
    expect(out.map((c) => c.text)).toEqual([CARD_NO_SCORE_YET, "ACTIVE"]);
    expect(out.some((c) => c.accent)).toBe(false);
  });

  it.each(["scored", null, "absent"] as const)("%s: the tier chip leads, then REP", (state) => {
    const out = chips(validator(state));
    expect(out[0]).toEqual({ text: "Neutral", accent: true });
    expect(out[1]?.text).toBe("REP 50");
  });

  it("every state is covered", () => {
    expect(STATES).toHaveLength(4);
  });
});

describe("a member's share image: the server's number with the tier chip (2026-12-15)", () => {
  const member = (state: ScoreStateCase, over: Partial<Card> = {}) =>
    makeCard(state, { card_kind: "member", links: { self: "/u/anvil" }, ...over });
  const chips = (c: Card) => entityCardData(c, "MEMBER").chips;

  it("unscored: the tier chip leads, then REP with the server's number", () => {
    const out = chips(member("unscored", { trust_score: 61 }));
    expect(out[0]).toEqual({ text: "Neutral", accent: true });
    expect(out[1]?.text).toBe("REP 61");
    expect(out.map((c) => c.text)).not.toContain(CARD_NO_SCORE_YET);
  });

  it.each(["scored", null, "absent"] as const)("%s: REP, as before", (state) => {
    expect(chips(member(state))[1]?.text).toBe("REP 50");
  });

  it.each(["validator", "project", "creator"] as const)("an unscored %s still says No score yet, with no tier chip", (kind) => {
    const out = chips(makeCard("unscored", { card_kind: kind }));
    expect(out.map((c) => c.text)).toContain(CARD_NO_SCORE_YET);
    expect(out.some((c) => c.accent)).toBe(false);
  });
});
