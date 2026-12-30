/** The introduction as it is drawn, and where on a community's page it stands. */

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GroupDetailResponse } from "@/lib/api/types";
import { asNftCollectionGroup } from "@/lib/communities/nft-collection";
import { NFT_INTRODUCTIONS } from "@/lib/communities/nft-introductions";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => null }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: () => null }));
vi.mock("@/components/groups/GroupAboutPanel", () => ({ GroupAboutPanel: () => null }));
vi.mock("@/components/groups/GroupFeedSection", () => ({ GroupFeedSection: () => null }));
vi.mock("@/components/groups/GroupMembershipAdmin", () => ({ GroupMembershipAdmin: () => null }));
vi.mock("@/components/groups/GroupMembersStrip", () => ({ GroupMembersStrip: () => null }));
vi.mock("@/components/groups/GroupMembershipStrip", () => ({ GroupMembershipStrip: () => null }));
vi.mock("@/components/groups/GroupTabs", () => ({ GroupTabs: () => <nav data-testid="tabs" /> }));

const { GroupDetailShell } = await import("@/components/groups/GroupDetailShell");

afterEach(cleanup);

const SLOTHS = NFT_INTRODUCTIONS.find((e) => e.name === "Celestine Sloth Society")!;

/** The page's group, as community-detail.tsx hands it over. */
function shown(over: Record<string, unknown> = {}): GroupDetailResponse {
  return asNftCollectionGroup({
    id: SLOTHS.groupId,
    slug: "holders-celestine-sloth-society",
    name: `Holders: ${SLOTHS.name}`,
    type: "nft",
    privacy: "closed",
    description: `On-chain verified holders of ${SLOTHS.name}. Auto-managed.`,
    image_url: null,
    member_count: 1,
    verification: null,
    chain_tag: "cosmos",
    trust_min: null,
    collection_stats: { token_standard: "CW-721", min_balance_display: "1 NFT", marketplace: { url: `https://www.stargaze.zone/m/${SLOTHS.contract}`, label: "Stargaze" } },
    viewer_membership: null,
    card: { card_kind: "community", name: SLOTHS.name, kicker: "HOLDER GROUP", bio: "", stats: [], crest: { image_url: null }, community_dossier: { type: "nft" } },
    ...over,
  } as unknown as GroupDetailResponse);
}

const box = () => screen.queryByRole("region", { name: "About Celestine Sloth Society" });

describe("an NFT collection's introduction", () => {
  it("stands above the tabs, with its text, questions, links and who wrote it", () => {
    render(<GroupDetailShell group={shown()} />);
    const section = box()!;
    expect(section.compareDocumentPosition(screen.getByTestId("tabs")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const paragraph of SLOTHS.paragraphs) expect(within(section).getByText(paragraph)).toBeInTheDocument();
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(SLOTHS.questions.map((q) => q.question));
    expect(within(section).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(
      SLOTHS.links.flatMap((row) => row.links.map((link) => link.href)),
    );
    expect(
      within(section).getByText("Written by Blue Collar Crypto from public sources, last changed 26 December 2026. The project didn't write or check it."),
    ).toBeInTheDocument();
  });

  it.each(["about", "members"] as const)("isn't repeated on the %s tab", (initialTab) => {
    render(<GroupDetailShell group={shown()} initialTab={initialTab} />);
    expect(box()).toBeNull();
  });

  it("makes room for a description someone wrote", () => {
    render(<GroupDetailShell group={shown({ description: "Slow by choice." })} />);
    expect(box()).toBeNull();
  });
});
