/**
 * Entity reputation appears once, in the header's stat row (cardFaceStats).
 * Standing retains the server's divergence word and badges without repeating
 * the score. The header prints the server's number whatever `score_state`
 * says (Phillip, 2026-12-15); `score_state` only hides the standing verdict
 * while unscored. Divergence describes a different server answer.
 *
 * The cases from the review of the word, pinned on the page itself:
 *   1. unscored + divergence untested
 *   2. unscored + divergence well_regarded
 *   3. scored   + divergence untested
 *   4. null     (the server could not tell)
 *
 * Every other child is stubbed; the header and the Standing panel are real.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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
  it("1. unscored + untested: the server's number appears once, and Standing keeps Untested", () => {
    const { headerTrust, standing } = renderPage(card("unscored", "untested", 61));
    expect(headerTrust).toBe("61");
    expect(within(standing).queryByText("61")).toBeNull();
    expect(within(standing).getByText("Untested")).toBeInTheDocument();
    expect(screen.queryByText(/no score yet/i)).toBeNull();
  });

  it("2. unscored + well_regarded: one score, with Well Regarded in Standing", () => {
    const { headerTrust, standing } = renderPage(card("unscored", "well_regarded", 61));
    expect(headerTrust).toBe("61");
    expect(within(standing).queryByText("61")).toBeNull();
    expect(within(standing).getByText("Well Regarded")).toBeInTheDocument();
  });

  it("unscored: no GOOD STANDING verdict until the score moves", () => {
    const { standing } = renderPage(card("unscored", "untested", 61));
    expect(within(standing).queryByText(/GOOD STANDING/)).toBeNull();
  });

  it("3. scored + untested: the number stays in the header, Standing keeps Untested and the verdict", () => {
    const { headerTrust, standing } = renderPage(card("scored", "untested", 62));
    expect(headerTrust).toBe("62");
    expect(within(standing).queryByText("62")).toBeNull();
    expect(within(standing).getByText("Untested")).toBeInTheDocument();
    expect(within(standing).getByText(/GOOD STANDING/)).toBeInTheDocument();
  });

  it("4. null (could not tell): the header keeps the number and the verdict", () => {
    const { headerTrust, standing } = renderPage(card(null, "untested", 63));
    expect(headerTrust).toBe("63");
    expect(within(standing).queryByText("63")).toBeNull();
    expect(within(standing).getByText(/GOOD STANDING/)).toBeInTheDocument();
  });
});
