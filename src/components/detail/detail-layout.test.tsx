/**
 * Site Structure A §12: the ONE detail layout, hero option B (Phillip,
 * 2026-11-25). D1 puts communities and Halls on it.
 *   1. DetailHeader: kind · name · @handle · chips · actions · Share ·
 *      back link, and a stats strip of counts only (no text facts, no
 *      blank values);
 *   2. DetailBody: the main column beside the side column, and no empty
 *      aside when a page has no side blocks; DetailPage escapes the 680px
 *      reading cap;
 *   3. GroupDetailShell on a Hall: the header carries the card's own
 *      counts (Members · Posts (7d) · Validators, never Active or
 *      Access), no trading card, and the side column holds the page's
 *      blocks, then About and Facts;
 *   4. a non-Hall community's header lists the card's counts too, with
 *      Access left to the chips; access is said the ONE way the card back
 *      says it (community-access.ts): a delegator group is "Delegators
 *      only", a trust group "Trust N+". An NFT collection has no access word:
 *      the side column holds the collection's facts (no prices) and how
 *      joining works;
 *   5. the build boundary (the shell takes the card rules from hook-free
 *      modules, never from a client card component) moved to the app-wide
 *      scan in src/app/server-client-boundary.test.ts, which also pins this
 *      shell and its helper modules.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { asNftCollectionGroup } from "@/lib/communities/nft-collection";
import type { Card, CardStat, CollectionStats, GroupDetailResponse } from "@/lib/api/types";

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
// The card face's own children: not under test here.
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("@/components/cards/Crest", () => ({ Crest: () => null }));
vi.mock("@/components/cards/CardStandingStrip", () => ({ CardStandingStrip: () => null }));
// The shell's children: stubbed to markers.
vi.mock("@/components/common/ShareButton", () => ({ ShareButton: () => <button type="button">Share</button> }));
vi.mock("@/components/identity/Avatar", () => ({
  Avatar: ({ avatarUrl }: { avatarUrl: string | null }) => <span data-testid="avatar" data-url={avatarUrl ?? "(none)"} />,
}));
vi.mock("@/components/layout/FileRail", () => ({ FileRail: () => <div data-testid="rail" /> }));
vi.mock("@/components/groups/GroupAboutPanel", () => ({ GroupAboutPanel: () => null }));
vi.mock("@/components/groups/GroupFeedSection", () => ({ GroupFeedSection: () => null }));
vi.mock("@/components/groups/GroupMembershipAdmin", () => ({ GroupMembershipAdmin: () => null }));
vi.mock("@/components/groups/GroupMembersStrip", () => ({ GroupMembersStrip: () => null }));
vi.mock("@/components/groups/GroupMembershipStrip", () => ({ GroupMembershipStrip: () => <button type="button">Join</button> }));
vi.mock("@/components/groups/GroupTabs", () => ({ GroupTabs: () => <nav data-testid="tabs" /> }));

const { DetailBody, DetailHeader, DetailPage, SideBlock, headerNameFontSize, headerStatsColumns } = await import(
  "@/components/detail/DetailLayout"
);
const { GroupDetailShell } = await import("@/components/groups/GroupDetailShell");

afterEach(cleanup);

const stat = (key: string, label: string, raw: number): CardStat => ({ key, label, value: String(raw), raw, format: "count" });
const members = stat("members", "Members", 87);
const posts = stat("posts_7d", "Posts (7d)", 14);
const validators = stat("validators", "Validators", 98);
const active = stat("active", "Active", 9);
const access: CardStat = { key: "access", label: "Access", value: "Public", format: "text" };

/** The header's stats strip: its labels in order. */
const headerStats = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("header dl dt")).map((dt) => dt.textContent);

describe("1. DetailHeader", () => {
  it("shows the identity, chips, actions, Share and back link", () => {
    render(
      <DetailHeader
        avatar={<span data-testid="avatar" />}
        kind="CHAIN HALL"
        kindColor="var(--kind-community)"
        name="Akash Hall"
        handle="akash-hall"
        chips={<span>Open to anyone</span>}
        actions={<button type="button">Join</button>}
        share={<button type="button">Share</button>}
        backHref="/communities?tab=halls"
        backLabel="Halls"
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Akash Hall" })).toBeInTheDocument();
    expect(screen.getByText("CHAIN HALL")).toBeInTheDocument();
    expect(screen.getByText("@akash-hall")).toBeInTheDocument();
    expect(screen.getByText("Open to anyone")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← HALLS" })).toHaveAttribute("href", "/communities?tab=halls");
  });

  it("a count of exactly 0 is left out (UI audit A12); a score of 0 still shows", () => {
    const zeroPosts = stat("posts_7d", "Posts (7d)", 0);
    const trustZero: CardStat = { key: "trust", label: "Trust", value: "0", raw: 0, format: "score" };
    const { container } = render(
      <DetailHeader avatar={null} kind="VALIDATOR" kindColor="x" name="N" handle="n" stats={[trustZero, members, zeroPosts]} />,
    );
    expect(headerStats(container)).toEqual(["Trust", "Members"]);
    // The column rule follows what's shown: two counts, two across.
    expect(container.querySelector("header dl")?.className).toContain(headerStatsColumns(2));
  });

  it("only zero counts: no strip at all", () => {
    const { container } = render(
      <DetailHeader avatar={null} kind="HALL" kindColor="x" name="N" handle="n" stats={[stat("members", "Members", 0), stat("posts_7d", "Posts (7d)", 0)]} />,
    );
    expect(container.querySelector("header dl")).toBeNull();
  });

  it("a long name breaks only between words; a too-long word ends in an ellipsis, never split", () => {
    const long = "Perseverance Validators Supercalifragilisticexpialidocious";
    render(<DetailHeader avatar={null} kind="VALIDATOR" kindColor="x" name={long} handle="p" />);
    const h1 = screen.getByRole("heading", { level: 1, name: long });
    // No mid-word breaking anywhere on the heading, and no title (a screen
    // reader could read the name twice).
    expect(h1.getAttribute("style") ?? "").not.toMatch(/word-break|overflow-wrap/);
    expect(h1).not.toHaveAttribute("title");
    // The old size stays on the class: the fallback when a browser drops the
    // container-unit declaration.
    expect(h1.className.split(" ")).toContain("text-[length:clamp(1.75rem,4.5vw,3.25rem)]");
    const words = Array.from(h1.querySelectorAll("span"));
    expect(words.map((w) => w.textContent)).toEqual(["Perseverance", "Validators", "Supercalifragilisticexpialidocious"]);
    for (const w of words) {
      expect(w.className.split(" ")).toEqual(
        expect.arrayContaining(["inline-block", "max-w-full", "whitespace-nowrap", "overflow-x-clip", "text-ellipsis"]),
      );
    }
    // The size follows the longest word and the column's width. jsdom drops a
    // font-size in container units, so pin the wiring in the source; the rule
    // itself is the next test, and the real layout was checked in a browser.
    const src = readFileSync(resolve(process.cwd(), "src/components/detail/DetailLayout.tsx"), "utf-8");
    expect(src).toContain("style={{ fontSize: headerNameFontSize(name, besideName) }}");
    expect(src).toContain("const besideName = nameAction !== undefined ? NAME_ACTION_REM : 0;");
  });

  it("the name's size: the longest spaced word sets it (0.66em a character), six characters at least", () => {
    expect(headerNameFontSize("Akash Hall")).toBe("clamp(1.5rem, min(calc(100cqi / 3.96), 7.5vw), 3.25rem)");
    expect(headerNameFontSize("Perseverance")).toContain("100cqi / 7.92");
    expect(headerNameFontSize("")).toContain("100cqi / 3.96");
    // An unspaced-script word wraps on its own, so it doesn't size the name.
    expect(headerNameFontSize("東京バリデーターノード Akash")).toContain("100cqi / 3.96");
  });

  it("a control beside the name leaves the name the rest of the column", () => {
    expect(headerNameFontSize("Akash Hall", 3.5)).toBe("clamp(1.5rem, min(calc((100cqi - 3.5rem) / 3.96), 7.5vw), 3.25rem)");
  });

  it("nameAction: beside the <h1>, never in it, and before the buttons; without one the name stands as before", () => {
    const { unmount } = render(
      <DetailHeader
        avatar={null}
        kind="MEMBER"
        kindColor="x"
        name="Mara Quinn"
        nameAction={<button type="button">More actions</button>}
        handle="mara"
        actions={<button type="button">Watch</button>}
      />,
    );
    const h1 = screen.getByRole("heading", { level: 1, name: "Mara Quinn" });
    const dots = screen.getByRole("button", { name: "More actions" });
    expect(h1.nextElementSibling).toBe(dots);
    // One line that never wraps: a long name gives way, the control doesn't.
    const line = h1.parentElement as HTMLElement;
    expect(line.className.split(" ")).toContain("flex");
    expect(line.className).not.toContain("flex-wrap");
    expect(h1.className.split(" ")).toEqual(expect.arrayContaining(["min-w-0", "max-sm:grow"]));
    expect((line.parentElement as HTMLElement).style.containerType).toBe("inline-size");
    expect(dots.compareDocumentPosition(screen.getByRole("button", { name: "Watch" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    render(<DetailHeader avatar={null} kind="HALL" kindColor="x" name="Akash Hall" handle="akash" />);
    const plain = screen.getByRole("heading", { level: 1 });
    expect(plain.className).toBe("bcc-stencil text-[length:clamp(1.75rem,4.5vw,3.25rem)] text-bcc-text leading-[0.92]");
    expect((plain.parentElement as HTMLElement).className).toBe("min-w-0 flex-1 basis-[14rem]");
  });

  it("a word in a script without spaces stays plain text and wraps where its script allows", () => {
    render(<DetailHeader avatar={null} kind="VALIDATOR" kindColor="x" name="東京バリデーターノード Akash" handle="t" />);
    const h1 = screen.getByRole("heading", { level: 1, name: "東京バリデーターノード Akash" });
    const boxed = Array.from(h1.querySelectorAll("span")).map((s) => s.textContent);
    expect(boxed).toEqual(["Akash"]);
    expect(h1.textContent).toBe("東京バリデーターノード Akash");
  });

  it("the name has its row to itself, in a size container; the buttons come under it", () => {
    render(
      <DetailHeader
        avatar={null}
        kind="VALIDATOR"
        kindColor="x"
        name="Perseverance"
        handle="perseverance-juno"
        actions={<button type="button">Watch</button>}
        share={<button type="button">Share</button>}
      />,
    );
    const share = screen.getByRole("button", { name: "Share" });
    const h1 = screen.getByRole("heading", { level: 1 });
    const column = h1.parentElement as HTMLElement;
    expect(column.style.containerType).toBe("inline-size");
    expect(column.contains(share)).toBe(false);
    // Share and the page's own actions are items of ONE row, Share first
    // (project owner, 2026-12-17: Share sat up beside the kind word).
    const row = share.closest("[data-header-actions]") as HTMLElement;
    expect(Array.from(row.children).map((el) => el.textContent)).toEqual(["Share", "Watch"]);
    expect(h1.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // From md up the whole identity asks for the avatar and the name's 26rem,
    // so an aside drops below it rather than squeeze the name.
    expect((row.parentElement as HTMLElement).className.split(" ")).toEqual(
      expect.arrayContaining(["min-w-0", "flex-1", "md:basis-[31.25rem]"]),
    );
  });

  it("no row at all when the page offers no button", () => {
    const { container } = render(<DetailHeader avatar={null} kind="VALIDATOR" kindColor="x" name="P" handle="p" />);
    expect(container.querySelector("[data-header-actions]")).toBeNull();
  });

  it("the row puts every note under itself, whichever button it belongs to", () => {
    render(
      <DetailHeader
        avatar={null}
        kind="VALIDATOR"
        kindColor="x"
        name="P"
        handle="p"
        actions={
          <>
            <button type="button" aria-describedby="why">Message</button>
            <p id="why">Sign in to send a message.</p>
            <button type="button">Watch</button>
          </>
        }
      />,
    );
    const row = screen.getByRole("button", { name: "Message" }).closest("[data-header-actions]") as HTMLElement;
    const classes = row.className.split(" ");
    // Centred on one line; a full-width break after the last button, and the
    // notes after the break. jsdom has no layout, so the rule is what's pinned.
    expect(classes).toEqual(
      expect.arrayContaining([
        "flex", "flex-wrap", "items-center", "gap-2",
        "after:order-1", "after:basis-full", "[&_p]:order-2", "[&_p]:mt-0",
      ]),
    );
    expect(screen.getByRole("button", { name: "Message" })).toHaveAccessibleDescription("Sign in to send a message.");
  });

  it("on a phone the buttons share each line's width, Share alone keeps its own, and a Hall's own row joins in", () => {
    render(
      <DetailHeader
        avatar={null}
        kind="VALIDATOR"
        kindColor="x"
        name="P"
        handle="p"
        share={<button type="button">Share</button>}
      />,
    );
    const row = screen.getByRole("button", { name: "Share" }).closest("[data-header-actions]") as HTMLElement;
    expect(row.className.split(" ")).toEqual(
      expect.arrayContaining([
        "max-sm:[&_.bcc-btn]:grow",
        "max-sm:[&>div:not(:only-child)]:grow",
        "[&>[data-control-row]]:contents",
      ]),
    );
    expect(readFileSync(resolve(process.cwd(), "src/components/halls/HallMembershipControls.tsx"), "utf8")).toContain(
      'data-control-row=""',
    );
  });

  it("the counts box is as wide as its counts: the same fixed width each, never stretched", () => {
    for (const count of [1, 2, 3, 4, 5, 6]) {
      const columns = headerStatsColumns(count).split(" ");
      // Phones: up to three in a row, then two across. From sm: one row.
      expect(columns).toEqual([
        `grid-cols-[repeat(${count <= 3 ? count : 2},minmax(0,8.75rem))]`,
        `sm:grid-cols-[repeat(${count},minmax(0,8.75rem))]`,
      ]);
    }
    const { container } = render(
      <DetailHeader avatar={null} kind="VALIDATOR" kindColor="x" name="N" handle="n" stats={[members]} />,
    );
    const box = container.querySelector("header dl") as HTMLElement;
    expect(box.className.split(" ")).toEqual(expect.arrayContaining(["w-fit", "max-w-full"]));
    expect(box.className).not.toMatch(/(^| )(w-full|max-w-\[)/);
  });

  it("a section goes between the buttons and the counts; an aside beside the identity", () => {
    const { container } = render(
      <DetailHeader
        avatar={null}
        kind="VALIDATOR"
        kindColor="x"
        name="N"
        handle="n"
        actions={<button type="button">Watch</button>}
        aside={<div data-testid="aside" />}
        section={<div data-testid="section" />}
        stats={[members]}
      />,
    );
    const inOrder = [
      screen.getByRole("button", { name: "Watch" }),
      screen.getByTestId("aside"),
      screen.getByTestId("section"),
      container.querySelector("header dl") as HTMLElement,
    ];
    inOrder.reduce((before, after) => {
      expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      return after;
    });
    expect(screen.getByTestId("section").parentElement?.tagName).toBe("HEADER");
  });

  it("a long handle stays on one line, cut with an ellipsis", () => {
    render(<DetailHeader avatar={null} kind="VALIDATOR" kindColor="x" name="P" handle="perseverance-juno-9dgnc2" />);
    const handle = screen.getByText("@perseverance-juno-9dgnc2");
    expect(handle.className.split(" ")).toContain("truncate");
    expect(handle).not.toHaveAttribute("title");
  });

  it("the stats strip holds counts only: no text fact, no blank value", () => {
    const blank: CardStat = { ...active, value: "" };
    const { container } = render(
      <DetailHeader avatar={null} kind="COMMUNITY" kindColor="x" name="N" handle="n" stats={[members, access, blank, posts]} />,
    );
    expect(headerStats(container)).toEqual(["Members", "Posts (7d)"]);
    expect(container.querySelector("header dl")?.className).toContain(headerStatsColumns(2));
  });

  it("no '@' line for a page with no handle", () => {
    render(<DetailHeader avatar={null} kind="PROJECT" kindColor="x" name="Forge" handle="" />);
    expect(screen.queryByText(/^@/)).toBeNull();
  });

  it("no strip at all when there is nothing to count; no back link without a label", () => {
    const { container } = render(<DetailHeader avatar={null} kind="COMMUNITY" kindColor="x" name="N" handle="n" stats={[access]} />);
    expect(container.querySelector("header dl")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("2. DetailBody and DetailPage", () => {
  it("puts the side blocks in an aside beside the main column", () => {
    render(<DetailBody main={<p>tabs</p>} side={<SideBlock title="Facts">x</SideBlock>} />);
    const aside = screen.getByRole("complementary");
    expect(within(aside).getByRole("region", { name: "Facts" })).toHaveTextContent("FACTS");
    expect(screen.getByText("tabs").closest("aside")).toBeNull();
  });

  it("no aside when the page has no side blocks", () => {
    render(<DetailBody main={<p>tabs</p>} />);
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("DetailPage opts out of the 680px reading cap", () => {
    render(<DetailPage>x</DetailPage>);
    // The page's one <main> is AppShell's; the layout is a plain wrapper.
    expect(screen.queryByRole("main")).toBeNull();
    expect(document.querySelector("[data-detail-page]")).toHaveClass("bcc-page-wide");
  });
});

function communityCard(stats: CardStat[], dossierType: "hall" | "user" | "validator" | "nft", crestUrl: string | null = null): Card {
  return {
    id: 7,
    name: "Akash Hall",
    handle: "akash-hall",
    card_kind: "community",
    kicker: dossierType === "hall" ? "CHAIN HALL" : "COMMUNITY",
    crest: { initials: "AH", monogram_color: "#8a8a8a", background_kind: "solid", background_value: "#222222", image_url: crestUrl },
    stats,
    member_dossier: null,
    community_dossier: { type: dossierType, privacy: "open", member_count: 87, verification: null, chain_tag: "akash", trust_min: null, collection_stats: null },
  } as unknown as Card;
}

function group(card: Card, over: Partial<GroupDetailResponse> = {}): GroupDetailResponse {
  return {
    id: 7,
    slug: "akash-hall",
    name: "Akash Hall",
    type: card.community_dossier?.type ?? "user",
    privacy: "open",
    image_url: null,
    description: "Where Akash operators and delegators talk upgrades.",
    chain_tag: "akash",
    verification: null,
    trust_min: null,
    collection_stats: null,
    viewer_membership: null,
    card,
    ...over,
  } as unknown as GroupDetailResponse;
}

describe("3. a Hall on the shared layout", () => {
  const renderHall = (stats: CardStat[]) =>
    render(
      <GroupDetailShell
        group={group(communityCard(stats, "hall"))}
        urlBase="/communities/akash-hall"
        sharePath="/communities/akash-hall"
        backHref="/communities?tab=halls"
        backLabel="Halls"
        actions={<button type="button">Set as primary</button>}
        side={<SideBlock title="Your status here">status copy</SideBlock>}
      />,
    );

  it("the header carries the card's counts: Members · Posts (7d) · Validators, whatever the server's order", () => {
    const { container } = renderHall([access, validators, active, posts, members]);
    expect(headerStats(container)).toEqual(["Members", "Posts (7d)", "Validators"]);
    expect(screen.getByText("CHAIN HALL")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set as primary" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
    // A Hall's own controls are buttons: one row with Share.
    const row = screen.getByRole("button", { name: "Share" }).closest("[data-header-actions]");
    expect(row).toContainElement(screen.getByRole("button", { name: "Set as primary" }));
  });

  it("an unreadable posts count is left out of the header, never a 0", () => {
    const { container } = renderHall([members, validators, access]);
    expect(headerStats(container)).toEqual(["Members", "Validators"]);
  });

  it("the side column: the page's own blocks first, then About and Facts", () => {
    renderHall([members, posts, validators]);
    const aside = screen.getByRole("complementary");
    const blocks = within(aside).getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(blocks).toEqual(["Your status here", "About", "Facts"]);
    // The chain's name, not its code (communityChainLabel).
    expect(within(aside).getByRole("region", { name: "Facts" })).toHaveTextContent("Akash");
    // The tab strip is in the main column, not the side.
    expect(within(aside).queryByTestId("tabs")).toBeNull();
    expect(screen.getByTestId("tabs")).toBeInTheDocument();
  });

  it("the Facts block names Bitcoin, not its code", () => {
    render(<GroupDetailShell group={group(communityCard([members], "hall"), { chain_tag: "bitcoin" })} />);
    expect(within(screen.getByRole("region", { name: "Facts" })).getByText("Bitcoin")).toBeInTheDocument();
  });

  it("an empty description drops the About block", () => {
    render(<GroupDetailShell group={group(communityCard([members], "hall"), { description: "  " })} />);
    const blocks = within(screen.getByRole("complementary"))
      .getAllByRole("region")
      .map((r) => r.getAttribute("aria-label"));
    expect(blocks).toEqual(["Facts"]);
  });
});

describe("4. any other community", () => {
  it("lists the card's counts, Access left to the chips, with the plain Join", () => {
    const { container } = render(<GroupDetailShell group={group(communityCard([members, posts, active, access], "user"))} />);
    expect(headerStats(container)).toEqual(["Posts (7d)", "Active", "Members"]);
    expect(screen.getAllByText("Open to all")).toHaveLength(2);
    // The membership strip is a panel, not a button: beside the identity.
    expect(screen.getByRole("button", { name: "Join" }).closest("[data-header-actions]")).toBeNull();
  });

  describe("the access chip says how to get in, so only to someone who isn't in", () => {
    const chips = () => {
      const row = screen.getByRole("heading", { level: 1 }).parentElement?.lastElementChild;
      return row?.tagName === "DIV" ? Array.from(row.children, (chip) => chip.textContent) : null;
    };
    const show = (viewer_membership: GroupDetailResponse["viewer_membership"], over: Partial<GroupDetailResponse> = {}) =>
      render(<GroupDetailShell group={group(communityCard([members], "user"), { privacy: "closed", viewer_membership, ...over })} />);
    const joined = { is_member: true, joined_at: "2026-12-01T00:00:00Z", status: "member" } as const;

    it.each([
      ["signed out", null],
      ["not a member", { is_member: false, joined_at: null, status: "none" }],
      ["waiting for an answer", { is_member: false, joined_at: null, status: "requested" }],
      ["invited", { is_member: false, joined_at: null, status: "invited" }],
    ] as const)("%s: shown", (_who, membership) => {
      show(membership);
      expect(chips()).toEqual(["Request to join", "Akash"]);
    });

    it("a member: left out, the other chips and the Facts block stay", () => {
      show(joined);
      expect(chips()).toEqual(["Akash"]);
      expect(within(screen.getByRole("region", { name: "Facts" })).getByText("Request to join")).toBeInTheDocument();
    });

    it("not a member of a community without a chain: shown on its own", () => {
      show(null, { chain_tag: null });
      expect(chips()).toEqual(["Request to join"]);
    });

    it("a member of a verified community without a chain: the verified chip stays", () => {
      show(joined, { chain_tag: null, verification: { kind: "on_chain", label: "On-chain verified holders" } });
      expect(chips()).toEqual(["On-chain verified holders"]);
    });

    it("a member, and nothing else to say: no empty row", () => {
      show(joined, { chain_tag: null });
      expect(chips()).toBeNull();
    });
  });

  it("a trust-gated group reads its gate, as the card back does", () => {
    render(<GroupDetailShell group={group(communityCard([members], "user"), { trust_min: 50 })} />);
    expect(screen.getAllByText("Trust 50+")).toHaveLength(2);
    expect(screen.queryByText("Open to all")).toBeNull();
  });

  it("a delegator group is delegators-only, never a request queue", () => {
    render(<GroupDetailShell group={group(communityCard([members], "validator"), { type: "validator", privacy: "closed" })} />);
    expect(screen.getAllByText("Delegators only")).toHaveLength(2);
    expect(screen.queryByText(/request/i)).toBeNull();
  });

  const collection = (over: Partial<CollectionStats> = {}): CollectionStats =>
    ({
      token_standard: "ERC-721",
      holders_display: "1,204",
      supply_display: "5,000",
      floor_display: "0.42 ETH",
      volume_display: "88 ETH",
      listed_display: "3%",
      royalty_display: "5%",
      min_balance_display: "1 NFT",
      marketplace: { url: "https://market.example/c/smiths", label: "Market" },
      ...over,
    }) as CollectionStats;

  it("an NFT collection: its facts and how joining works beside the feed, no prices, no access word", () => {
    const { container } = render(
      <GroupDetailShell
        group={group(communityCard([members, posts, access], "nft"), { type: "nft", chain_tag: "ethereum", member_count: 12, collection_stats: collection() })}
      />,
    );
    // Nobody approves anyone: the wallet decides, and the join box says so.
    expect(document.body).not.toHaveTextContent(/Open to all|Private|Requires/);
    // Its members are a fact of the collection's block, not a header count.
    expect(headerStats(container)).toEqual([]);

    const block = screen.getByRole("region", { name: "The collection" });
    expect(Array.from(block.querySelectorAll("dt")).map((dt) => dt.textContent)).toEqual([
      "Chain", "Standard", "Holders", "Supply", "Members here",
    ]);
    expect(block).toHaveTextContent("ERC-721");
    expect(block).toHaveTextContent("1,204");
    expect(block).toHaveTextContent("5,000");
    const link = within(block).getByRole("link", { name: "View on Market ↗" });
    expect(link).toHaveAttribute("href", "https://market.example/c/smiths");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    // BCC never puts price forward.
    expect(document.body).not.toHaveTextContent(/0\.42 ETH|88 ETH|Floor|Volume|Royalty|Listed/);

    const how = screen.getByRole("region", { name: "How joining works" });
    expect(Array.from(how.querySelectorAll("p")).map((p) => p.textContent)).toEqual([
      "Own 1 NFT from this collection. We check the wallets you linked to BCC.",
      "Joining shows others that you own one: members see who’s in, and your profile lists your communities.",
      "If you later own fewer than that, you leave the community automatically.",
    ]);

    const order = within(screen.getByRole("complementary"))
      .getAllByRole("region")
      .map((r) => r.getAttribute("aria-label"));
    expect(order).toEqual(["The collection", "How joining works"]);
  });

  it("an NFT collection's address is not shown as a name", () => {
    // As community-detail.tsx hands it over.
    const shown = asNftCollectionGroup(
      group({ ...communityCard([members], "nft"), bio: "" }, { type: "nft", chain_tag: "ethereum", member_count: 12, collection_stats: collection() }),
    );
    render(<GroupDetailShell group={shown} />);
    expect(screen.getByText("NFT COLLECTION")).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).queryByText(/^@/)).toBeNull();
  });

  it("no Collection block for a group without a collection", () => {
    render(<GroupDetailShell group={group(communityCard([members], "user"))} />);
    expect(screen.queryByRole("region", { name: "The collection" })).toBeNull();
  });

  it("an empty group image falls through to the card's crest image", () => {
    render(
      <GroupDetailShell
        group={group(communityCard([members], "user", "https://img.example/crest.png"), { image_url: "" })}
      />,
    );
    expect(screen.getByTestId("avatar")).toHaveAttribute("data-url", "https://img.example/crest.png");
  });
});
