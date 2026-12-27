/** CardFactory draws every list's cards: a chain Hall's says one plain sentence, an NFT collection's its own name. */

import { cleanup, render } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Card } from "@/lib/api/types";

vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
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

const denied = { allowed: false, unlock_hint: null, reason_code: null };
const generated = (chain: string) => `The ${chain} union hall — an open floor for everyone on ${chain}. Auto-managed.`;

function hallCard(chainName: string, chain: string, bio = generated(chainName)): Card {
  return {
    id: 42, name: `${chainName} Hall`, handle: `${chain}-hall`, card_kind: "community", kicker: "HALL", card_tier: null, rank_label: null,
    is_in_good_standing: false, flags: [], bio, trust_score: 0, crest: { initials: "H", image_url: null }, stats: [],
    permissions: { can_vouch: denied, can_review: denied, can_watch: denied, can_endorse: denied, can_post_as_entity: false, can_edit_bio: false, can_edit_image: denied },
    social_proof: null, links: { self: `/communities/${chain}-hall` },
    community_dossier: {
      type: "hall", privacy: "open", member_count: 1, verification: null, chain_tag: chain, trust_min: null, collection_stats: null,
      viewer_is_member: false, viewer_membership_status: "none", can_join: denied, can_request_join: denied,
    },
  } as unknown as Card;
}
/** The card of an NFT collection's community, as the server sends it. */
function collectionCard(): Card {
  const hall = hallCard("Sample Apes", "cosmos");
  return {
    ...hall, name: "Holders: Sample Apes", handle: "holders-sample-apes", kicker: "HOLDER GROUP", bio: "On-chain verified holders of Sample Apes. Auto-managed.",
    community_dossier: { ...hall.community_dossier, type: "nft" },
  } as unknown as Card;
}
const text = (card: Card) => render(<CardFactory card={card} />).container.textContent ?? "";

describe("a chain Hall's card", () => {
  it("says the plain sentence, front and back, and never the generated one", () => {
    const shown = text(hallCard("Akash", "akash"));
    expect(shown.split("The open community for everyone on Akash.")).toHaveLength(3);
    expect(shown).not.toMatch(/union hall|Auto-managed/);
  });

  it("keeps a description someone wrote", () => {
    expect(text(hallCard("Akash", "akash", "Ask us about deployments."))).toContain("Ask us about deployments.");
  });

  it("an NFT collection's card keeps its own step: the collection's name, and nothing generated", () => {
    const shown = text(collectionCard());
    expect(shown).toContain("Sample Apes");
    expect(shown).not.toMatch(/Holders:|HOLDER GROUP|Auto-managed|open community for/);
  });

  it("keeps what it has when the chain is switched off", () => {
    const shown = text(hallCard("Kujira", "kujira"));
    expect(shown).toContain(generated("Kujira"));
    expect(shown).not.toContain("The open community for");
  });
});
