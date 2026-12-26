import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/**
 * Pins the `suppressBodyLink` contract (2026-08-06, restoring the
 * pre-redesign `hideOpenAction` intent): the front face's full-bleed
 * navigation overlay to `card.links.self` renders by default, and is
 * OMITTED on surfaces that pass `suppressBodyLink` — the profile/group
 * hero (the link would loop back to the page the viewer is on) and the
 * onboarding wizard (a body mis-click would exit the flow).
 */

// The action bar mounts React Query mutations and the crest mounts
// next/image + the app router (avatar upload) — all irrelevant to the
// overlay contract under test.
vi.mock("@/components/cards/CardActionBar", () => ({
  ActionBar: () => null,
  CommunityActionBar: () => null,
}));
vi.mock("@/components/cards/Crest", () => ({
  Crest: () => null,
}));
// Transitive module-load requirements only (the typed API client reads
// clientEnv at import; hook imports pull next-auth/react). Nothing in
// this test executes either.
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

import { CardFrontFace } from "@/components/cards/CardFrontFace";
import { showsZeroDash } from "@/components/cards/community-zero-stat";
import type { Card, CardPermissionEntry } from "@/lib/api/types";

const denied = (): CardPermissionEntry => ({
  allowed: false,
  unlock_hint: null,
  reason_code: null,
});

function makeCard(): Card {
  return {
    id: 42,
    name: "Anvil Validator",
    handle: "anvil",
    card_kind: "validator",
    bio: "",
    trust_score: 50,
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: false,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: {
      initials: "AV",
      monogram_color: "#8a8a8a",
      background_kind: "tier",
      background_value: "neutral",
      image_url: null,
    },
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
    links: { self: "/v/anvil" },
  };
}

function renderFace(suppressBodyLink: boolean) {
  return render(
    <CardFrontFace
      card={makeCard()}
      kindColor="var(--kind-validator)"
      flipped={false}
      onFlip={() => {}}
      isPulled={false}
     
      suppressBodyLink={suppressBodyLink}
    />,
  );
}

describe("CardFrontFace body-link overlay", () => {
  // Vitest runs without global test APIs, so RTL's auto-cleanup doesn't fire.
  afterEach(() => {
    cleanup();
  });

  it("renders the navigation overlay to links.self by default", () => {
    renderFace(false);
    const link = screen.getByRole("link", { name: "Open Anvil Validator" });
    expect(link.getAttribute("href")).toBe("/v/anvil");
  });

  it("omits the overlay when suppressBodyLink is set", () => {
    renderFace(true);
    expect(screen.queryByRole("link", { name: "Open Anvil Validator" })).toBeNull();
  });
});

describe("CardFrontFace handle line (A6)", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows a percent-encoded page handle decoded, while the link keeps the slug as sent", () => {
    const raw = "perseverance-%f0%9f%87%a9%f0%9f%87%aa-juno-9dgnc2";
    render(
      <CardFrontFace
        card={{ ...makeCard(), handle: raw, links: { self: `/v/${raw}` } }}
        kindColor="var(--kind-validator)"
        flipped={false}
        onFlip={() => {}}
        isPulled={false}
        suppressBodyLink={false}
      />,
    );
    expect(screen.getByText("@perseverance-🇩🇪-juno-9dgnc2")).toBeInTheDocument();
    expect(screen.queryByText(`@${raw}`)).toBeNull();
    expect(screen.getByRole("link", { name: "Open Anvil Validator" }).getAttribute("href")).toBe(`/v/${raw}`);
  });
});

describe("CardFrontFace stats row: a community's zero shows as a dash (A12 follow-up)", () => {
  afterEach(cleanup);

  const stat = (key: string, label: string, raw: number) => ({ key, label, value: String(raw), raw, format: "count" as const });

  it("a community card shows '—' for a count of 0, read as 'none' after its label; other values as sent", () => {
    const card = {
      ...makeCard(),
      card_kind: "community" as const,
      stats: [stat("posts_7d", "Posts (7d)", 0), stat("active", "Active", 3), { key: "access", label: "Access", value: "Public", format: "text" as const }],
    };
    render(<CardFrontFace card={card} kindColor="var(--kind-community)" flipped={false} onFlip={() => {}} isPulled={false} />);
    const dash = screen.getByText("—");
    expect(dash).toHaveAttribute("aria-hidden", "true");
    expect(dash.nextElementSibling?.className).toBe("sr-only");
    expect(dash.nextElementSibling?.textContent).toBe("none");
    // Same slot, same type: the dash sits in the value's own span.
    expect(dash.parentElement?.className).toBe("bcc-stencil");
    // The cell reads label then "none", as one run; no role="img" "graphic".
    expect(dash.closest("div")?.textContent?.replace("—", "")).toBe("Posts (7d)none");
    expect(document.querySelector('[role="img"]')).toBeNull();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Public")).toBeInTheDocument();
    expect(screen.queryByText("0")).toBeNull();
  });

  it("a count with no raw number shows its value verbatim, never a dash", () => {
    // `raw` is optional on the wire: a dash needs the server's own 0.
    const card = {
      ...makeCard(),
      card_kind: "community" as const,
      stats: [{ key: "posts_7d", label: "Posts (7d)", value: "0", format: "count" as const }],
    };
    render(<CardFrontFace card={card} kindColor="var(--kind-community)" flipped={false} onFlip={() => {}} isPulled={false} />);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText("—")).toBeNull();
  });

  it("a trading or project card keeps its zeros", () => {
    const card = { ...makeCard(), stats: [stat("trust", "Trust", 50), stat("reviews", "Reviews", 0)] };
    render(<CardFrontFace card={card} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} />);
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText("—")).toBeNull();
  });
});

describe("the UNCLAIMED ribbon", () => {
  const show = (over: Partial<Card>) =>
    render(<CardFrontFace card={{ ...makeCard(), ...over }} kindColor="var(--kind-validator)" flipped={false} onFlip={() => {}} isPulled={false} />);

  it("is across a page that waits for its owner, and goes with the claim", () => {
    show({ is_claimed: false, claim_target: { entity_type: "validator", entity_id: 9, chain_slug: "cosmos" } });
    expect(screen.getByText("UNCLAIMED")).toBeInTheDocument();
    cleanup();
    show({ is_claimed: true, claim_target: null });
    expect(screen.getByText("Anvil Validator")).toBeInTheDocument();
    expect(screen.queryByText("UNCLAIMED")).toBeNull();
  });
});

describe("showsZeroDash", () => {
  const stat = (key: string, raw: number, format: "count" | "score" = "count") => ({ key, label: key, value: String(raw), raw, format });

  it("only a community card's count of exactly 0", () => {
    expect(showsZeroDash("community", stat("posts_7d", 0))).toBe(true);
    expect(showsZeroDash("community", stat("threads", 0))).toBe(true);
    expect(showsZeroDash("community", stat("posts_7d", 1))).toBe(false);
    expect(showsZeroDash("community", stat("trust", 0, "score"))).toBe(false);
    // No raw number: not a known 0.
    expect(showsZeroDash("community", { key: "posts_7d", label: "Posts (7d)", value: "0", format: "count" })).toBe(false);
    for (const kind of ["validator", "project", "creator", "member"] as const) {
      expect(showsZeroDash(kind, stat("reviews", 0))).toBe(false);
    }
  });
});
