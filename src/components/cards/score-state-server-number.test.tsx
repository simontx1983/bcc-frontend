import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Phillip, 2026-12-15: every account and page starts on the server's neutral
 * score, so EVERY kind shows the server's number and tier from the start.
 * This replaces the 2026-12-03 "No score yet" ruling and the members-only
 * exception that followed it. The number is whatever the server sends (the
 * tests use a number that is not the baseline, so a hard-coded 50 cannot
 * pass); `score_state` (contract §3.2) is read for ONE purpose, the GOOD
 * STANDING / UNDER REVIEW verdict, which stays hidden until the score moves:
 *   - "unscored"  → the number, and no standing verdict;
 *   - "scored"    → the number, and the verdict;
 *   - null        → the number, and the verdict (could not tell);
 *   - absent      → the number, and the verdict (a community card, or an
 *                   older build).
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
import { cardFaceStats, scoreIsUnscored, splitStats } from "@/components/cards/card-face-stats";
import { ReputationSummaryPanel } from "@/components/profile/ReputationSummaryPanel";
import type { Card, CardPermissionEntry, CardStat } from "@/lib/api/types";

afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

/** The server's number: deliberately not the 50 baseline. */
const SERVER = 61;
const TRUST: CardStat = { key: "trust", label: "Trust", value: String(SERVER), raw: SERVER, format: "score" };
const ENTITY_STATS: CardStat[] = [
  TRUST,
  { key: "followers", label: "Followers", value: "0", raw: 0, format: "count" },
  { key: "reviews", label: "Reviews", value: "0", raw: 0, format: "count" },
  { key: "endorsements", label: "Vouches", value: "0", raw: 0, format: "count" },
];

/** `scoreState` "absent" leaves the key off, as a community card or an older build does. */
type ScoreStateCase = "unscored" | "scored" | null | "absent";
const STATES: readonly ScoreStateCase[] = ["unscored", "scored", null, "absent"];
const KINDS = ["member", "validator", "project", "creator"] as const;

function makeCard(scoreState: ScoreStateCase, over: Partial<Card> = {}): Card {
  const card: Card = {
    id: 42,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    bio: "",
    trust_score: SERVER,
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

describe("scoreIsUnscored: only the server's \"unscored\" counts, and only for the standing verdict", () => {
  it.each([
    ["unscored", true],
    ["scored", false],
    [null, false],
    ["absent", false],
  ] as const)("%s → %s", (state, expected) => {
    expect(scoreIsUnscored(makeCard(state))).toBe(expected);
  });

  it("never reads 50 as unscored: a scored 50 is just a number", () => {
    expect(scoreIsUnscored(makeCard("scored", { trust_score: 50 }))).toBe(false);
  });
});

describe("card-face-stats: the Trust stat is the server's, whatever score_state says", () => {
  it.each(KINDS.flatMap((kind) => STATES.map((state) => [kind, state] as const)))(
    "%s %s: the server's stat, untouched",
    (kind, state) => {
      expect(trustOf(cardFaceStats(makeCard(state, { card_kind: kind })))).toBe(TRUST);
    },
  );

  it("the other columns are the server's too", () => {
    const { grid } = splitStats(makeCard("unscored"));
    expect(grid).toEqual(ENTITY_STATS.filter((s) => s.key !== "followers"));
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

  it.each(KINDS.flatMap((kind) => STATES.map((state) => [kind, state] as const)))(
    "%s %s: the Trust column shows the server's number, never words",
    (kind, state) => {
      const { container } = renderFace(makeCard(state, { card_kind: kind }));
      expect(within(column("Trust")).getByText(String(SERVER))).toBeInTheDocument();
      expect(container.textContent).not.toMatch(/no score yet/i);
      expect(container.textContent).not.toMatch(/starting score/i);
    },
  );

  it("an unscored card prints the number the server sent, not a number of its own", () => {
    const stats: CardStat[] = [{ ...TRUST, value: "73", raw: 73 }];
    renderFace(makeCard("unscored", { trust_score: 73, stats }));
    expect(within(column("Trust")).getByText("73")).toBeInTheDocument();
    expect(screen.queryByText("50")).toBeNull();
  });

  it("the column is an ordinary one: no special grid, padding or tracking", () => {
    renderFace(makeCard("unscored", { card_kind: "member", stats: [TRUST] }));
    const grid = column("Trust").parentElement as HTMLElement;
    expect(grid.getAttribute("style") ?? "").not.toContain("grid-template-columns");
    expect(column("Trust").getAttribute("style") ?? "").not.toContain("padding-inline");
  });
});

/**
 * Item 4: a new member's card header carries the same NEW MEMBER chip as their
 * profile page. The server says so outright, as `member_state`; it is never
 * worked out from a null `rank_label`, which also means "no data".
 */
describe("CardFrontFace: a member's header chip", () => {
  function renderMember(over: Partial<Card>) {
    return render(
      <CardFrontFace
        card={makeCard("unscored", { card_kind: "member", links: { self: "/u/anvil" }, ...over })}
        kindColor="var(--kind-member)"
        flipped={false}
        onFlip={() => {}}
        isPulled={false}
      />,
    );
  }

  it("member_state new_member: the NEW MEMBER chip, and no rank chip", () => {
    const { container } = renderMember({ member_state: "new_member", rank_label: "New Member" });
    expect(screen.getByText("NEW MEMBER")).toBeInTheDocument();
    expect(container.querySelector(".bcc-rank-chip")).toBeNull();
  });

  it("new_member with a non-null rank_label: exactly one chip, the NEW MEMBER one", () => {
    const { container } = renderMember({ member_state: "new_member", rank_label: "New Member" });
    expect(screen.getAllByText("NEW MEMBER")).toHaveLength(1);
    expect(screen.queryByText("New Member", { exact: true })).toBeNull();
    expect(container.querySelector(".bcc-rank-chip")).toBeNull();
  });

  it.each([
    ["risky", "Risky"],
    ["caution", "Caution"],
    ["neutral", "Neutral"],
    ["trusted", "Trusted"],
    ["elite", "Elite"],
  ] as const)("a new member's %s tier shows beside NEW MEMBER: dot, tooltip, screen-reader text", (tier, label) => {
    const { container } = renderMember({
      member_state: "new_member",
      rank_label: null,
      reputation_tier: tier,
      reputation_tier_label: label,
    });
    const chip = screen.getByText("NEW MEMBER");
    expect(chip.getAttribute("title")).toContain(`${label} reputation tier`);
    expect(chip.textContent).toContain(`${label} reputation tier.`);
    const dot = chip.querySelector("span[aria-hidden]") as HTMLElement;
    expect(dot.style.background).toContain(`--bcc-trust-${tier === "elite" ? "proven" : tier}`);
    expect(container.querySelector(".bcc-rank-chip")).toBeNull();
  });

  it("an unknown tier band shows no dot on NEW MEMBER, never a neutral fallback", () => {
    renderMember({
      member_state: "new_member",
      rank_label: null,
      reputation_tier: "from-the-future" as unknown as Card["reputation_tier"],
    });
    expect(screen.getByText("NEW MEMBER").querySelector("span[aria-hidden]")).toBeNull();
  });

  it("member_state new_member with a null rank_label: still the NEW MEMBER chip", () => {
    renderMember({ member_state: "new_member", rank_label: null });
    expect(screen.getByText("NEW MEMBER")).toBeInTheDocument();
  });

  it("member_state ranked: the rank chip, with the tier from the start", () => {
    const { container } = renderMember({ member_state: "ranked", rank_label: "Apprentice" });
    expect(screen.queryByText("NEW MEMBER")).toBeNull();
    const chip = container.querySelector(".bcc-rank-chip") as HTMLElement;
    expect(chip.getAttribute("title")).toBe("Apprentice rank · Neutral reputation tier");
    expect(chip.className).not.toContain("bcc-rank-chip-untiered");
  });

  it("member_state absent with a null rank_label: no chip at all, never a made-up NEW MEMBER", () => {
    const { container } = renderMember({ rank_label: null });
    expect(screen.queryByText("NEW MEMBER")).toBeNull();
    expect(container.querySelector(".bcc-rank-chip")).toBeNull();
  });

  it("member_state absent with a rank label: the rank chip, as before", () => {
    const { container } = renderMember({ rank_label: "Apprentice" });
    expect(screen.queryByText("NEW MEMBER")).toBeNull();
    expect(container.querySelector(".bcc-rank-chip")).not.toBeNull();
  });

  it("a validator card never shows NEW MEMBER, whatever member_state says", () => {
    render(
      <CardFrontFace
        card={makeCard("unscored", { member_state: "new_member" })}
        kindColor="var(--kind-validator)"
        flipped={false}
        onFlip={() => {}}
        isPulled={false}
      />,
    );
    expect(screen.queryByText("NEW MEMBER")).toBeNull();
  });
});

describe("ReputationSummaryPanel headline", () => {
  function renderPanel(scoreState: Card["score_state"], divergence: "untested" | "well_regarded" | null, score = SERVER) {
    return render(
      <ReputationSummaryPanel
        reputationScore={score}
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

  it.each(["unscored", "scored", null, undefined] as const)("%s: the server's number, the divergence word beside it", (state) => {
    renderPanel(state, "untested");
    const panel = screen.getByLabelText("Reputation summary");
    expect(within(panel).getByText(String(SERVER))).toBeInTheDocument();
    expect(within(panel).getByText("Untested")).toBeInTheDocument();
    expect(panel.textContent).not.toMatch(/no score yet/i);
  });

  it("no score read at all: the honest fallback, not an invented number", () => {
    render(
      <ReputationSummaryPanel
        reputationScore={undefined}
        reliabilityStanding={null}
        reputationTier="neutral"
        tierLabel="Neutral"
        rankLabel=""
        isInGoodStanding
        flags={[]}
        divergenceState={null}
        underReview={false}
        reputationVolatile={false}
        unresolvedClaimsCount={0}
        scoreState="unscored"
      />,
    );
    const panel = screen.getByLabelText("Reputation summary");
    expect(within(panel).getByText("Will form as they participate.")).toBeInTheDocument();
    expect(panel.textContent).not.toMatch(/\b50\b/);
  });
});

/**
 * Blind review 2026-12-08: a signed-out validator page showed a green
 * GOOD STANDING beside an unscored score. `is_in_good_standing` is the
 * reputation tier alone, and an unscored card's tier is only the starting
 * tier, so the verdict stays hidden while nothing has moved the score
 * (Phillip, 2026-12-03, kept on 2026-12-15 for every kind).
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
        reputationScore={SERVER}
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

  it.each(["unscored", "scored"] as const)("%s: the rank chip keeps its tier", (state) => {
    renderStanding(state, true, "Apprentice");
    expect(screen.getByLabelText("Reputation summary").textContent).toContain("Neutral reputation tier");
  });
});
