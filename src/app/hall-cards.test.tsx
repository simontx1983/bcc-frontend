/**
 * One card everywhere (Phillip): Communities ▸ Halls shows the SAME
 * community card as every other list once GET /halls carries each Hall's
 * `card` (SA4). Tolerant before then.
 *   1. every item has a card → the shared community card grid;
 *   2. any item without one → today's Hall panels, never a mix;
 *   3. a Hall's card shows its three counts side by side in the stats row,
 *      Members · Posts 7d · Validators (Phillip, 2026-11-25), in that order
 *      whatever order the server sends; a topic Hall sends no Validators
 *      stat and shows none, never a 0; any other community keeps Members
 *      in the name line, like every card.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Card, CardPermissionEntry, CardStat, HallItem } from "@/lib/api/types";

vi.mock("@/components/communities/CommunityJoinCard", () => ({
  CommunityJoinCard: ({ card }: { card: Card }) => <div data-testid="community-card"><h3>{card.name}</h3></div>,
}));
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/components/cards/CardStandingStrip", () => ({ CardStandingStrip: () => null }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const { HallsList, HallsTabPanel } = await import("@/components/communities/HallsTabPanel");
const { CardFrontFace } = await import("@/components/cards/CardFrontFace");
const { cardHeaderWord } = await import("@/components/cards/card-face-stats");

afterEach(cleanup);

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });
const stat = (key: string, label: string, raw: number): CardStat =>
  ({ key, label, value: String(raw), raw, format: "count" }) as CardStat;

type DossierType = "hall" | "user" | null;

function hallCard(name: string, stats: CardStat[], dossierType: DossierType = null): Card {
  return {
    id: 7,
    name,
    handle: "akash-hall",
    card_kind: "community",
    kicker: "CHAIN HALL",
    bio: "",
    trust_score: null,
    reputation_tier: null,
    reputation_tier_label: null,
    rank_label: null,
    is_in_good_standing: true,
    flags: [],
    is_claimed: true,
    claim_target: null,
    chains: null,
    viewer_has_reviewed: false,
    viewer_has_endorsed: false,
    endorse_unlock_hint: null,
    crest: { initials: "AH", monogram_color: "#8a8a8a", background_kind: "solid", background_value: "#222222", image_url: null },
    stats,
    member_dossier: null,
    community_dossier:
      dossierType === null
        ? null
        : { type: dossierType, privacy: "open", member_count: 3, verification: null, chain_tag: "akash", trust_min: null, collection_stats: null },
    permissions: {
      can_review: denied(),
      can_watch: denied(),
      can_endorse: denied(),
      can_post_as_entity: false,
      can_edit_bio: false,
      can_edit_image: denied(),
    },
    social_proof: null,
    links: { self: "/communities/akash-hall" },
  } as unknown as Card;
}

function hall(id: number, card?: Card): HallItem {
  return {
    id,
    slug: `hall-${id}`,
    name: `Hall ${id}`,
    chain: "akash",
    member_count: 3,
    validator_count: 12,
    collection_count: 0,
    viewer_membership: null,
    links: { self: `/halls/hall-${id}` },
    ...(card !== undefined ? { card } : {}),
  };
}

describe("1–2. which card the Halls tab draws", () => {
  it("keeps the results heading before card titles and through empty or failed reads", () => {
    const result = {
      items: [hall(1, hallCard("Example Hall", []))],
      pagination: { page: 1, page_size: 24, total: 1, total_pages: 1 },
    };
    const view = render(<HallsTabPanel chain={null} load={{ result, fetchError: null }} />);
    const region = screen.getByRole("region", { name: "Hall results" });
    expect(within(region).getAllByRole("heading").map((element) => element.tagName)).toEqual(["H2", "H3"]);
    for (const fetchError of [null, "Halls unavailable"]) {
      view.rerender(<HallsTabPanel chain={null} load={{ result: null, fetchError }} />);
      expect(within(screen.getByRole("region", { name: "Hall results" })).getByRole("heading", { level: 2, name: "Hall results" })).toBeInTheDocument();
    }
  });

  it.each([
    ["bitcoin", "Nothing chartered on Bitcoin."],
    ["akash", "Nothing chartered on Akash."],
    // The chain is a URL parameter (?tab=halls&chain=...): a name from an object's prototype is no chain.
    ["constructor", "Nothing chartered on constructor."],
    ["__proto__", "Nothing chartered on __proto__."],
    ["made-up", "Nothing chartered on made-up."],
  ])("an empty Halls list for ?chain=%s says %s", (chain, title) => {
    const result = { items: [], pagination: { page: 1, page_size: 24, total: 0, total_pages: 0 } };
    render(<HallsTabPanel chain={chain} load={{ result, fetchError: null }} />);
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
  });

  it("pages under Chain Halls' own keys, never a plain `chain` / `page` (an old validator link's on /explore)", () => {
    const result = {
      items: [hall(1, hallCard("Example Hall", []))],
      pagination: { page: 2, page_size: 24, total: 60, total_pages: 3 },
    };
    render(<HallsTabPanel chain="cosmos" load={{ result, fetchError: null }} />);
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(within(pager).getByRole("link", { name: "← PREV" })).toHaveAttribute("href", "/explore?hall_chain=cosmos");
    expect(within(pager).getByRole("link", { name: "NEXT →" })).toHaveAttribute("href", "/explore?hall_chain=cosmos&hall_page=3");
  });

  it("every Hall carries a card → the shared community cards", () => {
    render(<HallsList items={[hall(1, hallCard("Akash Hall", [])), hall(2, hallCard("Osmosis Hall", []))]} />);
    expect(screen.getAllByTestId("community-card").map((el) => el.textContent)).toEqual(["Akash Hall", "Osmosis Hall"]);
    expect(screen.queryByText("Hall 1")).toBeNull();
  });

  it("a backend before the card field → today's Hall panels", () => {
    render(<HallsList items={[hall(1), hall(2)]} />);
    expect(screen.queryByTestId("community-card")).toBeNull();
    expect(screen.getByRole("link", { name: /Hall 1/ })).toHaveAttribute("href", "/halls/hall-1");
  });

  it("any Hall without a card → panels for all, never a mix", () => {
    render(<HallsList items={[hall(1, hallCard("Akash Hall", [])), hall(2)]} />);
    expect(screen.queryByTestId("community-card")).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});

describe("a Hall card's chain on the front", () => {
  it.each([
    ["cryptoorgchain", "Cronos POS"],
    ["bsc", "BNB Smart Chain"],
    ["made-up", "made-up"],
  ])("%s reads %s, as on the back", (slug, name) => {
    const c = hallCard("A Hall", [], "hall");
    const card = { ...c, community_dossier: { ...c.community_dossier!, chain_tag: slug } } as Card;
    render(<CardFrontFace card={card} kindColor="var(--kind-community)" flipped={false} onFlip={() => {}} isPulled={false} />);
    expect(screen.getByText(name)).toBeInTheDocument();
  });

  it("any other community's card keeps the slug", () => {
    render(<CardFrontFace card={hallCard("Night Shift", [], "user")} kindColor="var(--kind-community)" flipped={false} onFlip={() => {}} isPulled={false} />);
    expect(screen.getByText("akash")).toBeInTheDocument();
  });
});

describe("3. a Hall card's counts", () => {
  const face = (card: Card) =>
    render(
      <CardFrontFace card={card} kindColor="var(--kind-community)" flipped={false} onFlip={() => {}} isPulled={false} />,
    );

  // What a community card carries on the wire today (§3.2.4), plus the
  // validators stat SA4 adds to chain-Hall cards after posts_7d.
  const members = stat("members", "Members", 87);
  const posts = stat("posts_7d", "Posts (7d)", 14);
  const validators = stat("validators", "Validators", 98);
  const active = stat("active", "Active", 9);
  const access = { key: "access", label: "Access", value: "Public", raw: null, format: "text" } as unknown as CardStat;

  /** The stats row's labels, in order, and its column count. */
  const statsRow = (container: HTMLElement) => {
    const row = container.querySelector('[class*="grid-cols-"]');
    const cols = /grid-cols-(\d)/.exec(row?.className ?? "")?.[1];
    const all = ["Members", "Posts (7d)", "Validators", "Active", "Access"];
    const text = row?.textContent ?? "";
    const labels = all.filter((l) => text.includes(l)).sort((a, b) => text.indexOf(a) - text.indexOf(b));
    return { cols, labels };
  };

  it("chain Hall: exactly Members · Posts (7d) · Validators in the row, nothing under the name", () => {
    const { container } = face(hallCard("Akash Hall", [members, posts, validators, active, access], "hall"));
    expect(screen.getByRole("heading", { level: 3, name: "Akash Hall" })).toBeInTheDocument();
    expect(statsRow(container)).toEqual({ cols: "3", labels: ["Members", "Posts (7d)", "Validators"] });
    expect(screen.getAllByText("Members")).toHaveLength(1);
    expect(screen.queryByText("Active")).toBeNull();
    expect(screen.queryByText("Access")).toBeNull();
  });

  it("the card orders the row itself: a server order of validators before posts_7d still reads Members · Posts (7d) · Validators", () => {
    const { container } = face(hallCard("Akash Hall", [access, validators, active, posts, members], "hall"));
    expect(statsRow(container)).toEqual({ cols: "3", labels: ["Members", "Posts (7d)", "Validators"] });
  });

  it("before the validators stat ships: Members · Posts (7d), never Active in its place", () => {
    const { container } = face(hallCard("Akash Hall", [members, posts, active, access], "hall"));
    expect(statsRow(container)).toEqual({ cols: "2", labels: ["Members", "Posts (7d)"] });
  });

  it("topic Hall (no validators) reads Members · Posts (7d); an unreadable posts count is simply left out", () => {
    const topic = face(hallCard("DeFi Hall", [members, posts, active, access], "hall"));
    expect(statsRow(topic.container)).toEqual({ cols: "2", labels: ["Members", "Posts (7d)"] });
    cleanup();
    const unread = face(hallCard("Akash Hall", [members, validators, access], "hall"));
    expect(statsRow(unread.container)).toEqual({ cols: "2", labels: ["Members", "Validators"] });
  });

  it("any other community is unchanged: Members in the name line, the rest in the row", () => {
    const { container } = face(hallCard("Night Shift", [members, posts, active, access], "user"));
    expect(statsRow(container)).toEqual({ cols: "3", labels: ["Posts (7d)", "Active", "Access"] });
    expect(screen.getByText("Members")).toBeInTheDocument();
  });
});

describe("4. topic Halls 2b (bcc-trust #908): the server names the Hall's kind", () => {
  const withKicker = (kicker: string, hall_kind: "chain" | "topic" | null, topic_label: string | null): Card => {
    const c = hallCard("DeFi Hall", [], "hall");
    return {
      ...c,
      handle: "defi-hall",
      kicker,
      community_dossier: { ...c.community_dossier!, chain_tag: null, hall_kind, topic_label },
    } as Card;
  };

  it("the header word is the server's kicker, verbatim: CHAIN HALL, TOPIC HALL, or HALL for an unknown kind", () => {
    expect(cardHeaderWord(withKicker("CHAIN HALL", "chain", null))).toBe("CHAIN HALL");
    expect(cardHeaderWord(withKicker("TOPIC HALL", "topic", "DeFi"))).toBe("TOPIC HALL");
    // Never a kind guessed from the dossier, the name or the slug.
    expect(cardHeaderWord(withKicker("HALL", null, null))).toBe("HALL");
  });

  it("a topic Hall's card front shows TOPIC HALL and no chain pill", () => {
    render(
      <CardFrontFace
        card={withKicker("TOPIC HALL", "topic", "DeFi")}
        kindColor="var(--kind-community)"
        flipped={false}
        onFlip={() => {}}
        isPulled={false}
       
      />,
    );
    expect(screen.getByText("TOPIC HALL")).toBeInTheDocument();
    expect(screen.queryByText(/CHAIN HALL/)).toBeNull();
    expect(screen.queryByText(/akash/i)).toBeNull();
  });

  it("a stopped network's Hall (validator_count null) states no validator figure", () => {
    render(<HallsList items={[{ ...hall(6), validator_count: null, collection_count: 4 }]} />);
    const link = screen.getByRole("link", { name: /Hall 6/ });
    expect(link).not.toHaveTextContent(/\d+ validator/);
  });

  it("the plain panel states the validators and never a collections figure", () => {
    render(<HallsList items={[{ ...hall(8), validator_count: 327, collection_count: 28 }]} />);
    const link = screen.getByRole("link", { name: /Hall 8/ });
    expect(link).toHaveTextContent("327 validators");
    expect(link).not.toHaveTextContent(/collection/);
    expect(link).not.toHaveTextContent("28");
    cleanup();

    render(<HallsList items={[{ ...hall(9), validator_count: 1, collection_count: 0 }]} />);
    expect(screen.getByRole("link", { name: /Hall 9/ })).toHaveTextContent(/1 validator(?!s)/);
    cleanup();

    render(<HallsList items={[{ ...hall(10), validator_count: 0, collection_count: 5 }]} />);
    expect(screen.getByRole("link", { name: /Hall 10/ })).not.toHaveTextContent(/validator|collection/);
  });

  it("GET /halls items with the v1.260 hall_kind / topic fields draw exactly as before", () => {
    const topicHall: HallItem = {
      ...hall(3),
      chain: null,
      hall_kind: "topic",
      topic: { slug: "defi", label: "DeFi" },
      validator_count: 0,
    };
    const chainHall: HallItem = { ...hall(4), hall_kind: "chain", topic: null };
    const unknownKind: HallItem = { ...hall(5), hall_kind: null, topic: null };

    render(<HallsList items={[topicHall, chainHall, unknownKind]} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    cleanup();

    render(
      <HallsList
        items={[
          { ...topicHall, card: withKicker("TOPIC HALL", "topic", "DeFi") },
          // A distinct card id: the list keys cards by it.
          { ...chainHall, card: { ...hallCard("Akash Hall", []), id: 8 } },
        ]}
      />,
    );
    expect(screen.getAllByTestId("community-card")).toHaveLength(2);
  });
});
