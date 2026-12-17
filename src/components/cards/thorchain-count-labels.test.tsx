import { cleanup, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * On THORChain the server fills `delegator_count` with the node's bond
 * providers and `jailed_count` with its slash points (bcc-trust
 * ThorchainFetcher). Slash points are not jailings and a bond provider is not
 * a delegator, so on THORChain the page says "Bond providers" and "Slash
 * points"; every other chain keeps "Delegators", and a Cosmos lockout reads "Locked out now: Yes". Its nodes
 * are ranked by bond: "Rank by bond" there, "Rank by stake" elsewhere.
 *
 * The chain is read from the card the way the chain line already is
 * (crest, else claim target), in every place the two words appear: the
 * entity page's Facts and On-chain tab, the card's back face, and the Hall's
 * validators panel. A card that names no chain keeps the Cosmos words.
 *
 * Fixtures are shaped like the live answer: a minted THORChain page is
 * unclaimed, its crest is tier-keyed, its chain is only on the claim target,
 * it has no uptime, and the counts are small integers.
 */

vi.mock("@/components/cards/CardActionBar", () => ({
  ActionBar: () => null,
  CommunityActionBar: () => null,
}));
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

function stub(name: string) {
  function Stub() {
    return <div data-testid={name} />;
  }
  Stub.displayName = `Stub(${name})`;
  return Stub;
}

vi.mock("@/components/cards/Crest", () => ({ Crest: stub("crest") }));
vi.mock("@/components/cards/CardFactory", () => ({ CardFactory: stub("card") }));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: stub("share") }));
vi.mock("@/components/entity/ChainTabs", () => ({ ChainTabs: stub("chains") }));
vi.mock("@/components/claim/ClaimCallout", () => ({ ClaimCallout: stub("claim") }));
vi.mock("@/components/entity/OperatorDescription", () => ({ OperatorDescription: stub("operator-description") }));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: stub("dispute") }));
vi.mock("@/components/endorse/EndorseButton", () => ({ EndorseButton: stub("endorse") }));
vi.mock("@/components/announcements/AnnouncementBar", () => ({ AnnouncementBar: stub("abar") }));
vi.mock("@/components/entity/panels/DelegatorGroupPanel", () => ({ DelegatorGroupPanel: stub("delegators") }));
vi.mock("@/components/announcements/AnnouncementsTopSection", () => ({ AnnouncementsTopSection: stub("atop") }));
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: stub("pstream") }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({ AnnouncementsPanel: stub("apanel") }));
// The tabs stand-in shows the On-chain tab's panel, the part under test.
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: ({ onchainPanel }: { onchainPanel?: ReactNode }) => <div data-testid="tabs">{onchainPanel}</div>,
}));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({ CardReviewsPanel: stub("reviews") }));
vi.mock("@/components/entity/panels/CardWatchersPanel", () => ({ CardWatchersPanel: stub("watchers") }));
vi.mock("@/components/entity/LockedStreamPanel", () => ({ LockedStreamPanel: stub("locked") }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: stub("rail") }));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: stub("watch") }));
vi.mock("@/components/messages/MessageValidatorButton", () => ({ MessageValidatorButton: stub("message-validator") }));
vi.mock("@/components/profile/AttestationActionCluster", () => ({ AttestationActionCluster: stub("attestation-cluster") }));
vi.mock("@/components/profile/AttestationRoster", () => ({ AttestationRoster: stub("roster") }));
vi.mock("@/components/profile/ReputationSummaryPanel", () => ({ ReputationSummaryPanel: stub("standing") }));
vi.mock("@/components/review/ReviewCallout", () => ({ ReviewCallout: stub("review") }));

import { CardBackFace } from "@/components/cards/CardBackFace";
import { cardChainLabel, cardChainSlug, figuresChainSlug } from "@/components/cards/card-face-stats";
import { EntityProfile } from "@/components/entity/EntityProfile";
import { HallValidatorsPanel } from "@/components/halls/HallChainContent";
import type { Card, CardPermissionEntry, HallValidatorPreview, OnchainSignals } from "@/lib/api/types";
import { delegatorCountLabel, jailedCountRow, rankLabel } from "@/lib/validators/onchain-count-labels";

afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

/** What the server sends for a THORChain node: no uptime, slash points in `jailed_count`, bond providers in `delegator_count`. */
const THOR_SIGNALS: OnchainSignals = {
  status: "active",
  uptime_30d: null,
  commission_rate: 0.2,
  voting_power_rank: 7,
  total_stake: "201234567890123",
  self_stake: "50000000000000",
  delegator_count: 4,
  jailed_count: 150,
  last_fetched_at: "2026-12-15T10:00:00Z",
};
/** A Cosmos validator: the same shape, the words as before. */
const COSMOS_SIGNALS: OnchainSignals = {
  ...THOR_SIGNALS,
  // A locked-out validator is never active.
  status: "inactive",
  uptime_30d: 0.998,
  delegator_count: 340,
  jailed_count: 1,
};

function makeCard(chain: string | null, signals: OnchainSignals, over: Partial<Card> = {}): Card {
  return {
    id: 7357,
    name: "Anvil Node",
    handle: "anvil-node",
    card_kind: "validator",
    bio: "",
    trust_score: 50,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: false,
    claim_target:
      chain === null ? null : { entity_type: "validator", entity_id: 9, chain_slug: chain },
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    viewer_attestation: null,
    messaging: { destination: "queue", operator: null },
    announcements: null,
    crest: { initials: "AN", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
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
      can_vouch: denied(),
      can_stand_behind: denied(),
      can_report: denied(),
    },
    social_proof: null,
    links: { self: "/v/anvil-node" },
    onchain_signals: signals,
    ...over,
  } as unknown as Card;
}

const THOR = () => makeCard("thorchain", THOR_SIGNALS);
const COSMOS = () => makeCard("cosmos", COSMOS_SIGNALS);
/** A claimed page: no claim target, a tier crest. A server before `onchain_signals.chain` names no chain on it. */
const CLAIMED_THOR = () => makeCard(null, THOR_SIGNALS, { is_claimed: true });
/** The same pages once the server names the chain of the figures. */
const named = (signals: OnchainSignals, slug: string, over: Partial<Card> = {}) =>
  makeCard(null, { ...signals, chain: { slug, name: slug } }, { is_claimed: true, ...over });
const NAMED_THOR = () => named(THOR_SIGNALS, "thorchain");
const NAMED_LOCKED_OUT = () => named({ ...COSMOS_SIGNALS, status: "jailed", jailed_count: 1 }, "cosmos");
/** One operator on two chains: the figures are THORChain's. */
const TWO_CHAINS = () =>
  named(THOR_SIGNALS, "thorchain", {
    chains: [
      { slug: "cosmos", name: "Cosmos Hub", operator_verified: true },
      { slug: "thorchain", name: "THORChain", operator_verified: true },
    ],
  });

describe("the shared words", () => {
  it("THORChain: bond providers and slash points; any other chain, or none: the Cosmos words", () => {
    expect(delegatorCountLabel("thorchain")).toBe("Bond providers");
    expect(jailedCountRow("thorchain", 150, "active")).toEqual({ label: "Slash points", value: "150" });
    expect(rankLabel("thorchain")).toBe("Rank by bond");
    for (const slug of ["cosmos", "osmosis", "near", "", null]) {
      expect(delegatorCountLabel(slug)).toBe("Delegators");
      expect(rankLabel(slug)).toBe("Rank by stake");
    }
  });

  it("a Cosmos lockout is a yes, never a count; nothing to say draws no line", () => {
    for (const slug of ["cosmos", "osmosis", "akash", "juno", "injective", "jackal", "cryptoorgchain", "dungeon"]) {
      expect(jailedCountRow(slug, 1, "inactive")).toEqual({ label: "Locked out now", value: "Yes" });
    }
    for (const count of [0, null]) {
      expect(jailedCountRow("cosmos", count, "inactive")).toBeNull();
      expect(jailedCountRow("thorchain", count, "active")).toBeNull();
      expect(jailedCountRow(null, count, null)).toBeNull();
    }
  });

  it("with no chain named, a lockout is never claimed, not even for a 1", () => {
    // It could be one slash point on a claimed THORChain page.
    for (const status of ["inactive", "jailed", "active", "unknown", null] as const) {
      expect(jailedCountRow(null, 1, status)).toEqual({ label: "Jailed Events", value: "1" });
    }
    expect(jailedCountRow(null, 150, "inactive")).toEqual({ label: "Jailed Events", value: "150" });
  });

  it("an unknown status never claims a lockout: the stored figure may be old", () => {
    for (const slug of ["cosmos", "osmosis", "injective"]) {
      expect(jailedCountRow(slug, 1, "unknown")).toEqual({ label: "Jailed Events", value: "1" });
      expect(jailedCountRow(slug, 1, null)).toEqual({ label: "Jailed Events", value: "1" });
      expect(jailedCountRow(slug, 1, "active")).toEqual({ label: "Jailed Events", value: "1" });
      expect(jailedCountRow(slug, 1, "jailed")).toEqual({ label: "Locked out now", value: "Yes" });
    }
  });

  it("only a Cosmos-type chain can claim one", () => {
    for (const slug of ["near", "polkadot", "solana", "a-new-chain", ""]) {
      expect(jailedCountRow(slug, 1, "inactive")).toEqual({ label: "Jailed Events", value: "1" });
    }
  });

  it("the card's chain slug: the crest first, else the claim target, else none", () => {
    expect(cardChainSlug(THOR())).toBe("thorchain");
    expect(cardChainSlug(CLAIMED_THOR())).toBeNull();
    const crest = { initials: "AN", monogram_color: "#8a8a8a", background_kind: "chain", background_value: "osmosis", image_url: null } as Card["crest"];
    expect(cardChainSlug(makeCard("thorchain", THOR_SIGNALS, { crest }))).toBe("osmosis");
  });

  it("a claimed page's chain comes from its figures", () => {
    expect(cardChainSlug(NAMED_THOR())).toBe("thorchain");
    expect(cardChainLabel(NAMED_THOR())).toBe("THORChain");
    expect(figuresChainSlug(NAMED_THOR())).toBe("thorchain");
  });

  it("a page on several chains is not named after one of them, but its figures are", () => {
    expect(cardChainSlug(TWO_CHAINS())).toBeNull();
    expect(figuresChainSlug(TWO_CHAINS())).toBe("thorchain");
  });

  it("the figures' own chain wins over the card's", () => {
    const card = makeCard("cosmos", { ...THOR_SIGNALS, chain: { slug: "thorchain", name: "THORChain" } });
    expect(figuresChainSlug(card)).toBe("thorchain");
  });

  it.each([null, undefined, { slug: "", name: "" }])("a missing chain (%s) falls back to the card's", (chain) => {
    const signals = { ...THOR_SIGNALS, chain } as OnchainSignals;
    expect(figuresChainSlug(makeCard("cosmos", signals))).toBe("cosmos");
    expect(figuresChainSlug(makeCard(null, signals))).toBeNull();
  });
});

describe("the entity page: Facts and the On-chain tab", () => {
  const page = (card: Card) =>
    render(<EntityProfile card={card} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed />);

  it("THORChain: Bond providers in Facts, Slash points in the tab, the Cosmos words nowhere", () => {
    const { container } = page(THOR());
    expect(screen.getByText("Bond providers")).toBeInTheDocument();
    expect(screen.getByText("Rank by bond")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("SLASH POINTS")).toBeInTheDocument();
    expect(screen.getByText("150")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Delegators|Jailed Events|JAILED EVENTS|Locked out now|LOCKED OUT NOW|Rank by stake/);
  });

  it("a Cosmos chain keeps Delegators and says Locked out now", () => {
    const { container } = page(COSMOS());
    expect(screen.getByText("Delegators")).toBeInTheDocument();
    expect(screen.getByText("Rank by stake")).toBeInTheDocument();
    expect(screen.getByText("LOCKED OUT NOW")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Bond providers|Slash points|SLASH POINTS|Rank by bond/);
  });

  it.each([["one chain", NAMED_THOR], ["several chains", TWO_CHAINS]])("a claimed THORChain page, %s: slash points, never a lockout", (_label, card) => {
    const { container } = page(card());
    expect(screen.getByText("Bond providers")).toBeInTheDocument();
    expect(screen.getByText("SLASH POINTS")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Jailed Events|JAILED EVENTS|LOCKED OUT NOW/);
  });

  it("a claimed Cosmos page that is locked out says so", () => {
    page(NAMED_LOCKED_OUT());
    expect(screen.getByText("LOCKED OUT NOW")).toBeInTheDocument();
    expect(screen.queryByText("JAILED EVENTS")).toBeNull();
  });

  it("a claimed THORChain page from a server that names no chain keeps the Cosmos words", () => {
    page(CLAIMED_THOR());
    expect(screen.getByText("Delegators")).toBeInTheDocument();
    expect(screen.getByText("Rank by stake")).toBeInTheDocument();
    expect(screen.getByText("JAILED EVENTS")).toBeInTheDocument();
  });
});

describe("the card's back face", () => {
  const back = (card: Card) =>
    render(<CardBackFace card={card} kindColor="var(--kind-validator)" flipped onFlip={() => {}} />);

  it("THORChain: Bond providers and Slash points", () => {
    const { container } = back(THOR());
    expect(screen.getByText("Bond providers")).toBeInTheDocument();
    expect(screen.getByText("Rank by bond")).toBeInTheDocument();
    expect(screen.getByText("Slash points")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Delegators|Jailed Events|Locked out now|Rank by stake/);
  });

  it("a Cosmos chain keeps Delegators and says Locked out now", () => {
    const { container } = back(COSMOS());
    expect(screen.getByText("Delegators")).toBeInTheDocument();
    expect(screen.getByText("Rank by stake")).toBeInTheDocument();
    expect(screen.getByText("Locked out now")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Bond providers|Slash points|Rank by bond/);
  });

  it("a claimed THORChain page: Bond providers and Slash points", () => {
    const { container } = back(NAMED_THOR());
    expect(screen.getByText("Bond providers")).toBeInTheDocument();
    expect(screen.getByText("Slash points")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Delegators|Jailed Events|Locked out now/);
  });

  it("a claimed THORChain page from a server that names no chain keeps the Cosmos words", () => {
    back(CLAIMED_THOR());
    expect(screen.getByText("Delegators")).toBeInTheDocument();
    expect(screen.getByText("Rank by stake")).toBeInTheDocument();
    expect(screen.getByText("Jailed Events")).toBeInTheDocument();
  });
});

describe("the Hall's validators panel", () => {
  const validator = (over: Partial<HallValidatorPreview> = {}): HallValidatorPreview => ({
    id: 1,
    moniker: "Anvil Node",
    logo_url: null,
    total_stake: "201234567890123",
    delegator_count: 4,
    uptime_30d: null,
    voting_power_rank: 7,
    commission_rate: "0.2",
    ...over,
  });
  const panel = (chain: string | null, count: number) =>
    render(<HallValidatorsPanel chain={chain} validators={[validator({ delegator_count: count })]} validatorCount={1} />);

  it("the THORChain Hall: bond providers", () => {
    const { container } = panel("thorchain", 4);
    expect(container.textContent).toContain("4 bond providers");
    expect(container.textContent).not.toContain("delegators");
  });

  it("a Cosmos Hall: delegators", () => {
    const { container } = panel("cosmos", 340);
    expect(container.textContent).toContain("340 delegators");
    expect(container.textContent).not.toContain("bond providers");
  });

  it("a Hall with no chain: delegators", () => {
    const { container } = panel(null, 340);
    expect(container.textContent).toContain("340 delegators");
  });
});
