/**
 * The stopped-network line (`card.chain_stopped`) and what the page still
 * shows once the server sends no figures. Child surfaces are stubbed; the
 * header, the line, Facts and the On-chain block are real.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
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
const panelProps = vi.hoisted(() => ({}) as Record<string, Record<string, unknown>>);
function spy(name: string) {
  function Spy(props: Record<string, unknown>) {
    panelProps[name] = props;
    return <div data-testid={name} />;
  }
  return Spy;
}
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: (p: Record<string, unknown>) => spy("pstream")(p) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({
  AnnouncementsPanel: (p: Record<string, unknown>) => spy("apanel")(p),
}));
vi.mock("@/components/entity/EntityTabs", () => ({
  EntityTabs: ({ backingPanel, reviewsPanel, announcementsPanel, activityPanel, watchersPanel, onchainPanel }: Record<string, React.ReactNode>) => (
    <div data-testid="tabs">
      {backingPanel}
      {reviewsPanel}
      {announcementsPanel}
      {activityPanel}
      {watchersPanel}
      {onchainPanel !== null && <section aria-label="On-chain tab">{onchainPanel}</section>}
    </div>
  ),
}));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({
  CardReviewsPanel: stub("reviews"),
}));
vi.mock("@/components/entity/panels/CardWatchersPanel", () => ({
  CardWatchersPanel: (p: Record<string, unknown>) => spy("watchers")(p),
}));
vi.mock("@/components/entity/LockedStreamPanel", () => ({ LockedStreamPanel: stub("locked") }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: stub("rail") }));
// The shared detail header's own pieces (Site Structure A §12): not under test here.
vi.mock("@/components/cards/Crest", () => ({ Crest: stub("crest") }));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: stub("watch") }));
vi.mock("@/components/profile/ReputationSummaryPanel", () => ({ ReputationSummaryPanel: stub("standing") }));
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
const { stoppedNetworkLine } = await import("@/components/entity/stopped-network-line");
const { validatorSearchText } = await import("@/lib/og/validator-search-text");

afterEach(cleanup);

const SHUT_DOWN = "The public chain list marks Stargaze as shut down. This page is kept for the record.";
const BY_TEAM = "Kujira's team stopped the chain in 2026. This page is kept for the record.";

const STARGAZE = { slug: "stargaze", name: "Stargaze" };
const KUJIRA = { slug: "kujira", name: "Kujira" };
const LISTED = { reason: "listed_as_shut_down", year: null };
const TEAM = { reason: "stopped_by_team", year: 2026 };

/** What the server sends for a stopped network's validator: no figures. */
function signals(overrides: Record<string, unknown> = {}) {
  return {
    status: "unknown",
    uptime_30d: null,
    commission_rate: null,
    voting_power_rank: null,
    total_stake: null,
    self_stake: null,
    delegator_count: null,
    jailed_count: 0,
    last_fetched_at: "2026-12-01 10:00:00",
    chain: KUJIRA,
    ...overrides,
  };
}

function card(overrides: Record<string, unknown> = {}) {
  return {
    id: 4355,
    name: "Anvil Validator",
    handle: "anvil-kujira-abc123",
    handle_is_machine_made: true,
    card_kind: "validator",
    is_claimed: false,
    claim_target: null,
    messaging: { destination: "queue", operator: null },
    trust_score: 50,
    reputation_tier: "neutral",
    flags: [],
    stats: [],
    chains: null,
    social_proof: null,
    announcements: null,
    viewer_attestation: null,
    viewer_has_endorsed: false,
    viewer_has_reviewed: false,
    endorse_unlock_hint: null,
    permissions: {},
    links: { self: "/v/anvil-kujira-abc123" },
    bio: "",
    crest: { initials: "AV", monogram_color: "#777777", background_kind: "tier", background_value: "neutral", image_url: null },
    chain: KUJIRA,
    chain_stopped: TEAM,
    onchain_signals: signals(),
    ...overrides,
  } as never;
}

function profile(c: never) {
  return <EntityProfile card={c} kindLabel="VALIDATOR" streamEmptyState={{ title: "", body: "" }} viewerAuthed={false} />;
}

describe("stoppedNetworkLine", () => {
  it("says a public list marks the network as shut down, by the server's name", () => {
    expect(stoppedNetworkLine(card({ chain: STARGAZE, chain_stopped: LISTED }))).toBe(SHUT_DOWN);
  });

  it("says the team stopped the chain, with the server's year", () => {
    expect(stoppedNetworkLine(card())).toBe(BY_TEAM);
  });

  it.each([
    ["a running network", { chain_stopped: null }],
    ["an older server (key absent)", { chain_stopped: undefined }],
    ["a reason this build does not know", { chain_stopped: { reason: "paused", year: 2026 } }],
    ["a team stop with no year", { chain_stopped: { reason: "stopped_by_team", year: null } }],
    ["no network named", { chain: null }],
    ["a blank network name", { chain: { slug: "kujira", name: "  " } }],
    ["a page that is not a validator", { card_kind: "project" }],
  ])("shows nothing for %s", (_label, overrides) => {
    expect(stoppedNetworkLine(card(overrides))).toBeNull();
  });
});

describe("a stopped network's validator page", () => {
  it("carries the line in the server's HTML, under the name and before the page body", () => {
    const html = renderToStaticMarkup(profile(card()));
    const line = BY_TEAM.replace(/'/g, "&#x27;");
    expect(html).toContain(line);
    expect(html.indexOf(line)).toBeGreaterThan(html.indexOf("</h1>"));
    expect(html.indexOf(line)).toBeLessThan(html.indexOf("</header>"));
  });

  it("has no claim box, rank, zero or lockout warning, and keeps reviews", () => {
    render(profile(card()));
    const text = document.body.textContent ?? "";
    expect(screen.queryByTestId("claim")).toBeNull();
    expect(text).not.toMatch(/Rank by|Locked out|Commission|Delegators|Total Stake|#\d/i);
    expect(screen.getByTestId("reviews")).toBeInTheDocument();
  });

  it("drops the On-chain tab when it has no figure left to show", () => {
    render(profile(card()));
    expect(screen.queryByRole("region", { name: "On-chain tab" })).toBeNull();
    expect(screen.queryByText("No stake figures yet.")).toBeNull();
  });

  it("keeps the On-chain tab for a past lockout count, never as a current lockout", () => {
    render(profile(card({ chain: STARGAZE, chain_stopped: LISTED, onchain_signals: signals({ jailed_count: 3 }) })));
    const tab = screen.getByRole("region", { name: "On-chain tab" });
    expect(tab).toHaveTextContent("JAILED EVENTS");
    expect(tab).toHaveTextContent("3");
    expect(document.body.textContent).not.toMatch(/Locked out/i);
  });

  it("leaves a running network's page as it was, On-chain tab included", () => {
    render(profile(card({ chain_stopped: null })));
    expect(screen.queryByText(/kept for the record/)).toBeNull();
    expect(screen.getByRole("region", { name: "On-chain tab" })).toHaveTextContent("No stake figures yet.");
  });
});

describe("a stopped network's page, the parts that spoke of a running one", () => {
  const UNCLAIMED_INVITE = /delivered when the operator claims/;

  it("says only that there are no vouches yet", () => {
    render(profile(card()));
    expect(screen.getByTestId("roster")).toHaveTextContent(/^No vouches yet\.$/);
  });

  it("offers no Message on an unclaimed page", () => {
    render(profile(card()));
    expect(screen.queryByTestId("message-validator")).toBeNull();
  });

  it("keeps Message on a claimed page: its operator can still be reached", () => {
    render(profile(card({ is_claimed: true, messaging: { destination: "operator", operator: null } })));
    expect(screen.getByTestId("message-validator")).toBeInTheDocument();
  });

  it("has no Facts box when the only row would be Status Unknown", () => {
    render(profile(card()));
    expect(screen.queryByRole("region", { name: "Facts" })).toBeNull();
  });

  it("keeps Facts for anything else, without the Status row", () => {
    render(profile(card({ onchain_signals: signals({ commission_rate: 0.05 }) })));
    const facts = screen.getByRole("region", { name: "Facts" });
    expect(facts).toHaveTextContent("5.00%");
    expect(facts).not.toHaveTextContent(/Status|Unknown/);
  });

  it("leaves a running network's vouch words, Message and Status as they were", () => {
    render(profile(card({ chain_stopped: null })));
    expect(screen.getByTestId("roster").textContent).toMatch(UNCLAIMED_INVITE);
    expect(screen.getByTestId("message-validator")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Facts" })).toHaveTextContent("Unknown");
  });

  it.each([
    ["Stargaze", { chain: STARGAZE, chain_stopped: LISTED }, SHUT_DOWN],
    ["Kujira", {}, BY_TEAM],
  ])("describes a %s page to search and shares with the approved sentence alone", (_name, overrides, sentence) => {
    const bio = "We have run validators since 2019 and we would like you to stake with us today.";
    expect(validatorSearchText(card({ ...overrides, bio })).description).toBe(sentence);
  });

  it("describes a running network's page as before", () => {
    expect(validatorSearchText(card({ chain_stopped: null })).description).not.toMatch(/kept for the record/);
  });
});

describe("a stopped network's page promises no operator", () => {
  const tabs = {
    page_stream: { can_post: false },
    announcements: { capabilities: {}, has_any: false },
  };

  it("tells the Activity, Watchers and Announcements tabs nobody will claim it", () => {
    render(profile(card(tabs)));
    expect(panelProps["pstream"]?.["unclaimed"]).toBe(false);
    expect(panelProps["watchers"]?.["noOperator"]).toBe(true);
    expect(panelProps["apanel"]?.["noOperator"]).toBe(true);
  });

  it("shows the plain empty line, not the locked stream, where there is no feed to read", () => {
    render(profile(card()));
    expect(screen.queryByTestId("locked")).toBeNull();
  });

  it.each([
    ["a running network", { chain_stopped: null }, true],
    ["a claimed page", { is_claimed: true, messaging: { destination: "operator", operator: null } }, false],
  ])("leaves %s as it was", (_name, overrides, unclaimed) => {
    render(profile(card({ ...tabs, ...overrides })));
    expect(panelProps["pstream"]?.["unclaimed"]).toBe(unclaimed);
    expect(panelProps["watchers"]?.["noOperator"]).toBe(false);
    expect(panelProps["apanel"]?.["noOperator"]).toBe(false);
  });

  it("keeps the locked stream on a running network", () => {
    render(profile(card({ chain_stopped: null })));
    expect(screen.getByTestId("locked")).toBeInTheDocument();
  });
});
