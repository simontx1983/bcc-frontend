/**
 * The entity page shows reputation twice: the header's stat row
 * (cardFaceStats) and the Standing panel (ReputationSummaryPanel). Phillip,
 * 2026-12-03: when nothing has moved the score (`score_state: "unscored"`)
 * BOTH say "No score yet", so the page never shows a number in one place
 * and the words in the other. The Standing panel keeps its divergence
 * word beside it ("Untested" there means two or fewer active attestations,
 * a different rule, and the two can disagree).
 *
 * The four cases from the review of the word, pinned on the page itself:
 *   1. unscored + divergence untested
 *   2. unscored + divergence well_regarded
 *   3. scored   + divergence untested
 *   4. null     (the server could not tell)
 *
 * Every other child is stubbed; the header and the Standing panel are real.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CARD_NO_SCORE_YET } from "@/lib/copy/card";

function stub(name: string) {
  function Stub() {
    return <div data-testid={name} />;
  }
  Stub.displayName = `Stub(${name})`;
  return Stub;
}

vi.mock("@/components/cards/CardFactory", () => ({ CardFactory: stub("card") }));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: stub("share") }));
vi.mock("@/components/entity/ChainTabs", () => ({ ChainTabs: stub("chains") }));
vi.mock("@/components/claim/ClaimCallout", () => ({ ClaimCallout: stub("claim") }));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: stub("dispute") }));
vi.mock("@/components/endorse/EndorseButton", () => ({ EndorseButton: stub("endorse") }));
vi.mock("@/components/announcements/AnnouncementBar", () => ({ AnnouncementBar: stub("abar") }));
vi.mock("@/components/entity/panels/DelegatorGroupPanel", () => ({ DelegatorGroupPanel: stub("delegators") }));
vi.mock("@/components/announcements/AnnouncementsTopSection", () => ({ AnnouncementsTopSection: stub("atop") }));
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: stub("pstream") }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({ AnnouncementsPanel: stub("apanel") }));
vi.mock("@/components/entity/EntityTabs", () => ({ EntityTabs: stub("tabs") }));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({ CardReviewsPanel: stub("reviews") }));
vi.mock("@/components/entity/panels/CardWatchersPanel", () => ({ CardWatchersPanel: stub("watchers") }));
vi.mock("@/components/entity/LockedStreamPanel", () => ({ LockedStreamPanel: stub("locked") }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: stub("rail") }));
vi.mock("@/components/cards/Crest", () => ({ Crest: stub("crest") }));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: stub("watch") }));
vi.mock("@/components/messages/MessageValidatorButton", () => ({ MessageValidatorButton: stub("message-validator") }));
vi.mock("@/components/profile/AttestationActionCluster", () => ({ AttestationActionCluster: stub("attestation-cluster") }));
vi.mock("@/components/profile/AttestationRoster", () => ({ AttestationRoster: stub("roster") }));
vi.mock("@/components/review/ReviewCallout", () => ({ ReviewCallout: stub("review") }));

const { EntityProfile } = await import("@/components/entity/EntityProfile");

afterEach(cleanup);

type Divergence = "untested" | "well_regarded";

function card(scoreState: "unscored" | "scored" | null, divergence: Divergence, trust = 50) {
  return {
    id: 77,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    is_claimed: true,
    claim_target: null,
    trust_score: trust,
    score_state: scoreState,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    is_in_good_standing: true,
    flags: [],
    stats: [
      { key: "trust", label: "Trust", value: String(trust), raw: trust, format: "score" },
      { key: "followers", label: "Followers", value: "3", raw: 3, format: "count" },
      { key: "reviews", label: "Reviews", value: "1", raw: 1, format: "count" },
      { key: "endorsements", label: "Vouches", value: "2", raw: 2, format: "count" },
    ],
    negative_signals: { divergence_state: divergence, under_review: false, volatile: false, unresolved_claims_count: 0 },
    social_proof: null,
    announcements: null,
    viewer_attestation: null,
    viewer_has_endorsed: false,
    viewer_has_reviewed: false,
    endorse_unlock_hint: null,
    messaging: { destination: "operator", operator: null },
    permissions: {
      can_vouch: { allowed: true, unlock_hint: null },
      can_stand_behind: { allowed: true, unlock_hint: null },
      can_report: { allowed: true, unlock_hint: null },
    },
    links: { self: "/v/anvil" },
    bio: "",
    crest: { initials: "AV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
  } as never;
}

function renderPage(c: never) {
  render(<EntityProfile card={c} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed={false} />);
  // The header's stat row: a <dl> whose cells are <dt>label</dt><dd>value</dd>.
  const trustTerm = screen.getAllByText("Trust").find((el) => el.tagName === "DT");
  if (trustTerm === undefined) throw new Error("no Trust stat in the header");
  const headerTrust = trustTerm.parentElement?.querySelector("dd")?.textContent ?? "";
  const standing = screen.getByLabelText("Reputation summary");
  return { headerTrust, standing };
}

describe("the entity page agrees with itself about the score", () => {
  it("1. unscored + untested: No score yet in the header and the panel; the panel keeps Untested", () => {
    const { headerTrust, standing } = renderPage(card("unscored", "untested"));
    expect(headerTrust).toBe(CARD_NO_SCORE_YET);
    expect(within(standing).getByText(CARD_NO_SCORE_YET)).toBeInTheDocument();
    expect(within(standing).getByText("Untested")).toBeInTheDocument();
    expect(standing.textContent).not.toMatch(/\b50\b/);
  });

  it("2. unscored + well_regarded: No score yet in both, with Well Regarded beside it in the panel", () => {
    const { headerTrust, standing } = renderPage(card("unscored", "well_regarded"));
    expect(headerTrust).toBe(CARD_NO_SCORE_YET);
    expect(within(standing).getByText(CARD_NO_SCORE_YET)).toBeInTheDocument();
    expect(within(standing).getByText("Well Regarded")).toBeInTheDocument();
    expect(standing.textContent).not.toMatch(/\b50\b/);
  });

  it("3. scored + untested: the number in both, and Untested stays the panel's word", () => {
    const { headerTrust, standing } = renderPage(card("scored", "untested", 62));
    expect(headerTrust).toBe("62");
    expect(within(standing).getByText("62")).toBeInTheDocument();
    expect(within(standing).getByText("Untested")).toBeInTheDocument();
    expect(screen.queryByText(CARD_NO_SCORE_YET)).toBeNull();
  });

  it("4. null (could not tell): the number in both, never No score yet", () => {
    const { headerTrust, standing } = renderPage(card(null, "untested"));
    expect(headerTrust).toBe("50");
    expect(within(standing).getByText("50")).toBeInTheDocument();
    expect(screen.queryByText(CARD_NO_SCORE_YET)).toBeNull();
  });
});
