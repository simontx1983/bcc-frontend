/** The Hall page hands the plain sentence to the frame, not the server's generated one. */

import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";

import type { GroupDetailShellProps } from "@/components/groups/GroupDetailShell";

const h = vi.hoisted(() => ({ props: [] as Array<Partial<GroupDetailShellProps>>, getGroup: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/api/client", () => ({ tokenFromSession: () => null }));
vi.mock("@/lib/api/groups-detail-endpoints", () => ({ getGroup: h.getGroup }));
vi.mock("@/lib/api/halls-endpoints", () => ({ getHall: async () => null }));
vi.mock("@/components/halls/HallMembershipControls", () => ({ HallMembershipControls: () => null }));
vi.mock("@/components/halls/HallAllCollectionsLink", () => ({ HallAllCollectionsLink: () => null }));
vi.mock("@/components/halls/HallChainContent", () => ({ HallCollectionsPanel: () => null, HallValidatorsPanel: () => null }));
vi.mock("@/components/groups/GroupDetailShell", () => ({
  GroupDetailShell: (props: GroupDetailShellProps) => {
    h.props.push(props);
    return null;
  },
}));

const { CommunityDetail } = await import("@/app/(main)/(app)/communities/[slug]/community-detail");

it("the page's description, and its card's", async () => {
  const generated = "The Akash union hall — an open floor for everyone on Akash. Auto-managed.";
  h.getGroup.mockResolvedValue({
    id: 7, slug: "akash-hall", name: "Akash Hall", type: "hall", description: generated, privacy: "open", chain_tag: "akash", collection_stats: null,
    card: { card_kind: "community", name: "Akash Hall", bio: generated, crest: { image_url: null, initials: "AK" }, stats: [], community_dossier: { type: "hall", chain_tag: "akash" } },
  });
  render(<>{(await CommunityDetail({ slug: "akash-hall", initialTab: "stream" })) as ReactNode}</>);
  expect(h.props.at(-1)?.group?.description).toBe("The open community for everyone on Akash.");
  expect(h.props.at(-1)?.group?.card.bio).toBe("The open community for everyone on Akash.");
});
