/**
 * The back of a project or creator card (audit problem C, "fill with what we
 * have"): the server sends these kinds no block of their own, so the back
 * shows the two facts it sends that the front does not (REPUTATION, OWNER),
 * and the dead social-proof line is gone. Also: a Hall's CHAIN row names the
 * chain from the site's existing chain lists, not the bare code.
 */

import { cleanup, render, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => <span data-testid="crest" /> }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/communities" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- test double for next/image
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const { CardFactory } = await import("@/components/cards/CardFactory");
import type { Card, CardPermissionEntry } from "@/lib/api/types";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  // jsdom may not ship PointerEvent; React reads clientX/Y and pointerType off the event.
  if (typeof window.PointerEvent === "undefined") {
    class PointerEventShim extends MouseEvent {
      pointerType: string;
      constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) {
        super(type, init);
        this.pointerType = init.pointerType ?? "";
      }
    }
    (window as unknown as { PointerEvent: unknown }).PointerEvent = PointerEventShim;
  }
});
afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

function makeCard(over: Partial<Card> = {}): Card {
  return {
    id: 42,
    name: "Leo Stakes",
    handle: "leo",
    card_kind: "member",
    bio: "",
    trust_score: 72,
    reputation_tier: "trusted",
    reputation_tier_label: "Trusted",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: true,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: { initials: "LS", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "trusted", image_url: null },
    stats: [],
    member_dossier: null,
    community_dossier: null,
    permissions: {
      can_review: denied(),
      can_watch: denied(),
      can_endorse: denied(),
      can_post_as_entity: false,
      can_edit_bio: false,
      can_edit_image: denied(),
    },
    social_proof: null,
    links: { self: "/u/leo" },
    ...over,
  } as Card;
}


const back = () => document.querySelector(".bcc-card-back") as HTMLElement;
const facts = () => within(back()).queryByTestId("entity-back-facts");

const project = (over: Partial<Card> = {}): Card =>
  makeCard({ name: "Acme Swap", handle: "acme-swap", card_kind: "project", bio: "A swap.", links: { self: "/p/acme-swap" }, ...over });

const withState = (divergence_state: NonNullable<Card["negative_signals"]>["divergence_state"]): Partial<Card> => ({
  negative_signals: { under_review: false, divergence_state, volatile: false, unresolved_claims_count: 0 },
});

describe("project and creator backs", () => {
  it.each([
    ["untested", "Untested"],
    ["well_regarded", "Well Regarded"],
    ["poorly_regarded", "Poorly Regarded"],
    ["polarizing", "Polarizing"],
    ["disputed", "Disputed"],
  ] as const)("REPUTATION says %s as %s, in the reputation panel's words", (state, word) => {
    render(<CardFactory card={project(withState(state))} />);
    const rows = facts() as HTMLElement;
    expect(within(rows).getByText("REPUTATION")).toBeInTheDocument();
    expect(within(rows).getByText(word)).toBeInTheDocument();
  });

  it("OWNER shows the server's label verbatim, and only when the server sends one", () => {
    const owner = { kind: "wallet" as const, label: "Wallet Verified", description: "d" };
    const { unmount } = render(<CardFactory card={project({ ...withState("untested"), owner_verification: owner })} />);
    expect(within(facts() as HTMLElement).getByText("OWNER")).toBeInTheDocument();
    expect(within(facts() as HTMLElement).getByText("Wallet Verified")).toBeInTheDocument();
    unmount();

    render(<CardFactory card={project({ ...withState("untested"), owner_verification: null })} />);
    expect(within(facts() as HTMLElement).queryByText("OWNER")).toBeNull();
  });

  it("a creator card gets the same rows", () => {
    render(<CardFactory card={project({ card_kind: "creator", ...withState("polarizing") })} />);
    expect(within(facts() as HTMLElement).getByText("Polarizing")).toBeInTheDocument();
  });

  it("with neither fact (an older server) the back is the name, handle and bio as before", () => {
    render(<CardFactory card={project({ owner_verification: null })} />);
    expect(facts()).toBeNull();
    expect(back().textContent).toContain("Acme Swap");
  });

  it("a state this bundle has no word for prints nothing, not 'undefined'", () => {
    render(<CardFactory card={project(withState("brand_new" as never))} />);
    expect(facts()).toBeNull();
    expect(back().textContent).not.toMatch(/undefined/);
  });

  it("says nothing about price or money", () => {
    render(<CardFactory card={project({ ...withState("well_regarded"), owner_verification: { kind: "wallet", label: "Wallet Verified", description: "" } as never })} />);
    expect(facts()?.textContent ?? "").not.toMatch(/price|floor|volume|\$|usd/i);
  });

  it("the social-proof line is gone from the back, even when a server sends it", () => {
    render(
      <CardFactory
        card={project({ social_proof: { followed_by_in_network: 1, vouched_by_in_network: 0, held_by_in_network: null, headline: "@sam and 2 others follow this" } })}
      />,
    );
    expect(back().textContent).not.toContain("@sam and 2 others follow this");
  });

  it("only project and creator cards get the rows (a member's back is its own dossier)", () => {
    render(<CardFactory card={makeCard({ ...withState("untested") })} />);
    expect(facts()).toBeNull();
  });
});

describe("a Hall's CHAIN row names the chain", () => {
  const hall = (chain_tag: string): Card =>
    makeCard({
      name: "Akash Hall",
      handle: "akash-hall",
      card_kind: "community",
      kicker: "CHAIN HALL",
      links: { self: "/communities/akash-hall" },
      community_dossier: {
        type: "hall",
        privacy: "open",
        member_count: 3,
        verification: null,
        chain_tag,
        trust_min: null,
        collection_stats: null,
        hall_kind: "chain",
        topic_label: null,
        viewer_is_member: false,
        viewer_membership_status: "none",
      },
    } as unknown as Partial<Card>);

  it.each([
    ["akash", "Akash"],
    ["thorchain", "THORChain"],
    ["cryptoorgchain", "Cronos POS"],
    ["arbitrum", "Arbitrum One"],
    ["cosmos", "Cosmos Hub"],
  ])("%s reads as %s, not the bare code", (slug, name) => {
    render(<CardFactory card={hall(slug)} />);
    const row = within(back()).getByText("CHAIN").parentElement as HTMLElement;
    expect(row.textContent).toBe(`CHAIN${name}`);
  });

  it("a Hall whose chain is switched off has no CHAIN row", () => {
    render(<CardFactory card={hall("kujira")} />);
    expect(within(back()).queryByText("CHAIN")).toBeNull();
    expect(back().textContent).not.toMatch(/kujira/i);
  });

  it("Bitcoin reads as a name too", () => {
    render(<CardFactory card={hall("bitcoin")} />);
    const row = within(back()).getByText("CHAIN").parentElement as HTMLElement;
    expect(row.textContent).toBe("CHAINBitcoin");
  });

  it("a chain no list knows still shows its code, upper-cased, and a prototype name is not a chain", () => {
    render(<CardFactory card={hall("constructor")} />);
    const row = within(back()).getByText("CHAIN").parentElement as HTMLElement;
    expect(row.textContent).toBe("CHAINCONSTRUCTOR");
  });
});
