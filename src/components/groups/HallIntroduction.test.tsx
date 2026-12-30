/** A Hall's introduction: what is drawn, and where it stands for whom. */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GroupTabKey } from "@/components/groups/GroupTabs";
import type { GroupDetailResponse } from "@/lib/api/types";
import { HALL_INTRODUCTIONS } from "@/lib/communities/hall-introductions";
import { asHallGroup } from "@/lib/communities/hall-words";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => null }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: () => null }));
vi.mock("@/components/groups/GroupFeedSection", () => ({ GroupFeedSection: () => <p>the posts</p> }));
vi.mock("@/components/groups/GroupMembershipAdmin", () => ({ GroupMembershipAdmin: () => null }));
vi.mock("@/components/groups/GroupMembersStrip", () => ({ GroupMembersStrip: () => null }));
vi.mock("@/components/groups/GroupMembershipStrip", () => ({ GroupMembershipStrip: () => null }));
// The open tab, as the real strip draws it. A press on About shows its panel
// before the new address has loaded: `h.pressed` stands for that moment.
const h = vi.hoisted(() => ({ pressed: false }));
vi.mock("@/components/groups/GroupTabs", () => ({
  GroupTabs: ({ initialTab, streamPanel, aboutPanel }: { initialTab: GroupTabKey; streamPanel: ReactNode; aboutPanel: ReactNode }) => (
    <div data-testid="tabs">{h.pressed || initialTab === "about" ? aboutPanel : initialTab === "stream" ? streamPanel : null}</div>
  ),
}));

const { GroupDetailShell } = await import("@/components/groups/GroupDetailShell");

afterEach(() => {
  cleanup();
  h.pressed = false;
});

const AKASH = HALL_INTRODUCTIONS.find((e) => e.name === "Akash Hall")!;
const SENTENCE = "The open community for everyone on Akash.";
const GENERATED = "The Akash union hall — an open floor for everyone on Akash. Auto-managed.";

/** The page's group, as community-detail.tsx hands it over. */
function shown(over: Record<string, unknown> = {}): GroupDetailResponse {
  return asHallGroup({
    id: AKASH.groupId,
    slug: "akash-hall",
    name: AKASH.name,
    type: "hall",
    privacy: "open",
    description: GENERATED,
    image_url: null,
    member_count: 1,
    activity: { heat: null, heat_label: null },
    verification: null,
    chain_tag: "akash",
    trust_min: null,
    collection_stats: null,
    viewer_membership: null,
    card: { card_kind: "community", name: AKASH.name, kicker: "HALL", bio: GENERATED, stats: [], crest: { image_url: null }, community_dossier: { type: "hall", chain_tag: "akash" } },
    ...over,
  } as unknown as GroupDetailResponse);
}

const member = { viewer_membership: { is_member: true, is_primary: false } };
const notMember = { viewer_membership: { is_member: false, is_primary: false } };
const page = (over: Record<string, unknown> = {}, tab: GroupTabKey = "stream") => (
  <GroupDetailShell group={shown(over)} initialTab={tab} aboutSupplement={<p>the chain</p>} />
);
const boxes = () => screen.queryAllByRole("region", { name: "About Akash Hall" });
const inTabs = () => within(screen.getByTestId("tabs")).queryAllByRole("region", { name: "About Akash Hall" });
/** The short About block of the side column: named "About" alone, not "About Akash Hall". */
const sideAbout = () => screen.queryByRole("region", { name: "About" });

describe("a Hall's introduction", () => {
  it.each([
    ["a visitor", {}],
    ["someone who hasn't joined", notMember],
  ])("stands above the posts for %s, whole, and once", (_who, over) => {
    render(page(over));
    expect(boxes()).toHaveLength(1);
    expect(inTabs()).toHaveLength(0);
    const box = boxes()[0]!;
    expect(box.compareDocumentPosition(screen.getByTestId("tabs")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const paragraph of AKASH.paragraphs) expect(within(box).getByText(paragraph)).toBeInTheDocument();
    expect(within(box).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(AKASH.questions.map((q) => q.question));
    expect(within(box).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(AKASH.links.flatMap((row) => row.links.map((link) => link.href)));
    expect(
      within(box).getByText("Written by Blue Collar Crypto from public sources, last changed 27 December 2026. This is information, not advice."),
    ).toBeInTheDocument();
    // The short block beside the posts would say less than the text above.
    expect(sideAbout()).toBeNull();
  });

  it("isn't above the posts for a member, who has the short block beside them", () => {
    render(page(member));
    expect(boxes()).toHaveLength(0);
    expect(screen.getByText("the posts")).toBeInTheDocument();
    expect(sideAbout()).toBeInTheDocument();
    expect(screen.getByText(SENTENCE)).toBeInTheDocument();
  });

  it.each([
    ["a member", member],
    ["a visitor", {}],
  ])("is on the About tab for %s, once, with the plain sentence and the chain below it", (_who, over) => {
    render(page(over, "about"));
    expect(boxes()).toHaveLength(1);
    expect(inTabs()).toHaveLength(1);
    expect(boxes()[0]!.compareDocumentPosition(screen.getByText("the chain")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByText(SENTENCE)).toHaveLength(1);
    expect(sideAbout()).toBeNull();
  });

  it("leaves the page above the posts when somebody joins while it is open", () => {
    // HallMembershipControls refreshes the page after a join.
    const { rerender } = render(page(notMember));
    expect(boxes()).toHaveLength(1);
    rerender(page(member));
    expect(boxes()).toHaveLength(0);
    rerender(page(member, "about"));
    expect(inTabs()).toHaveLength(1);
  });

  it("is on the page once in the moment a visitor has pressed About, and a member has it there at once", () => {
    h.pressed = true;
    render(page({}));
    expect(boxes()).toHaveLength(1);
    expect(inTabs()).toHaveLength(0);
    cleanup();
    render(page(member));
    expect(boxes()).toHaveLength(1);
    expect(inTabs()).toHaveLength(1);
  });

  it("is on the About tab of a Hall without a chain block too", () => {
    render(<GroupDetailShell group={shown(member)} initialTab="about" />);
    expect(inTabs()).toHaveLength(1);
  });

  it("isn't on the Members tab", () => {
    render(page({}, "members"));
    expect(boxes()).toHaveLength(0);
    expect(sideAbout()).toBeInTheDocument();
  });

  it.each(["stream", "about"] as const)("makes room for a description someone wrote (%s)", (tab) => {
    render(page({ description: "Ask us about deployments." }, tab));
    expect(boxes()).toHaveLength(0);
    expect(sideAbout()).toBeInTheDocument();
  });

  it("the generated sentence is nowhere", () => {
    for (const tab of ["stream", "about", "members"] as const) {
      const { container } = render(page(member, tab));
      expect(container.textContent).not.toMatch(/Auto-managed|union hall/);
      cleanup();
    }
  });
});
