/**
 * EntityProfile drops the Vouch / Back / Report cluster for a never-
 * claimed validator (messaging.destination "queue", not is_claimed) and
 * keeps the Message CTA. Claimed validators and other kinds keep it.
 *
 * Every child surface is stubbed: this pins EntityProfile's own wiring,
 * not the children.
 *
 * Also PR C1's public mount (rendered for real, not stubbed): the
 * owner-verification badge in the header. An absent field renders
 * today's page.
 */

import { cleanup, render, screen } from "@testing-library/react";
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
const proveProps = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("@/components/claim/ProveWalletCallout", () => ({
  ProveWalletCallout: (p: Record<string, unknown>) => {
    proveProps.push(p);
    return <div data-testid="prove" />;
  },
}));
vi.mock("@/hooks/useOperatesPage", () => ({ useOperatesPage: () => false }));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: stub("dispute") }));
vi.mock("@/components/entity/panels/DelegatorGroupPanel", () => ({
  DelegatorGroupPanel: stub("delegators"),
}));
vi.mock("@/components/announcements/AnnouncementsSection", () => ({
  AnnouncementsSection: stub("atop"),
}));
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: stub("pstream") }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({
  AnnouncementsPanel: stub("apanel"),
}));
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: (p: { backingPanel?: React.ReactNode; aboutPanel?: React.ReactNode; aboutOpens?: boolean }) => (
    <div data-testid="tabs" data-about-opens={String(p.aboutOpens === true)}>
      {p.aboutPanel}
      {p.backingPanel}
    </div>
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
// The shared detail header's own pieces (Site Structure A §12): not under test here.
vi.mock("@/components/cards/Crest", () => ({ Crest: stub("crest") }));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: stub("watch") }));
vi.mock("@/components/profile/ReputationSummaryPanel", () => ({ ReputationSummaryPanel: stub("standing") }));
vi.mock("@/components/messages/MessageValidatorButton", async (original) => ({
  ...(await original<object>()),
  MessageValidatorButton: stub("message-validator"),
}));
vi.mock("@/components/profile/AttestationActionCluster", () => ({
  AttestationActionCluster: stub("attestation-cluster"),
}));
vi.mock("@/components/profile/AttestationRoster", () => ({
  StreamedAttestationRoster: ({ emptyState }: { emptyState?: { body?: string } }) => (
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
    bio: "",
    crest: { initials: "AV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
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

describe("EntityProfile: an owner can add the wallet proof", () => {
  const target = { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" };
  const yes = { allowed: true, unlock_hint: null };
  const owned = (kind: string | null, overrides: Record<string, unknown> = {}) =>
    card({
      claim_target: target,
      owner_verification: kind === null ? null : { kind, label: "L", description: "D" },
      permissions: { can_vouch: yes, can_stand_behind: yes, can_report: yes, can_claim: yes },
      ...overrides,
    });

  it.each(["staff", "node_key"])("%s: the box, and no claim box", (kind) => {
    proveProps.length = 0;
    renderProfile(owned(kind));
    expect(screen.getByTestId("prove")).toBeInTheDocument();
    expect(screen.queryByTestId("claim")).toBeNull();
    expect(proveProps[0]).toMatchObject({ pageId: 77, pageName: "Anvil Validator", target, kind });
  });

  it.each<[string, never]>([
    ["everybody else, who gets no target", owned("staff", { claim_target: null })],
    ["a page already proven with a wallet", owned("wallet")],
    ["a page without an answer about its proof", owned(null)],
    ["an unclaimed page", owned("staff", { is_claimed: false })],
    [
      "a suspended owner",
      owned("staff", {
        permissions: {
          can_vouch: yes, can_stand_behind: yes, can_report: yes,
          can_claim: { allowed: false, unlock_hint: "Your account is suspended.", reason_code: "suspended" },
        },
      }),
    ],
  ])("not for %s", (_name, c) => {
    renderProfile(c);
    expect(screen.queryByTestId("prove")).toBeNull();
  });
});

describe("EntityProfile claim offer: the private group", () => {
  const option = { validator_id: 9, name: "Anvil", chain_slug: "cosmos", chain_name: "Cosmos Hub", native_token: "ATOM" };
  const block = (options: unknown[], unavailable_reason: string | null) =>
    ({ group: null, can_create: false, can_edit_min_stake: false, options, unavailable_reason });

  it.each<[string, unknown, boolean]>([
    ["the chain has groups", block([option], null), true],
    ["the server gives a reason against", block([], "Delegator groups aren't available on NEAR Protocol yet."), false],
    ["there is a reason against, with a validator listed", block([option], "Not on this chain yet."), false],
    ["there is nothing to open one on", block([], null), false],
    ["an older backend sends no block", undefined, false],
  ])("when %s", (_name, delegator_group, offered) => {
    claimProps.length = 0;
    renderProfile(card({
      is_claimed: false,
      claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" },
      messaging: { destination: "queue", operator: null },
      ...(delegator_group === undefined ? {} : { delegator_group }),
    }));
    expect(claimProps[claimProps.length - 1]?.["offersGroup"]).toBe(offered);
  });

  it("when the validator is closing, even under a new name", () => {
    claimProps.length = 0;
    renderProfile(card({
      is_claimed: false,
      links: { self: "/v/kraken01-cosmos-e0meuw" },
      claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" },
      messaging: { destination: "queue", operator: null },
      delegator_group: block([option], null),
    }));
    expect(claimProps[claimProps.length - 1]?.["offersGroup"]).toBe(false);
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


/**
 * The side column's "Act on this page" block holds the owner-only dispute
 * entry and nothing else: Vouch is in the header only (project owner,
 * 2026-12-27). Without a dispute to open there is no block, on every kind.
 */
describe("EntityProfile \"Act on this page\" block", () => {
  const actBlock = () => screen.queryByRole("region", { name: "Act on this page" });
  const QUEUE = { destination: "queue", operator: null };
  const OPERATOR = { destination: "operator", operator: null };
  const CAN_DISPUTE = {
    can_vouch: { allowed: true, unlock_hint: null },
    can_stand_behind: { allowed: true, unlock_hint: null },
    can_report: { allowed: true, unlock_hint: null },
    can_open_dispute: { allowed: true, unlock_hint: null },
  };

  it.each([true, false])("never-claimed validator, viewerAuthed %s: no block", (authed) => {
    render(
      <EntityProfile
        card={card({ is_claimed: false, messaging: QUEUE })}
        kindLabel="VALIDATOR"
        streamEmptyState={{ title: "", body: "" }}
        viewerAuthed={authed}
      />,
    );
    expect(actBlock()).toBeNull();
    expect(screen.queryByText("Act on this page")).toBeNull();
  });

  it.each(["validator", "project", "creator"])("a claimed %s: no block for whoever can't open a dispute", (kind) => {
    renderProfile(card({ card_kind: kind, messaging: OPERATOR }));
    expect(actBlock()).toBeNull();
    // Vouch is where it always was, in the header.
    expect(screen.getByTestId("attestation-cluster")).not.toBeNull();
  });

  it("the owner reads why there is no button; a page without a downvote, and a visitor, get neither", () => {
    const refused = (reason_code: string, unlock_hint: string | null) => ({
      ...CAN_DISPUTE, can_open_dispute: { allowed: false, unlock_hint, reason_code, next_action_at: null },
    });
    for (const [permissions, shown] of [
      [refused("already_disputed", "The reason."), true],
      [refused("no_contestable_downvote", null), false],
      [refused("signin_required", "Sign in first."), false],
    ] as const) {
      const { unmount } = renderProfile(card({ is_claimed: true, messaging: OPERATOR, permissions }));
      expect(actBlock()?.querySelector("[data-testid='dispute']") != null).toBe(shown);
      unmount();
    }
  });

  it.each(["validator", "project", "creator"])("a claimed %s: the dispute entry for whoever can", (kind) => {
    renderProfile(card({ card_kind: kind, messaging: OPERATOR, permissions: CAN_DISPUTE }));
    expect(actBlock()?.querySelector("[data-testid='dispute']")).toBeTruthy();
  });

  it("never-claimed validator that somehow can open a dispute: the block is there", () => {
    renderProfile(card({ is_claimed: false, messaging: QUEUE, permissions: CAN_DISPUTE }));
    expect(actBlock()?.querySelector("[data-testid='dispute']")).toBeTruthy();
  });
});


/**
 * A validator claimed once and released has no owner now. The server marks it
 * with `can_vouch.reason_code: "unclaimed"` (contract v1.102); its messaging
 * destination is "unavailable", the same value as competing claims, so that
 * value is not what the rule reads. Same rule as a never-claimed page:
 * no header cluster, no "Act on this page" block. Validators only.
 */
describe("EntityProfile validator claimed once and released (reason_code unclaimed)", () => {
  const actBlock = () => screen.queryByRole("region", { name: "Act on this page" });
  const UNAVAILABLE = { destination: "unavailable", operator: null };
  const UNCLAIMED = { allowed: false, unlock_hint: null, reason_code: "unclaimed" };
  const RELEASED = {
    can_vouch: UNCLAIMED,
    can_stand_behind: UNCLAIMED,
    can_report: UNCLAIMED,
  };

  it.each([true, false])("viewerAuthed %s: no cluster, no empty block", (authed) => {
    render(
      <EntityProfile
        card={card({ messaging: UNAVAILABLE, permissions: RELEASED })}
        kindLabel="VALIDATOR"
        streamEmptyState={{ title: "", body: "" }}
        viewerAuthed={authed}
      />,
    );
    expect(screen.queryByTestId("attestation-cluster")).toBeNull();
    expect(actBlock()).toBeNull();
    expect(screen.queryByText("Act on this page")).toBeNull();
  });

  it("its Backing tab does not invite a vouch, and does not promise a queued message either", () => {
    renderProfile(card({ messaging: UNAVAILABLE, permissions: RELEASED }));
    const text = screen.getByTestId("roster").textContent ?? "";
    expect(text).toBe("Nobody has claimed this page right now, so it can't be vouched for or backed.");
    expect(text).not.toMatch(/first to vouch|send a message/i);
  });

  it("competing claims (destination unavailable, no reason code) keep the cluster", () => {
    renderProfile(card({ messaging: UNAVAILABLE }));
    expect(screen.getByTestId("attestation-cluster")).not.toBeNull();
  });

  it("a project or creator with the same reason code is left as it is", () => {
    for (const kind of ["project", "creator"]) {
      const { unmount } = render(
        <EntityProfile
          card={card({ card_kind: kind, messaging: UNAVAILABLE, permissions: RELEASED })}
          kindLabel="PROJECT"
          streamEmptyState={{ title: "", body: "" }}
          viewerAuthed
        />,
      );
      expect(screen.getByTestId("attestation-cluster")).not.toBeNull();
        unmount();
    }
  });

  it("released validator that somehow can open a dispute: the block is there", () => {
    renderProfile(
      card({ messaging: UNAVAILABLE, permissions: { ...RELEASED, can_open_dispute: { allowed: true, unlock_hint: null } } }),
    );
    expect(actBlock()?.querySelector("[data-testid='dispute']")).toBeTruthy();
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
      "No vouches yet. Be the first to vouch.",
    );
  });
});


describe("EntityProfile PR C1 public verification", () => {
  it("renders no badge when the card has no owner_verification", () => {
    renderProfile(card({}));
    expect(screen.queryByTestId("owner-verification")).toBeNull();
  });

  it("renders no badge for an explicit null (no single verified operator)", () => {
    renderProfile(card({ owner_verification: null }));
    expect(screen.queryByTestId("owner-verification")).toBeNull();
  });

  it("shows the server's verification label in the page header", () => {
    renderProfile(
      card({ owner_verification: { kind: "wallet", label: "Wallet Verified", description: "Cryptographic proof" } }),
    );
    const badge = screen.getByTestId("owner-verification");
    expect(badge.closest("header")).not.toBeNull();
    expect(badge).toHaveTextContent("Wallet Verified");
  });
});

/**
 * A validator page that names its chain links to the chain's staking page,
 * when the chain has one. A claimed page whose card names no chain gets none.
 */
describe("EntityProfile staking link", () => {
  const UNCLAIMED = { is_claimed: false, messaging: { destination: "queue", operator: null } };
  const onChain = (slug: string) => ({ claim_target: { entity_type: "validator", entity_id: 9, chain_slug: slug } });
  const link = (name: string) => screen.queryByRole("link", { name });

  it.each([
    ["cosmos", "Staking on Cosmos Hub"],
    ["osmosis", "Staking on Osmosis"],
    ["akash", "Staking on Akash"],
  ])("an unclaimed %s page links to its staking page", (slug, name) => {
    renderProfile(card({ ...UNCLAIMED, ...onChain(slug) }));
    expect(link(name)).toHaveAttribute("href", `/staking/${slug}`);
  });

  it("a chain-keyed crest names the chain too", () => {
    renderProfile(card({ crest: { initials: "AV", monogram_color: "#777777", background_kind: "chain", background_value: "akash", image_url: null } }));
    expect(link("Staking on Akash")).toHaveAttribute("href", "/staking/akash");
  });

  it("no link for a chain without a page, a claimed page with no chain, or a page that is not a validator", () => {
    renderProfile(card({ ...UNCLAIMED, ...onChain("juno") }));
    expect(screen.queryByRole("link", { name: /^Staking on/ })).toBeNull();
    cleanup();
    renderProfile(card({ is_claimed: true, claim_target: null }));
    expect(screen.queryByRole("link", { name: /^Staking on/ })).toBeNull();
    cleanup();
    renderProfile(card({ ...onChain("cosmos"), card_kind: "project" }));
    expect(screen.queryByRole("link", { name: /^Staking on/ })).toBeNull();
  });
});

describe("EntityProfile validator introduction", () => {
  const introduced = {
    name: "Everstake",
    is_claimed: false,
    links: { self: "/v/everstake-cosmos-6eete3" },
    crest: { initials: "E", monogram_color: "#777777", background_kind: "chain", background_value: "cosmos", image_url: null },
    onchain_signals: {
      status: "active", uptime_30d: null, commission_rate: 0.08, voting_power_rank: 5, total_stake: null,
      self_stake: null, delegator_count: null, jailed_count: 0, last_fetched_at: null,
    },
    messaging: { destination: "queue", operator: null },
  };

  it("sits above both columns on a page that has one", () => {
    const { container } = renderProfile(card(introduced));
    const introduction = screen.getByRole("region", { name: "About Everstake" });
    const tabs = screen.getByTestId("tabs");
    // Beside the two columns, not inside the one that holds the tabs.
    expect(introduction.parentElement).toBe(container.querySelector("aside")?.parentElement);
    expect(introduction.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is not on any other page", () => {
    renderProfile(card({ ...introduced, links: { self: "/v/anvil" } }));
    expect(screen.queryByRole("region", { name: /^About / })).toBeNull();
    expect(screen.queryByText(/Written by Blue Collar Crypto/)).toBeNull();
  });
});

/** The summary block is mounted on validator pages, claimed or not, below Facts. */
describe("EntityProfile validator summary", () => {
  const block = () => screen.queryByRole("region", { name: "What does a validator do?" });

  it.each([true, false])("claimed %s: the summary and its link", (claimed) => {
    renderProfile(card({
      is_claimed: claimed,
      crest: { initials: "AV", monogram_color: "#777777", background_kind: "chain", background_value: "cosmos", image_url: null },
    }));
    expect(block()).toHaveTextContent("Validators keep Cosmos Hub running");
    expect(screen.getByRole("link", { name: "What is a validator?" })).toHaveAttribute("href", "/what-is-a-validator");
  });

  it("is absent from a page that is not a validator", () => {
    renderProfile(card({ card_kind: "project" }));
    expect(block()).toBeNull();
  });
});

describe("EntityProfile operator description", () => {
  const withText = (overrides: Record<string, unknown>) =>
    card({
      bio: "Stored page text.",
      operator_profile: {
        brand_name: "",
        bio: "Our own words.",
        website_url: "",
        socials: { x: "", discord: "", telegram: "" },
        logo_url: null,
      },
      ...overrides,
    });

  it("stands once, in the About tab, which opens; the side block called About stands back", () => {
    renderProfile(withText({ is_claimed: true }));
    expect(screen.getAllByText("Our own words.")).toHaveLength(1);
    expect(screen.getByTestId("tabs")).toHaveTextContent("Our own words.");
    expect(screen.getByTestId("tabs")).toHaveAttribute("data-about-opens", "true");
    expect(screen.queryByText("Stored page text.")).toBeNull();
  });

  it("is not on a page nobody has claimed, which keeps its side block", () => {
    renderProfile(withText({ is_claimed: false }));
    expect(screen.queryByText("Our own words.")).toBeNull();
    expect(screen.getByTestId("tabs")).toHaveAttribute("data-about-opens", "false");
    expect(screen.getByRole("region", { name: "About" })).toHaveTextContent("Stored page text.");
  });
});
