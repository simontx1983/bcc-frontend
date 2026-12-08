/**
 * Things you can't see are not Tab stops (follow-ups from UI audit B-10).
 *
 * - A trading card renders both faces and turns one away with
 *   backface-visibility. The hidden face's flip chip and links were still
 *   Tab stops, and a screen reader read the card twice. The face turned
 *   away is now `inert`, and when a flip starts inside the card, focus
 *   moves to the flip chip on the face now showing (otherwise it would
 *   drop to <body> as its chip went inert).
 * - The legal pages' phone menu stays mounted to animate. Closed, it was
 *   transparent and aria-hidden but its three links were still Tab stops.
 *   It is now `inert` while closed and, while open, uses the phone menu's
 *   dismiss behaviour (ModalDismiss): focus in, Tab inside, Escape or an
 *   outside click closes with focus back on the button.
 *
 * jsdom keeps `inert` as an attribute without enforcing it, so these
 * check the attribute and the focus moves; the browser does the rest.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => <span data-testid="crest" /> }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/terms" }));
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
const { LegalTabsMobile } = await import("@/components/legal/LegalTabsMobile");
import type { Card, CardPermissionEntry } from "@/lib/api/types";

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

function makeCard(): Card {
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
  } as Card;
}

// ── Cards ─────────────────────────────────────────────────────────────

describe("a trading card: only the face showing is reachable", () => {
  const front = () => document.querySelector(".bcc-card-face:not(.bcc-card-back)") as HTMLElement;
  const back = () => document.querySelector(".bcc-card-back") as HTMLElement;
  const chip = (face: HTMLElement) => face.querySelector(".bcc-card-flip-chip") as HTMLButtonElement;

  it("the back is inert while the front shows, and the other way round after a flip", () => {
    render(<CardFactory card={makeCard()} />);
    expect(front()).not.toHaveAttribute("inert");
    expect(back()).toHaveAttribute("inert");

    fireEvent.click(chip(front()));
    expect(front()).toHaveAttribute("inert");
    expect(back()).not.toHaveAttribute("inert");
  });

  it("a flip from the focused chip moves focus to the chip on the face now showing, and back", () => {
    render(<CardFactory card={makeCard()} />);
    const frontChip = chip(front());
    act(() => frontChip.focus());
    expect(frontChip).toHaveAccessibleName("Show the back of Leo Stakes's card");

    fireEvent.click(frontChip);
    const backChip = chip(back());
    expect(document.activeElement).toBe(backChip);
    expect(backChip).toHaveAccessibleName("Show the front of Leo Stakes's card");

    fireEvent.click(backChip);
    expect(document.activeElement).toBe(chip(front()));
  });

  it("a flip that didn't start inside the card leaves focus where it is", () => {
    render(
      <>
        <button type="button">Elsewhere</button>
        <CardFactory card={makeCard()} />
      </>,
    );
    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
    act(() => elsewhere.focus());
    fireEvent.click(chip(front()));
    expect(back()).not.toHaveAttribute("inert");
    expect(document.activeElement).toBe(elsewhere);
  });
});

// ── Legal phone menu ──────────────────────────────────────────────────

describe("the legal pages' phone menu: closed is out of reach, open behaves like the phone menu", () => {
  const button = () => screen.getByRole("button", { name: "Legal document links" });
  const panel = () => document.querySelector('[aria-label="Legal documents"]') as HTMLElement;

  it("closed, the panel and its links are inert", () => {
    render(<LegalTabsMobile />);
    expect(panel()).toHaveAttribute("inert");
    expect(panel()).toHaveAttribute("aria-hidden", "true");
    expect(panel().querySelectorAll("a")).toHaveLength(3);
  });

  it("opening moves focus to the first link; Escape closes it with focus back on the button", () => {
    render(<LegalTabsMobile />);
    act(() => button().focus());
    fireEvent.click(button());

    expect(panel()).not.toHaveAttribute("inert");
    expect(button()).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(panel().querySelector("a"));

    fireEvent.keyDown(document, { key: "Escape" });
    expect(panel()).toHaveAttribute("inert");
    expect(button()).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(button());
  });

  it("Tab stays inside while open", () => {
    render(<LegalTabsMobile />);
    fireEvent.click(button());
    const links = Array.from(panel().querySelectorAll("a"));
    act(() => links[2]!.focus());
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(links[0]);
  });

  it("a click outside closes it; a click on the button closes it once, not closed and reopened", () => {
    render(<LegalTabsMobile />);
    fireEvent.click(button());
    fireEvent.mouseDown(document.body);
    expect(panel()).toHaveAttribute("inert");

    fireEvent.click(button());
    expect(panel()).not.toHaveAttribute("inert");
    fireEvent.mouseDown(button());
    fireEvent.click(button());
    expect(panel()).toHaveAttribute("inert");
  });
});
