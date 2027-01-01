/**
 * F-388 wiring: GroupDetailShell hands the strip the Members tab's URL on
 * the community sub-routes (`urlBase` set), and nothing on a route
 * without one. A caller's own `actions` replace the strip entirely.
 *
 * Every child is stubbed: this pins only what the shell passes.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GroupDetailResponse } from "@/lib/api/types";

vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => null }));
vi.mock("@/components/cards/card-face-stats", () => ({
  cardHeaderWord: () => "COMMUNITY",
  cardFaceStats: () => [],
}));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: () => null }));
vi.mock("@/components/groups/GroupAboutPanel", () => ({ GroupAboutPanel: () => null }));
vi.mock("@/components/groups/GroupFeedSection", () => ({ GroupFeedSection: () => null }));
vi.mock("@/components/groups/GroupMembershipAdmin", () => ({ GroupMembershipAdmin: () => null }));
vi.mock("@/components/groups/GroupMembersStrip", () => ({ GroupMembersStrip: () => null }));
vi.mock("@/components/groups/GroupTabs", () => ({ GroupTabs: () => null }));
vi.mock("@/components/groups/GroupMembershipStrip", () => ({
  GroupMembershipStrip: ({ membersHref }: { membersHref?: string }) => (
    <p data-testid="strip" data-members-href={membersHref ?? "(none)"} />
  ),
}));

import { GroupDetailShell } from "@/components/groups/GroupDetailShell";

afterEach(cleanup);

const GROUP = {
  id: 52,
  slug: "night-shift",
  name: "Night Shift",
  type: "user",
  privacy: "closed",
  image_url: null,
  description: null,
  chain_tag: null,
  verification: null,
  trust_min: null,
  collection_stats: null,
  viewer_membership: null,
  card: { crest: { image_url: null }, stats: [] },
} as unknown as GroupDetailResponse;

describe("GroupDetailShell → GroupMembershipStrip membersHref", () => {
  it("a community sub-route passes {urlBase}/members", () => {
    render(<GroupDetailShell group={GROUP} urlBase="/communities/night-shift" />);
    expect(screen.getByTestId("strip")).toHaveAttribute(
      "data-members-href",
      "/communities/night-shift/members",
    );
  });

  it("a route without urlBase passes none", () => {
    render(<GroupDetailShell group={GROUP} />);
    expect(screen.getByTestId("strip")).toHaveAttribute("data-members-href", "(none)");
  });

  it("caller-supplied actions replace the strip", () => {
    render(<GroupDetailShell group={GROUP} urlBase="/communities/night-shift" actions={<p>hall controls</p>} />);
    expect(screen.queryByTestId("strip")).toBeNull();
    expect(screen.getByText("hall controls")).toBeInTheDocument();
  });

  it("staff who may edit the community get the button beside the strip; nobody else does", () => {
    const { rerender } = render(<GroupDetailShell group={{ ...GROUP, can_edit: true }} />);
    expect(screen.getByRole("button", { name: "Edit community" })).toBeInTheDocument();
    expect(screen.getByTestId("strip")).toBeInTheDocument();
    for (const group of [GROUP, { ...GROUP, can_edit: false }]) {
      rerender(<GroupDetailShell group={group} />);
      expect(screen.queryByRole("button", { name: "Edit community" })).toBeNull();
    }
  });
});
