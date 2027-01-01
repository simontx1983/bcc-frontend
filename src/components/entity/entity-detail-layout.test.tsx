/**
 * Site Structure A §12, D2: validator, project and creator pages on the ONE
 * detail layout (hero option B, Phillip 2026-11-25).
 *   1. REGRESSION GUARD: the page-image edit moved from the hero card to the
 *      header crest. A claimer (`can_edit_image` allowed) gets upload and
 *      remove on it; anyone else gets a read-only crest;
 *   2. the header: kind word, Watch, Share and the card's counts
 *      (four or more go two across on a phone). No chain chip: page cards
 *      carry no single-chain field yet;
 *   3. the claim callout sits under the header, above the tabs;
 *   4. the side column: Standing, About, Facts (status, commission, rank,
 *      delegators — never stake amounts or dates), the page's own blocks,
 *      Act on this page;
 *   5. the Reviews tab opens with the review callout; Delegators shows only
 *      when the group block has something in it; Gallery only on creator
 *      pages.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Card, CardStat, OnchainSignals } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "1" } } }),
  getSession: async () => null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/v/anvil",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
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

// Everything but the layout, the real crest and the real tab strip is a marker.
vi.mock("@/components/announcements/AnnouncementsSection", () => ({ AnnouncementsSection: stub("atop") }));
vi.mock("@/components/announcements/AnnouncementsPanel", () => ({ AnnouncementsPanel: stub("apanel") }));
// The rail stays a marker; its last `subject` is kept for the handle checks.
const rail = vi.hoisted(() => ({ subject: null as string | null }));
vi.mock("@/components/layout/FileRail", () => ({
  FileRail: (props: { subject: string }) => {
    rail.subject = props.subject;
    return <div data-testid="rail" />;
  },
}));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => <button type="button">Share</button> }));
vi.mock("@/components/entity/EntityWatchButton", () => ({ EntityWatchButton: () => <button type="button">Watch</button> }));
vi.mock("@/components/profile/AttestationActionCluster", () => ({
  AttestationActionCluster: (p: { targetName: string }) => <div data-testid="attestation-cluster" data-name={p.targetName} />,
}));
vi.mock("@/components/messages/MessageValidatorButton", async (original) => ({
  ...(await original<object>()),
  MessageValidatorButton: stub("message-validator"),
}));
vi.mock("@/components/profile/ReputationSummaryPanel", () => ({ ReputationSummaryPanel: stub("standing") }));
vi.mock("@/components/disputes/DisputeCallout", () => ({ DisputeCallout: stub("dispute") }));
const review = vi.hoisted(() => ({ caution: undefined as unknown }));
vi.mock("@/components/review/ReviewCallout", () => ({
  ReviewCallout: (props: { cautionPermission?: unknown }) => {
    review.caution = props.cautionPermission;
    return <div data-testid="review-callout" />;
  },
}));
vi.mock("@/components/claim/ClaimCallout", () => ({ ClaimCallout: stub("claim") }));
vi.mock("@/components/profile/AttestationRoster", () => ({ StreamedAttestationRoster: stub("roster") }));
vi.mock("@/components/entity/panels/CardReviewsPanel", () => ({ CardReviewsPanel: stub("reviews") }));
vi.mock("@/components/entity/panels/CardWatchersPanel", () => ({ CardWatchersPanel: stub("watchers") }));
vi.mock("@/components/entity/panels/PageStreamPanel", () => ({ PageStreamPanel: stub("pstream") }));
vi.mock("@/components/entity/LockedStreamPanel", () => ({ LockedStreamPanel: stub("locked") }));
vi.mock("@/components/entity/panels/DelegatorGroupPanel", () => ({ DelegatorGroupPanel: stub("delegators") }));
vi.mock("@/components/entity/ChainTabs", () => ({ ChainTabs: stub("chains") }));

const { EntityProfile } = await import("@/components/entity/EntityProfile");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

const ALLOW = { allowed: true, unlock_hint: null, reason_code: null };
const DENY = { allowed: false, unlock_hint: null, reason_code: "not_owner" };

const stat = (key: string, label: string, raw: number): CardStat => ({ key, label, value: String(raw), raw, format: "count" });

const SIGNALS: OnchainSignals = {
  status: "active",
  uptime_30d: 0.999,
  commission_rate: 0.05,
  voting_power_rank: 12,
  total_stake: "1500000",
  self_stake: "25000",
  delegator_count: 340,
  jailed_count: 0,
  last_fetched_at: "2026-11-30T10:00:00Z",
} as OnchainSignals;

function card(overrides: Record<string, unknown> = {}): Card {
  return {
    id: 77,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    kicker: "",
    bio: "Plain-English notes on every upgrade.",
    is_claimed: true,
    claim_target: null,
    trust_score: 72,
    reputation_tier: "trusted",
    reputation_tier_label: "Trusted",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    stats: [stat("trust", "Trust", 72), stat("followers", "Watchers", 31), stat("reviews", "Reviews", 6), stat("endorsements", "Vouches", 14)],
    social_proof: null,
    announcements: null,
    page_stream: null,
    delegator_group: null,
    chains: null,
    onchain_signals: SIGNALS,
    viewer_attestation: null,
    viewer_has_endorsed: false,
    viewer_has_reviewed: false,
    endorse_unlock_hint: null,
    member_dossier: null,
    community_dossier: null,
    crest: {
      initials: "AV",
      monogram_color: "#777777",
      // The server's real page-card crest: keyed by trust tier. Only
      // community cards ever send background_kind "chain".
      background_kind: "tier",
      background_value: "trusted",
      image_url: "https://img.example/anvil.png",
      image_fallback_url: null,
    },
    permissions: {
      can_vouch: ALLOW,
      can_stand_behind: ALLOW,
      can_report: ALLOW,
      can_edit_image: DENY,
    },
    links: { self: "/v/anvil" },
    ...overrides,
  } as unknown as Card;
}

function renderPage(c: Card, extra: { galleryPanel?: ReactNode; side?: ReactNode; viewerAuthed?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EntityProfile
        card={c}
        kindLabel="VALIDATOR"
        streamEmptyState={{ title: "Quiet", body: "Nothing yet." }}
        viewerAuthed
        {...extra}
      />
    </QueryClientProvider>,
  );
}

describe("1. regression guard: the page-image edit moved from the hero card to the header crest", () => {
  it("a claimer (can_edit_image allowed) can upload and remove the page image from the header crest", () => {
    const c = card();
    renderPage(card({ permissions: { ...c.permissions, can_edit_image: ALLOW } }));
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("button", { name: "Update avatar" })).toBeInTheDocument();
    expect(within(header).getByLabelText("Upload new avatar")).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: /remove/i })).toBeInTheDocument();
  });

  it("anyone else sees the crest read-only: no upload, no remove", () => {
    renderPage(card());
    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("button", { name: "Update avatar" })).toBeNull();
    expect(within(header).queryByLabelText("Upload new avatar")).toBeNull();
    expect(within(header).queryByRole("button", { name: /remove/i })).toBeNull();
    // The crest itself still shows: here the page's image (the fixture has one).
    expect(header.querySelector('img[src="https://img.example/anvil.png"]')).not.toBeNull();
  });

  it("the header draws the crest at header size, not the card's 108px", () => {
    renderPage(card());
    const header = screen.getByRole("banner");
    expect(header.querySelector('[style*="width: 64px"]')).not.toBeNull();
    expect(header.querySelector('[style*="width: 108px"]')).toBeNull();
  });
});

describe("the review form", () => {
  it("gets the card's own answer about Caution", () => {
    const can_review_caution = { allowed: false, unlock_hint: null, reason_code: "points_required", points: 1.2, minimum: 3 };
    renderPage(card({ permissions: { ...card().permissions, can_review_caution } }));
    fireEvent.click(screen.getByRole("tab", { name: /Reviews/ }));
    expect(screen.getByTestId("review-callout")).toBeInTheDocument();
    expect(review.caution).toBe(can_review_caution);
  });
});

describe("2. the header", () => {
  it("A6: a percent-encoded page handle reads decoded in the header and the file rail", () => {
    const raw = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";
    const { container } = renderPage(card({ handle: raw, links: { self: `/v/${raw}` } }));
    const header = screen.getByRole("banner");
    expect(within(header).getByText("@perseverance-🇩🇪-juno-9dgnc2")).toBeInTheDocument();
    expect(rail.subject).toBe("@PERSEVERANCE-🇩🇪-JUNO-9DGNC2");
    // Display only: no percent-encoding left on screen.
    expect(container.textContent).not.toMatch(/%[0-9a-f]{2}/i);
  });

  it("kind word, Watch, the Vouch cluster, the dots; no chain chip on a real page card", () => {
    renderPage(card({ chains: null, claim_target: null }));
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("heading", { level: 1, name: "Anvil Validator" })).toBeInTheDocument();
    expect(within(header).getByText("validator")).toBeInTheDocument();
    // The tier-keyed crest is not a chain: it must not surface as a chip.
    expect(within(header).queryByText(/trusted|cosmos/i)).toBeNull();
    expect(within(header).getByRole("button", { name: "Watch" })).toBeInTheDocument();
    expect(within(header).getByTestId("attestation-cluster")).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "More actions" })).toBeInTheDocument();
    expect(within(header).queryByText("Unclaimed")).toBeNull();
  });

  it("signed out, Watch, Message and the Vouch cluster share the header's one row, in that order", () => {
    renderPage(card(), { viewerAuthed: false });
    const header = screen.getByRole("banner");
    const watch = within(header).getByRole("button", { name: "Watch" });
    const message = within(header).getByTestId("message-validator");
    const cluster = within(header).getByTestId("attestation-cluster");
    expect(watch.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(message.compareDocumentPosition(cluster) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const row = watch.closest("[data-header-actions]");
    expect(row).not.toBeNull();
    for (const item of [watch, message, cluster]) expect(item.closest("[data-header-actions]")).toBe(row);
  });

  it("the card's four counts, two across on a phone", () => {
    const { container } = renderPage(card());
    const labels = Array.from(container.querySelectorAll("header dl dt")).map((dt) => dt.textContent);
    expect(labels).toEqual(["Trust", "Reviews", "Vouches", "Watchers"]);
    expect(container.querySelector("header dl")?.className).toContain(
      "grid-cols-[repeat(2,minmax(0,8.75rem))] sm:grid-cols-[repeat(4,minmax(0,8.75rem))]",
    );
  });

  it("an active trust warning: a chip on phones that jumps to Standing (the project owner, 2026-12-02)", () => {
    renderPage(card({ negative_signals: { under_review: true, divergence_state: null, volatile: false, unresolved_claims_count: 0 }, flags: [] }));
    const chip = within(screen.getByRole("banner")).getByRole("link", { name: "Under review: see Standing" });
    expect(chip).toHaveAttribute("href", "#standing");
    expect(chip.textContent).toBe("Under review");
    // Phones and tablets only: from lg the Standing block is beside the tabs.
    expect(chip.className.split(" ")).toContain("lg:hidden");
    expect(document.getElementById("standing")).toBe(screen.getByRole("region", { name: "Standing" }));
  });

  it("a locked-out validator's chip jumps to Facts, the block that says Locked out (Standing never does)", () => {
    renderPage(card({ onchain_signals: { ...SIGNALS, status: "jailed" }, flags: [] }));
    const chip = within(screen.getByRole("banner")).getByRole("link", { name: "Locked out by its network: see Facts" });
    expect(chip).toHaveAttribute("href", "#facts");
    expect(chip.textContent).toBe("Locked out by its network");
    const facts = screen.getByRole("region", { name: "Facts" });
    expect(document.getElementById("facts")).toBe(facts);
    expect(within(facts).getByText("Locked out")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Standing" })).queryByText(/jailed/i)).toBeNull();
  });

  it("no active warning, no chip: a rating swing alone stays in the Standing panel", () => {
    renderPage(card({ negative_signals: { under_review: false, divergence_state: "diverged", volatile: true, unresolved_claims_count: 0 }, flags: [] }));
    expect(within(screen.getByRole("banner")).queryByRole("link", { name: /: see / })).toBeNull();
  });

  it("an unclaimed page with no warning does not repeat its ownership status in a header chip", () => {
    renderPage(card({ is_claimed: false, negative_signals: { under_review: false, divergence_state: null, volatile: false, unresolved_claims_count: 0 }, flags: [] }));
    const header = within(screen.getByRole("banner"));
    expect(header.queryByText("Unclaimed")).toBeNull();
    expect(header.queryByRole("link", { name: /: see / })).toBeNull();
  });

  it("an unclaimed page keeps its claim callout and next action", () => {
    renderPage(card({ is_claimed: false, claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" } }));
    expect(screen.getByTestId("claim")).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).queryByText("Unclaimed")).toBeNull();
  });
});

describe("3. the claim callout", () => {
  it("sits under the header, above the tabs, on an unclaimed page", () => {
    renderPage(card({ is_claimed: false, claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" } }));
    const claim = screen.getByTestId("claim");
    const tabs = screen.getByRole("tablist");
    expect(claim.compareDocumentPosition(screen.getByRole("banner")) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(claim.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is absent on a claimed page", () => {
    renderPage(card());
    expect(screen.queryByTestId("claim")).toBeNull();
  });
});

describe("2b. the menu beside the name (project owner, 2026-12-26)", () => {
  const HIDDEN = { allowed: false, unlock_hint: null, reason_code: null };
  const LOCKED = { allowed: false, unlock_hint: "Reach Neutral standing to vouch.", reason_code: "tier" };
  const OPERATOR = { destination: "operator", operator: null };
  const may = (permissions: Record<string, unknown>) => ({ permissions: { ...card().permissions, ...permissions } });
  const header = () => screen.getByRole("banner");
  const dots = () => within(header()).queryByRole("button", { name: "More actions" });
  const row = () => header().querySelector("[data-header-actions]") as HTMLElement;
  const open = () => {
    fireEvent.click(dots()!);
    return screen.getAllByRole("menuitem").map((item) => item.textContent);
  };

  it("a visitor who can vouch: Watch and the cluster in the row, Message and Share in the menu", () => {
    renderPage(card({ messaging: OPERATOR, ...may({ can_message: ALLOW }) }));
    expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toContainElement(dots());
    expect(within(row()).getByRole("button", { name: "Watch" })).toBeInTheDocument();
    // The page's name, for the question before a vouch is removed.
    expect(within(row()).getByTestId("attestation-cluster")).toHaveAttribute("data-name", "Anvil Validator");
    expect(within(row()).queryByTestId("message-validator")).toBeNull();
    expect(within(header()).queryByRole("button", { name: "Share" })).toBeNull();
    expect(open()).toEqual(["MESSAGE OPERATOR", "SHARE"]);
    expect(screen.getByRole("menuitem", { name: "MESSAGE OPERATOR" })).toHaveAttribute(
      "href",
      "/messages/new?to_page=77&to_kind=validator",
    );
  });

  it("the same with a locked Vouch, which is still shown", () => {
    renderPage(card(may({ can_vouch: LOCKED, can_stand_behind: LOCKED })));
    expect(dots()).toBeInTheDocument();
  });

  it("a message that can't be sent says why in the menu; one that is not offered is not there", () => {
    const off = { allowed: false, unlock_hint: "Turn messages on in Settings.", reason_code: "sender_chat_disabled" };
    renderPage(card({ messaging: OPERATOR, ...may({ can_message: off }) }));
    expect(open()).toHaveLength(2);
    const message = screen.getAllByRole("menuitem")[0]!;
    expect(message).toHaveAttribute("aria-disabled", "true");
    expect(message).toHaveTextContent("MESSAGE OPERATOR");
    expect(screen.getByRole("menu")).toHaveTextContent("Turn messages on in Settings.");
    cleanup();

    renderPage(card({ messaging: { destination: "unavailable", operator: null } }));
    open();
    expect(screen.getByRole("menu")).toHaveTextContent("Messaging temporarily unavailable");
    cleanup();

    renderPage(card({ messaging: OPERATOR, ...may({ can_message: DENY }) }));
    expect(open()).toEqual(["SHARE"]);
  });

  it.each(["project", "creator"])("a %s page has no messages: only Share", (kind) => {
    renderPage(card({ card_kind: kind, messaging: OPERATOR, ...may({ can_message: ALLOW }) }));
    expect(open()).toEqual(["SHARE"]);
  });

  it.each([
    ["signed out", {}, false],
    ["the page's own people", may({ can_vouch: HIDDEN, can_stand_behind: HIDDEN }), true],
    ["nobody owns the page", { messaging: { destination: "queue", operator: null } }, true],
  ])("%s: few buttons, so no menu, and Share and Message stay in the row", (_who, overrides, viewerAuthed) => {
    renderPage(card(overrides), { viewerAuthed });
    expect(dots()).toBeNull();
    expect(within(header()).getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(within(row()).getByTestId("message-validator")).toBeInTheDocument();
  });
});

describe("4. the side column", () => {
  it("Standing, About, Facts, the page's own blocks, and the owner's Act on this page", () => {
    renderPage(card({ permissions: { ...card().permissions, can_open_dispute: ALLOW } }), { side: <section aria-label="Team">team</section> });
    const aside = screen.getByRole("complementary");
    const blocks = within(aside).getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(blocks).toEqual(["Standing", "About", "Facts", "Team", "Act on this page"]);
    expect(within(aside).getByTestId("standing")).toBeInTheDocument();
    const act = within(aside).getByRole("region", { name: "Act on this page" });
    expect(within(act).getByTestId("dispute")).toBeInTheDocument();
  });

  it("no Act on this page without a dispute to open (Vouch is in the header only)", () => {
    renderPage(card(), {
      side: <section aria-label="Team">team</section>,
    });
    const aside = screen.getByRole("complementary");
    const blocks = within(aside).getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(blocks).toEqual(["Standing", "About", "Facts", "Team"]);
  });

  it("Facts: status, commission, rank and delegators; never stake amounts, dates or a chain row", () => {
    renderPage(card());
    const facts = screen.getByRole("region", { name: "Facts" });
    const text = facts.textContent ?? "";
    for (const fact of ["Active", "5.00%", "#12", "340"]) expect(text).toContain(fact);
    expect(text).not.toMatch(/(Total|Self) Stake|1\.5M|25K|SYNCED|2026|Uptime|Chain|trusted/i);
  });

  it("no About block for an empty bio; no Facts for a page with no on-chain data", () => {
    renderPage(card({ bio: "  ", onchain_signals: null }));
    const blocks = within(screen.getByRole("complementary"))
      .getAllByRole("region")
      .map((r) => r.getAttribute("aria-label"));
    expect(blocks).toEqual(["Standing"]);
  });
});

describe("5. tabs", () => {
  it("the Reviews tab opens with the review callout above the list", () => {
    renderPage(card());
    fireEvent.click(screen.getByRole("tab", { name: "Reviews" }));
    const panel = screen.getByRole("tabpanel");
    const callout = within(panel).getByTestId("review-callout");
    const list = within(panel).getByTestId("reviews");
    expect(callout.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Delegators only when the group block has something in it", () => {
    const empty = { group: null, can_create: false, options: [], unavailable_reason: null, can_edit_min_stake: false };
    renderPage(card({ delegator_group: empty }));
    expect(screen.queryByRole("tab", { name: "Delegators" })).toBeNull();
    cleanup();
    renderPage(card({ delegator_group: { ...empty, unavailable_reason: "Not open yet." } }));
    fireEvent.click(screen.getByRole("tab", { name: "Delegators" }));
    expect(screen.getByTestId("delegators")).toBeInTheDocument();
  });

  it("the On-chain tab holds the on-chain block, and no tab without the data", () => {
    renderPage(card());
    fireEvent.click(screen.getByRole("tab", { name: "On-chain" }));
    const panel = screen.getByRole("tabpanel");
    // The figures Facts does not show (SIGNALS: total stake, self stake). Its
    // figure has no block counts, so no block figure shows.
    expect(within(panel).queryByText(/^BLOCKS /)).toBeNull();
    expect(within(panel).getByText("TOTAL STAKE")).toBeInTheDocument();
    expect(within(panel).getByText("SELF STAKE")).toBeInTheDocument();
    cleanup();
    renderPage(card({ onchain_signals: null }));
    expect(screen.queryByRole("tab", { name: "On-chain" })).toBeNull();
  });

  it("Gallery only when the creator route passes one", () => {
    renderPage(card({ card_kind: "creator" }));
    expect(screen.queryByRole("tab", { name: "Gallery" })).toBeNull();
    cleanup();
    renderPage(card({ card_kind: "creator" }), { galleryPanel: <div data-testid="gallery" /> });
    fireEvent.click(screen.getByRole("tab", { name: "Gallery" }));
    expect(screen.getByTestId("gallery")).toBeInTheDocument();
  });
});
