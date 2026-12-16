import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Credibility audit item 2 (Phillip, 2026-12-03): a card whose trust score
 * nothing has moved says "No score yet" instead of the baseline 50 (the
 * audit's "Trust 50 · 0 · 0"). The answer is the server's `score_state`
 * (contract §3.2), never `trust_score === 50`:
 *   - "unscored"  → the words, on the face and in a detail header;
 *   - "scored"    → the number, as before;
 *   - null        → the number: the server could not tell, so the card
 *                   must not claim "No score yet";
 *   - absent      → the number: a community card has no trust score, and
 *                   a build from before the field omits it.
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
import {
  cardFaceStats,
  scoreIsUnscored,
  scoreShowsWords,
  splitStats,
} from "@/components/cards/card-face-stats";
import { ReputationSummaryPanel } from "@/components/profile/ReputationSummaryPanel";
import type { Card, CardPermissionEntry, CardStat } from "@/lib/api/types";
import { CARD_NO_SCORE_YET } from "@/lib/copy/card";

afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

const TRUST: CardStat = { key: "trust", label: "Trust", value: "50", raw: 50, format: "score" };
const ENTITY_STATS: CardStat[] = [
  TRUST,
  { key: "followers", label: "Followers", value: "0", raw: 0, format: "count" },
  { key: "reviews", label: "Reviews", value: "0", raw: 0, format: "count" },
  { key: "endorsements", label: "Vouches", value: "0", raw: 0, format: "count" },
];

/** `scoreState` "absent" leaves the key off, as a community card or an older build does. */
type ScoreStateCase = "unscored" | "scored" | null | "absent";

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
    is_claimed: false,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: { initials: "AV", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
    stats: ENTITY_STATS,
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

const trustOf = (stats: readonly CardStat[]) => stats.find((s) => s.key === "trust");

describe("scoreIsUnscored: only the server's \"unscored\" counts", () => {
  it.each([
    ["unscored", true],
    ["scored", false],
    [null, false],
    ["absent", false],
  ] as const)("%s → %s", (state, expected) => {
    expect(scoreIsUnscored(makeCard(state))).toBe(expected);
  });

  it("never reads 50 as unscored: a scored 50 keeps its number", () => {
    const stats = cardFaceStats(makeCard("scored"));
    expect(trustOf(stats)?.value).toBe("50");
  });
});

describe("scoreShowsWords: one rule for a card, its page and its share image", () => {
  it.each([
    ["member", "unscored", false],
    ["member", "scored", false],
    ["member", null, false],
    ["member", "absent", false],
    ["validator", "unscored", true],
    ["project", "unscored", true],
    ["creator", "unscored", true],
    ["validator", "scored", false],
  ] as const)("%s %s → words %s", (kind, state, words) => {
    expect(scoreShowsWords(makeCard(state, { card_kind: kind }))).toBe(words);
  });
});

describe("card-face-stats: the Trust stat a face and a detail header show", () => {
  it("unscored: the words, the same label and format, and no raw 50 left", () => {
    const trust = trustOf(cardFaceStats(makeCard("unscored")));
    expect(trust).toEqual({ key: "trust", label: "Trust", value: CARD_NO_SCORE_YET, format: "score" });
    expect(trust).not.toHaveProperty("raw");
  });

  it.each(["scored", null, "absent"] as const)("%s: the server's stat, untouched", (state) => {
    expect(trustOf(cardFaceStats(makeCard(state)))).toBe(TRUST);
  });

  it("only Trust changes: the other columns keep the server's values", () => {
    const { grid } = splitStats(makeCard("unscored"));
    expect(grid.filter((s) => s.key !== "trust")).toEqual(
      ENTITY_STATS.filter((s) => s.key !== "trust" && s.key !== "followers"),
    );
  });

  it.each(["validator", "project", "creator"] as const)("a %s card unscored: the words", (kind) => {
    const trust = trustOf(cardFaceStats(makeCard("unscored", { card_kind: kind })));
    expect(trust?.value).toBe(CARD_NO_SCORE_YET);
    expect(trust?.label).toBe("Trust");
  });

  it("a member card unscored: the server's number under the normal Trust label", () => {
    const member = makeCard("unscored", {
      card_kind: "member",
      stats: [{ ...TRUST, value: "61", raw: 61 }, { key: "reviews_written", label: "Reviews", value: "0", raw: 0, format: "count" }],
    });
    expect(trustOf(cardFaceStats(member))).toEqual({ key: "trust", label: "Trust", value: "61", raw: 61, format: "score" });
  });

  it.each(["unscored", "scored", null, "absent"] as const)("a member card %s: the server's stat, untouched", (state) => {
    const member = makeCard(state, { card_kind: "member", stats: [TRUST] });
    expect(trustOf(cardFaceStats(member))).toBe(TRUST);
  });

  it("the words are not Untested, the Standing panel's word for a different rule", () => {
    expect(CARD_NO_SCORE_YET).toBe("No score yet");
  });
});

describe("CardFrontFace: the stats row", () => {
  function renderFace(card: Card) {
    return render(
      <CardFrontFace card={card} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} />,
    );
  }
  /** The stats-row column whose label is `label`. */
  const column = (label: string) => screen.getByText(label).parentElement as HTMLElement;

  it("unscored: the Trust column says No score yet, and no 50 is on the face", () => {
    const { container } = renderFace(makeCard("unscored"));
    expect(within(column("Trust")).getByText(CARD_NO_SCORE_YET)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\b50\b/);
  });

  it.each(["scored", null, "absent"] as const)("%s: the Trust column shows the number", (state) => {
    renderFace(makeCard(state));
    expect(within(column("Trust")).getByText("50")).toBeInTheDocument();
    expect(screen.queryByText(CARD_NO_SCORE_YET)).toBeNull();
  });

  it("a new member: the server's number under Trust, no words, and the same equal columns", () => {
    const memberStats: CardStat[] = [
      { ...TRUST, value: "61", raw: 61 },
      { key: "vouches", label: "Vouches", value: "12", raw: 12, format: "count" },
      { key: "reviews", label: "Reviews", value: "3", raw: 3, format: "count" },
    ];
    const member = makeCard("unscored", { card_kind: "member", rank_label: "Apprentice", stats: memberStats });
    const { container } = renderFace(member);
    expect(within(column("Trust")).getByText("61")).toBeInTheDocument();
    expect(screen.queryByText(CARD_NO_SCORE_YET)).toBeNull();
    expect(screen.queryByText(/starting score/i)).toBeNull();
    // No special grid, padding or tracking: the column is an ordinary one.
    const grid = column("Trust").parentElement as HTMLElement;
    expect(grid.getAttribute("style") ?? "").not.toContain("grid-template-columns");
    expect(column("Trust").getAttribute("style") ?? "").not.toContain("padding-inline");
    // The tier chip shows from the start for a member.
    expect(container.textContent).toContain("Apprentice");
  });
});

describe("ReputationSummaryPanel headline", () => {
  function renderPanel(scoreState: Card["score_state"], divergence: "untested" | "well_regarded" | null) {
    return render(
      <ReputationSummaryPanel
        reputationScore={50}
        reliabilityStanding={null}
        reputationTier="neutral"
        tierLabel="Neutral"
        rankLabel=""
        isInGoodStanding
        flags={[]}
        divergenceState={divergence}
        underReview={false}
        reputationVolatile={false}
        unresolvedClaimsCount={0}
        scoreState={scoreState}
      />,
    );
  }

  it("unscored: No score yet in place of the number, the divergence word beside it", () => {
    renderPanel("unscored", "untested");
    const panel = screen.getByLabelText("Reputation summary");
    expect(within(panel).getByText(CARD_NO_SCORE_YET)).toBeInTheDocument();
    expect(within(panel).getByText("Untested")).toBeInTheDocument();
    expect(panel.textContent).not.toMatch(/\b50\b/);
  });

  it.each(["scored", null, undefined] as const)("%s: the number, as before", (state) => {
    renderPanel(state, "untested");
    const panel = screen.getByLabelText("Reputation summary");
    expect(within(panel).getByText("50")).toBeInTheDocument();
    expect(within(panel).queryByText(CARD_NO_SCORE_YET)).toBeNull();
  });
});

/**
 * Blind review 2026-12-08: a signed-out validator page showed a green
 * GOOD STANDING beside "No score yet" and "Untested". `is_in_good_standing`
 * is the reputation tier alone, and an unscored card's tier is only the
 * starting tier, so the verdict follows the same rule as the tier itself
 * (Phillip, 2026-12-03): not shown while nothing has moved the score.
 */
describe("ReputationSummaryPanel standing chip", () => {
  function renderStanding(
    scoreState: Card["score_state"],
    isInGoodStanding: boolean,
    rankLabel = "",
    underReview = false,
  ) {
    return render(
      <ReputationSummaryPanel
        showHeadline={false}
        reputationScore={50}
        reliabilityStanding={null}
        reputationTier="neutral"
        tierLabel="Neutral"
        rankLabel={rankLabel}
        isInGoodStanding={isInGoodStanding}
        flags={[]}
        divergenceState="untested"
        underReview={underReview}
        reputationVolatile={false}
        unresolvedClaimsCount={0}
        scoreState={scoreState}
      />,
    );
  }

  // The chip is the tier's verdict either way (`is_in_good_standing` is the
  // tier alone), so while unscored neither GOOD STANDING nor UNDER REVIEW
  // shows, and the chip row empties and hides itself.
  it.each([true, false])("unscored, is_in_good_standing %s: no standing chip, and no empty chip row left behind", (good) => {
    renderStanding("unscored", good);
    const panel = screen.getByLabelText("Reputation summary");
    expect(within(panel).queryByText(/GOOD STANDING/)).toBeNull();
    expect(within(panel).queryByText(/UNDER REVIEW/)).toBeNull();
    expect(within(panel).getByText("Untested")).toBeInTheDocument();
    // Every chip rendered nothing: the row is empty and hides itself.
    const row = panel.querySelector("div.flex-wrap");
    expect(row).not.toBeNull();
    expect(row?.childElementCount).toBe(0);
    expect(row?.className.split(" ")).toContain("empty:hidden");
  });

  it("unscored with a real review: the strap still says UNDER REVIEW", () => {
    renderStanding("unscored", true, "", true);
    expect(screen.getByRole("status")).toHaveTextContent("⚠ UNDER REVIEW");
  });

  it.each(["scored", null, undefined] as const)("%s and in good standing: GOOD STANDING, as before", (state) => {
    renderStanding(state, true);
    expect(screen.getByText("✓ GOOD STANDING")).toBeInTheDocument();
  });

  it.each(["scored", null, undefined] as const)("%s and not in good standing: UNDER REVIEW, as before", (state) => {
    renderStanding(state, false);
    expect(screen.getByText("UNDER REVIEW")).toBeInTheDocument();
  });

  it("unscored: a rank chip shows the rank without the starting tier", () => {
    renderStanding("unscored", true, "Apprentice");
    const panel = screen.getByLabelText("Reputation summary");
    expect(within(panel).getByText("Apprentice rank.", { exact: false })).toBeInTheDocument();
    expect(panel.textContent).not.toContain("Neutral reputation tier");
  });

  it("scored: the rank chip keeps its tier", () => {
    renderStanding("scored", true, "Apprentice");
    expect(screen.getByLabelText("Reputation summary").textContent).toContain("Neutral reputation tier");
  });
});
