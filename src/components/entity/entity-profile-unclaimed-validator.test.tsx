/**
 * EntityProfile drops the Vouch / Back / Report cluster for a never-
 * claimed validator (messaging.destination "queue", not is_claimed) and
 * keeps the Message CTA. Claimed validators and other kinds keep it.
 *
 * Every child surface is stubbed: this pins EntityProfile's own wiring,
 * not the children.
 *
 * Also PR C's two public mounts (rendered for real, not stubbed): the
 * owner-verification badge in the header and the team section. Absent
 * fields render today's page.
 */

import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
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
const claimProps = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("@/components/claim/ClaimCallout", () => ({
  ClaimCallout: (p: Record<string, unknown>) => {
    claimProps.push(p);
    return <div data-testid="claim" />;
  },
}));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: stub("dispute") }));
vi.mock("@/components/endorse/EndorseButton", () => ({ EndorseButton: stub("endorse") }));
vi.mock("@/components/announcements/AnnouncementBar", () => ({ AnnouncementBar: stub("abar") }));
vi.mock("@/components/entity/panels/DelegatorGroupPanel", () => ({
  DelegatorGroupPanel: stub("delegators"),
}));
vi.mock("@/components/announcements/AnnouncementsTopSection", () => ({
  AnnouncementsTopSection: stub("atop"),
}));
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: stub("pstream") }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({
  AnnouncementsPanel: stub("apanel"),
}));
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: ({ backingPanel }: { backingPanel?: React.ReactNode }) => (
    <div data-testid="tabs">{backingPanel}</div>
  ),
}));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({
  CardReviewsPanel: stub("reviews"),
}));
vi.mock("@/components/entity/panels/CardWatchersPanel", () => ({
  CardWatchersPanel: stub("watchers"),
}));
vi.mock("@/components/entity/LockedStreamPanel", () => ({ LockedStreamPanel: stub("locked") }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: stub("rail") }));
vi.mock("@/components/layout/PageHero", () => ({
  PageHero: ({ card, actions }: { card: ReactNode; actions: ReactNode }) => (
    <div>
      {card}
      {actions}
    </div>
  ),
}));
vi.mock("@/components/messages/MessageValidatorButton", () => ({
  MessageValidatorButton: stub("message-validator"),
}));
vi.mock("@/components/profile/AttestationActionCluster", () => ({
  AttestationActionCluster: stub("attestation-cluster"),
}));
vi.mock("@/components/profile/AttestationRoster", () => ({
  AttestationRoster: ({ emptyState }: { emptyState?: { body?: string } }) => (
    <div data-testid="roster">{emptyState?.body}</div>
  ),
}));
vi.mock("@/components/profile/ReputationSummaryPanel", () => ({
  ReputationSummaryPanel: stub("reputation"),
}));
vi.mock("@/components/review/ReviewCallout", () => ({ ReviewCallout: stub("review") }));

const { EntityProfile } = await import("@/components/entity/EntityProfile");

afterEach(cleanup);

function card(overrides: Record<string, unknown>) {
  return {
    id: 77,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    is_claimed: true,
    claim_target: null,
    trust_score: 50,
    reputation_tier: "neutral",
    flags: [],
    stats: [],
    social_proof: null,
    announcements: null,
    viewer_attestation: null,
    viewer_has_endorsed: false,
    viewer_has_reviewed: false,
    endorse_unlock_hint: null,
    permissions: {
      can_vouch: { allowed: true, unlock_hint: null },
      can_stand_behind: { allowed: true, unlock_hint: null },
      can_report: { allowed: true, unlock_hint: null },
    },
    links: { self: "/v/anvil" },
    ...overrides,
  } as never;
}

function renderProfile(c: never) {
  return render(
    <EntityProfile
      card={c}
      kindLabel="VALIDATOR"
      streamEmptyState={{ title: "", body: "" }}
      viewerAuthed
    />,
  );
}

describe("EntityProfile claim callout (F-552)", () => {
  it("hands the page's can_claim to the callout, which renders from it", () => {
    claimProps.length = 0;
    const canClaim = { allowed: false, unlock_hint: "Not claimable here.", reason_code: "not_claimable" };
    renderProfile(card({
      is_claimed: false,
      claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" },
      messaging: { destination: "queue", operator: null },
      permissions: {
        can_vouch: { allowed: true, unlock_hint: null },
        can_stand_behind: { allowed: true, unlock_hint: null },
        can_report: { allowed: true, unlock_hint: null },
        can_claim: canClaim,
      },
    }));
    expect(screen.getByTestId("claim")).toBeInTheDocument();
    expect(claimProps[claimProps.length - 1]?.["canClaim"]).toEqual(canClaim);
  });
});

describe("EntityProfile attestation cluster", () => {
  it("is not rendered for a never-claimed validator; Message stays", () => {
    renderProfile(card({ messaging: { destination: "queue", operator: null } }));
    expect(screen.queryByTestId("attestation-cluster")).toBeNull();
    expect(screen.getByTestId("message-validator")).not.toBeNull();
  });

  it("is rendered for a claimed validator", () => {
    renderProfile(card({ messaging: { destination: "operator", operator: null } }));
    expect(screen.getByTestId("attestation-cluster")).not.toBeNull();
  });

  it("is rendered for a non-validator page even with a queue-shaped block", () => {
    renderProfile(
      card({ card_kind: "project", messaging: { destination: "queue", operator: null } }),
    );
    expect(screen.getByTestId("attestation-cluster")).not.toBeNull();
  });
});


describe("EntityProfile Backing empty state", () => {
  it("on a never-claimed validator explains the queue instead of inviting a vouch", () => {
    renderProfile(card({ messaging: { destination: "queue", operator: null } }));
    const roster = screen.getByTestId("roster");
    expect(roster.textContent).toBe(
      "This validator hasn't been claimed yet. You can watch it or send a message, and it'll be delivered when the operator claims the page.",
    );
    expect(roster.textContent).not.toMatch(/first to vouch/i);
  });

  it("on a claimed validator keeps the original copy", () => {
    renderProfile(card({ messaging: { destination: "operator", operator: null } }));
    expect(screen.getByTestId("roster").textContent).toBe(
      "No attestations on file yet. Be the first to vouch.",
    );
  });
});


describe("EntityProfile PR C public relationships", () => {
  it("renders neither the badge nor the team section when the card has neither field", () => {
    renderProfile(card({}));
    expect(screen.queryByTestId("owner-verification")).toBeNull();
    expect(screen.queryByTestId("validator-team")).toBeNull();
  });

  it("shows the server's verification label in the page header", () => {
    renderProfile(
      card({ owner_verification: { kind: "wallet", label: "Wallet Verified", description: "Cryptographic proof" } }),
    );
    const badge = screen.getByTestId("owner-verification");
    expect(badge.closest("header")).not.toBeNull();
    expect(badge).toHaveTextContent("Wallet Verified");
  });

  it("mounts the team section only for a non-empty team", () => {
    renderProfile(card({ team: [] }));
    expect(screen.queryByTestId("validator-team")).toBeNull();
    cleanup();

    renderProfile(
      card({
        team: [
          {
            user: { user_id: 9, handle: "ada", display_name: "Ada", avatar_url: null },
            role: "representative",
            label: "team",
          },
        ],
      }),
    );
    expect(screen.getByTestId("validator-team")).toHaveTextContent("@ada");
  });
});
