/** The network's logo on a Hall's card, front and back; no other card gets one. */

import { cleanup, fireEvent, render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Card } from "@/lib/api/types";

vi.mock("@/lib/communities/hall-logos/files", () => ({ akash: { src: "/logo/akash.png" } }));
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/hooks/usePageAvatar", () => ({
  useUploadPageAvatar: () => ({ isPending: false, isError: false }),
  useDeletePageAvatar: () => ({ isPending: false, isError: false }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "unauthenticated", data: null }), getSession: async () => null }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const { CardFactory } = await import("@/components/cards/CardFactory");

beforeAll(() => {
  window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener: () => {}, removeEventListener: () => {} })) as never;
});
afterEach(cleanup);

const LOGO = "/logo/akash.png";
const OWN = "https://pictures.example/hall.png";
const denied = { allowed: false, unlock_hint: null, reason_code: null };

function card({ type = "hall", handle = "akash-hall", image = null as string | null } = {}): Card {
  return {
    id: 42, name: "Akash Hall", handle, card_kind: "community", kicker: "HALL", card_tier: null, rank_label: null,
    is_in_good_standing: false, flags: [], bio: "Words someone wrote.", trust_score: 0, crest: { initials: "AH", image_url: image }, stats: [],
    permissions: { can_vouch: denied, can_review: denied, can_watch: denied, can_endorse: denied, can_post_as_entity: false, can_edit_bio: false, can_edit_image: denied },
    social_proof: null, links: { self: `/communities/${handle}` },
    community_dossier: {
      type, privacy: "open", member_count: 1, verification: null, chain_tag: "akash", trust_min: null, collection_stats: null,
      viewer_is_member: false, viewer_membership_status: "none", can_join: denied, can_request_join: denied,
    },
  } as unknown as Card;
}
const pictures = (shown: Card) => {
  const { container } = render(<CardFactory card={shown} />);
  return [...container.querySelectorAll("img")];
};
const sources = (shown: Card) => pictures(shown).map((img) => img.getAttribute("src"));

describe("a Hall's card", () => {
  it("shows the logo on both sides, in its own colours", () => {
    const shown = pictures(card());
    expect(shown.map((img) => img.getAttribute("src"))).toEqual([LOGO, LOGO]);
    for (const img of shown) expect(img.style.filter).toBe("");
  });

  it("shows the server's picture when there is one, toned as every other picture", () => {
    const shown = pictures(card({ image: OWN }));
    expect(shown.map((img) => img.getAttribute("src"))).toEqual([OWN, OWN]);
    expect(shown.some((img) => img.style.filter !== "")).toBe(true);
  });

  it("shows its letters when the logo doesn't load", () => {
    const { container } = render(<CardFactory card={card()} />);
    for (const img of container.querySelectorAll("img")) fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent!.match(/AH/g)).toHaveLength(2);
  });

  it.each([
    ["a Hall without a logo", { handle: "cosmos-hub-hall" }],
    ["a member's community at a Hall's address", { type: "user" }],
    ["a delegator group", { type: "validator" }],
    ["an NFT collection", { type: "nft" }],
  ])("%s keeps its letters", (_what, over) => {
    expect(sources(card(over))).toEqual([]);
  });
});
