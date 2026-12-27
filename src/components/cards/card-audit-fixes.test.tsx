/**
 * Card audit follow-ups (2026-12-18):
 *  - the hover tilt is for a mouse on the front only: a touch must not start
 *    one, and a card turned to its back is held flat (Chromium could not
 *    hit-test a turned-over, tilted card, so the first click on "Front"
 *    often landed on the outer frame);
 *  - the back's title is the front's word (HOLDER GROUP, CHAIN HALL, ...);
 *  - "Own 1 NFT to join" is said exactly once on a back: by the standing strip
 *    when it leads there, by the collection block when it does not.
 */

import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { createPortal } from "react-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// The bar opens a window (the question before a vouch is removed): beside the card on the page, inside it in React.
vi.mock("@/components/cards/CardActionBar", () => ({
  ActionBar: () => createPortal(<div data-testid="window" />, document.body),
  CommunityActionBar: () => null,
}));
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

function nftCard(): Card {
  return makeCard({
    name: "Holders: Miamigos",
    handle: "holders-miamigos",
    card_kind: "community",
    kicker: "HOLDER GROUP",
    links: { self: "/communities/holders-miamigos" },
    community_dossier: {
      type: "nft",
      privacy: "open",
      member_count: 12,
      verification: null,
      chain_tag: "ethereum",
      trust_min: null,
      collection_stats: {
        token_standard: "ERC-721",
        holders_display: null,
        supply_display: null,
        min_balance_display: "1 NFT",
        marketplace: null,
      },
      viewer_is_member: false,
      viewer_membership_status: "none",
    },
  } as unknown as Partial<Card>);
}

const frame = () => document.querySelector(".bcc-card") as HTMLElement;
const front = () => document.querySelector(".bcc-card-face:not(.bcc-card-back)") as HTMLElement;
const back = () => document.querySelector(".bcc-card-back") as HTMLElement;
const tilt = () => [frame().style.getPropertyValue("--bcc-rx"), frame().style.getPropertyValue("--bcc-ry")];

function sized(): void {
  frame().getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 316, height: 440, right: 316, bottom: 440, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

describe("hover tilt: a mouse on the front only", () => {
  it("a mouse over the card tilts it", () => {
    render(<CardFactory card={makeCard()} />);
    sized();
    fireEvent.pointerMove(frame(), { pointerType: "mouse", clientX: 300, clientY: 20 });
    const [rx, ry] = tilt();
    expect(parseFloat(rx ?? "0")).toBeGreaterThan(0);
    expect(parseFloat(ry ?? "0")).toBeGreaterThan(0);
  });

  it("a finger or pen does not: iOS sends a mouse event after a tap, so only pointerType mouse counts", () => {
    render(<CardFactory card={makeCard()} />);
    sized();
    for (const pointerType of ["touch", "pen"]) {
      fireEvent.pointerMove(frame(), { pointerType, clientX: 300, clientY: 20 });
      expect(tilt()).toEqual(["", ""]);
    }
  });

  it("turning the card clears the tilt, and a mouse over the back leaves it flat", () => {
    render(<CardFactory card={makeCard()} />);
    sized();
    fireEvent.pointerMove(frame(), { pointerType: "mouse", clientX: 300, clientY: 20 });
    expect(tilt()[1]).not.toBe("0deg");

    fireEvent.click(front().querySelector(".bcc-card-flip-chip") as HTMLElement);
    expect(frame()).toHaveClass("is-flipped");
    expect(tilt()).toEqual(["0deg", "0deg"]);

    fireEvent.pointerMove(frame(), { pointerType: "mouse", clientX: 10, clientY: 430 });
    expect(tilt()).toEqual(["0deg", "0deg"]);

    // Back on the front, the tilt works again.
    fireEvent.click(back().querySelector(".bcc-card-flip-chip") as HTMLElement);
    fireEvent.pointerMove(frame(), { pointerType: "mouse", clientX: 300, clientY: 20 });
    expect(tilt()[1]).not.toBe("0deg");
  });

  it("a mouse over a window opened from the card straightens it, and it leans again on the card", () => {
    const { getByTestId } = render(<CardFactory card={makeCard()} />);
    sized();
    const move = (on: Element, clientX: number) => fireEvent.pointerMove(on, { pointerType: "mouse", clientX, clientY: 20 });
    move(frame(), 300);
    expect(tilt()[1]).not.toBe("0deg");
    move(getByTestId("window"), 1200);
    expect(tilt()).toEqual(["0deg", "0deg"]);
    // Also from a part of the card, not only its frame.
    move(front().firstElementChild as Element, 300);
    expect(parseFloat(tilt()[1] ?? "0")).toBeGreaterThan(0);
  });

  it("leaving the card clears the tilt", () => {
    render(<CardFactory card={makeCard()} />);
    sized();
    fireEvent.pointerMove(frame(), { pointerType: "mouse", clientX: 300, clientY: 20 });
    act(() => {
      fireEvent.pointerLeave(frame(), { pointerType: "mouse" });
    });
    expect(tilt()).toEqual(["0deg", "0deg"]);
  });
});

describe("a community card's back", () => {
  it("the title is the front's word, not the bare kind: NFT COLLECTION, whatever the server's kicker", () => {
    render(<CardFactory card={nftCard()} />);
    const frontWord = front().querySelector(".bcc-stencil")?.textContent ?? "";
    const backWord = back().querySelector(".bcc-stencil")?.textContent ?? "";
    expect(frontWord.trim().toUpperCase()).toBe("NFT COLLECTION");
    expect(backWord.trim().toUpperCase()).toBe("NFT COLLECTION");
  });

  it("without a kicker the back still says community, as the front does", () => {
    const card = nftCard();
    const dossier = { ...card.community_dossier, type: "user", collection_stats: null } as Card["community_dossier"];
    render(<CardFactory card={{ ...card, kicker: "", community_dossier: dossier } as Card} />);
    expect((back().querySelector(".bcc-stencil")?.textContent ?? "").trim().toLowerCase()).toBe("community");
  });

  it('says "Own 1 NFT to join" once on the back, in the strip, when the strip leads with it', () => {
    render(<CardFactory card={nftCard()} />);
    expect(within(back()).getAllByText("Own 1 NFT to join")).toHaveLength(1);
    expect(back().querySelector(".bcc-card-standing")?.textContent).toContain("Own 1 NFT to join");
  });

  it('says it once, in the collection block, when an alarm takes the strip', () => {
    render(<CardFactory card={{ ...nftCard(), flags: ["suspended"] } as Card} />);
    const strip = back().querySelector(".bcc-card-standing");
    expect(strip?.textContent).toContain("Suspended");
    expect(strip?.textContent).not.toContain("Own 1 NFT to join");
    expect(within(back()).getAllByText("Own 1 NFT to join")).toHaveLength(1);
  });

  it('says it once, in the collection block, to a member (the strip shows no barrier to one)', () => {
    const card = nftCard();
    const dossier = { ...card.community_dossier, viewer_is_member: true } as Card["community_dossier"];
    render(<CardFactory card={{ ...card, community_dossier: dossier } as Card} />);
    expect(back().querySelector(".bcc-card-standing")?.textContent).not.toContain("Own 1 NFT to join");
    expect(within(back()).getAllByText("Own 1 NFT to join")).toHaveLength(1);
  });
});
