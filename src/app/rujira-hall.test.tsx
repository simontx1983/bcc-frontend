/**
 * The Rujira Hall is the Hall of a chain that stopped (Kujira), and is no
 * longer about it: nowhere does it show the old chain as its own. The words
 * that explain what became of Kujira stay.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { GroupTabKey } from "@/components/groups/GroupTabs";
import type { Card, GroupDetailResponse, HallItem } from "@/lib/api/types";

const api = vi.hoisted(() => ({ getGroup: vi.fn(), getHall: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated", data: null }), getSession: async () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(), notFound: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/client", () => ({ tokenFromSession: () => null }));
vi.mock("@/lib/api/groups-detail-endpoints", () => ({ getGroup: api.getGroup, getGroupFeed: vi.fn() }));
vi.mock("@/lib/api/halls-endpoints", () => ({ getHall: api.getHall }));
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => null }));
vi.mock("@/components/halls/HallMembershipControls", () => ({ HallMembershipControls: () => null }));
vi.mock("@/components/halls/HallAllCollectionsLink", () => ({ HallAllCollectionsLink: () => null }));
vi.mock("@/components/halls/HallChainContent", () => ({ HallCollectionsPanel: () => null, HallValidatorsPanel: () => null }));
vi.mock("@/components/groups/GroupFeedSection", () => ({ GroupFeedSection: () => null }));
vi.mock("@/components/groups/GroupMembershipStrip", () => ({ GroupMembershipStrip: () => null }));
vi.mock("@/components/groups/GroupMembershipAdmin", () => ({ GroupMembershipAdmin: () => null }));
vi.mock("@/components/groups/GroupMembersStrip", () => ({ GroupMembersStrip: () => null }));
vi.mock("@/components/groups/GroupTabs", () => ({
  GroupTabs: ({ initialTab, aboutPanel }: { initialTab: GroupTabKey; aboutPanel: ReactNode }) => <div data-testid="tabs">{initialTab === "about" ? aboutPanel : null}</div>,
}));

const { CommunityDetail } = await import("@/app/(main)/(app)/communities/[slug]/community-detail");
const { CardFactory } = await import("@/components/cards/CardFactory");
const { CommunityFilters } = await import("@/components/communities/CommunityFilters");
const { HallsList } = await import("@/components/communities/HallsTabPanel");
const { chainOptions } = await import("@/lib/communities/chain-catalog");
const { groupCardData } = await import("@/lib/og/group-card-data");

beforeAll(() => {
  window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener: () => {}, removeEventListener: () => {} })) as never;
});
beforeEach(() => api.getHall.mockResolvedValue(null));
afterEach(cleanup);

const STORED = "The open community for everyone who uses Rujira.";
const denied = { allowed: false, unlock_hint: null, reason_code: null };

function hall(name: string, chain: string, description: string) {
  const card = {
    id: 6710, name, handle: "x-hall", card_kind: "community", kicker: "HALL", card_tier: null, rank_label: null, is_in_good_standing: false, flags: [],
    bio: description, trust_score: 0, crest: { initials: "H", image_url: null }, stats: [],
    permissions: { can_vouch: denied, can_review: denied, can_watch: denied, can_endorse: denied, can_post_as_entity: false, can_edit_bio: false, can_edit_image: denied },
    social_proof: null, links: { self: "/communities/x-hall" },
    community_dossier: { type: "hall", privacy: "open", member_count: 1, verification: null, chain_tag: chain, trust_min: null, collection_stats: null, viewer_is_member: false, viewer_membership_status: "none", can_join: denied, can_request_join: denied },
  } as unknown as Card;
  return {
    id: 6710, slug: "x-hall", name, type: "hall", privacy: "open", description, image_url: null, member_count: 1, activity: { heat: null, heat_label: null },
    verification: null, chain_tag: chain, trust_min: null, collection_stats: null, viewer_membership: null, card,
  } as unknown as GroupDetailResponse;
}
const RUJIRA = hall("Rujira Hall", "kujira", STORED);
const AKASH = hall("Akash Hall", "akash", "Ask us about deployments.");

describe("the Rujira Hall", () => {
  it("the plain list of Halls, drawn when one comes without its card, doesn't name the stopped chain", () => {
    const item = (id: number, name: string, chain: string | null) =>
      ({ id, slug: `hall-${id}`, name, chain, member_count: 1, validator_count: null, viewer_membership: null, links: { self: `/halls/hall-${id}` }, card: null }) as unknown as HallItem;
    render(<HallsList items={[item(1, "Rujira Hall", "kujira"), item(2, "Akash Hall", "akash"), item(3, "Builders Hall", null)]} />);
    expect(screen.getAllByRole("link").map((link) => link.querySelector("span")?.textContent)).toEqual(["HALL", "AKASH", "GENERAL"]);
  });

  it.each(["stream", "about"] as const)("its page (%s) shows our text and its sentence, and no chain", async (initialTab) => {
    api.getGroup.mockResolvedValue(RUJIRA);
    const { container } = render(<>{(await CommunityDetail({ slug: "rujira-hall", initialTab })) as ReactNode}</>);
    const text = screen.getByRole("region", { name: "About Rujira Hall" });
    expect(text).toHaveTextContent("Kujira lives on as Rujira.");
    expect(within(screen.getByRole("region", { name: "Facts" })).queryByText("Chain")).toBeNull();
    if (initialTab === "about") expect(screen.getByText(STORED)).toBeInTheDocument();
    text.remove();
    expect(container.textContent).not.toMatch(/kujira/i);
  });

  it("another Hall's page still names its chain, in the header, the facts and the About tab", async () => {
    api.getGroup.mockResolvedValue(AKASH);
    render(<>{(await CommunityDetail({ slug: "akash-hall", initialTab: "about" })) as ReactNode}</>);
    // The fourth is the first word of the heading.
    expect(screen.getAllByText("Akash")).toHaveLength(4);
  });

  it.each([
    ["kujira", "HALL"],
    ["akash", "AKASH"],
    [null, "GENERAL"],
  ])("when only the Hall's own record can be read, chain %s is called %s", async (chain, label) => {
    api.getGroup.mockRejectedValue(new Error("down"));
    api.getHall.mockResolvedValue({ id: 6710, name: "Some Hall", chain, member_count: 1, chain_profile: null, viewer_membership: null, collections: [], validators: [], validator_count: 0 });
    const { container } = render(<>{(await CommunityDetail({ slug: "x-hall", initialTab: "stream" })) as ReactNode}</>);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/kujira/i);
  });

  it("its card has the stored sentence and no chain, front or back; another Hall's names its chain on both", () => {
    const rujira = render(<CardFactory card={RUJIRA.card} />).container.textContent ?? "";
    expect(rujira.split(STORED)).toHaveLength(3);
    expect(rujira).not.toMatch(/kujira|CHAIN(?! HALL)/i);
    cleanup();
    const akash = (render(<CardFactory card={AKASH.card} />).container.textContent ?? "").replace(/Akash Hall/gu, "");
    expect(akash.match(/Akash/gu)).toHaveLength(2);
  });

  it("its share picture has no chain", () => {
    expect(groupCardData(RUJIRA).chips.map((chip) => chip.text)).toEqual(["1 MEMBER"]);
    expect(groupCardData(AKASH).chips.map((chip) => chip.text)).toEqual(["1 MEMBER", "AKASH"]);
  });

  it("an old link that filters by the chain still shows which one, though the list doesn't offer it", () => {
    render(<CommunityFilters path="/explore" chain="kujira" q="" chains={chainOptions(["akash", "kujira"])} />);
    expect(screen.getByRole("combobox")).toHaveValue("kujira");
    cleanup();
    render(<CommunityFilters path="/explore" chain={null} q="" chains={chainOptions(["akash", "kujira"])} />);
    expect(within(screen.getByRole("combobox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["All chains", "Akash"]);
  });
});
