/**
 * Communities lists the groups members make, and its old type tabs land on
 * their new homes on Explore (the owner, 2026-12-18: "the explore page has
 * every group BCC creates and Community is every group users make").
 *
 * - All communities reads `kind=user`; My communities reads every kind
 *   (every group the member is in, Halls included). The chain and a name
 *   search are combined at the server.
 * - The Type chips are gone.
 * - ?tab=halls, ?tab=gated, ?tab=delegators and ?verified=1 redirect to
 *   Explore ▸ Chain Halls, NFT Collections ▸ Groups and Validators
 *   Communities; ?tab=member to the plain list. Each keeps its chain, search
 *   and page (under Chain Halls' own keys there).
 * - Create community is the header's action.
 *
 * The page is a server component: it's awaited with its searchParams and
 * the tree rendered, with the session, the API and the heavy children
 * mocked. Explore's side is explore-group-lists.test.tsx.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";


const session = vi.hoisted(() => ({ value: null as null | { bccToken: string } }));
const nav = vi.hoisted(() => ({ redirect: vi.fn() }));
const discovery = vi.hoisted(() => ({ fn: vi.fn() }));
const halls = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    nav.redirect(to);
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  usePathname: () => "/communities",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/form", () => ({
  default: ({ children, ...props }: { children: ReactNode; action: string; className?: string }) => (
    <form {...props}>{children}</form>
  ),
}));
vi.mock("@/lib/api/groups-discovery-endpoints", () => ({
  getGroupsDiscovery: (...args: unknown[]) => discovery.fn(...args),
}));
vi.mock("@/components/communities/CommunityCardGrid", () => ({
  CommunityCardGrid: ({ cards }: { cards: unknown[] }) => <div><p>{cards.length} cards</p><h3>Example community</h3></div>,
}));
vi.mock("@/components/communities/MyGroupInvitations", () => ({ MyGroupInvitations: () => null }));
vi.mock("@/components/communities/HallsTabPanel", () => ({
  HallsTabPanel: () => <section data-testid="hall-results">Hall results</section>,
  loadHalls: (...args: unknown[]) => halls.fn(...args),
}));
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => <p data-testid="rail" /> }));
// A name search is read in the browser (community-search-results.test.tsx
// covers it); here, only what the page hands it.
vi.mock("@/components/communities/CommunitySearchResults", () => ({
  CommunitySearchResults: (p: {
    q: string; path: string; chain: string | null; mineOnly: boolean; page: number;
    kind: string; hallsListing: boolean; lede: ReactNode; empty: ReactNode;
  }) => (
    <section
      data-testid="search-results"
      data-props={JSON.stringify({ q: p.q, path: p.path, chain: p.chain, mineOnly: p.mineOnly, page: p.page, kind: p.kind, hallsListing: p.hallsListing })}
    >
      {p.lede}
      <div data-testid="search-empty">{p.empty}</div>
    </section>
  ),
}));
// CLEAR's focus move is unit-tested in focus-on-click-link.test.tsx; here,
// only where it sends focus.
vi.mock("@/components/ui/FocusOnClickLink", () => ({
  FocusOnClickLink: ({ href, focusId, className, children }: { href: string; focusId: string; className?: string; children: ReactNode }) => (
    <a href={href} data-focus-id={focusId} className={className}>
      {children}
    </a>
  ),
}));

const { default: CommunitiesPage, metadata } = await import("./page");
const { groupListHref, groupListKeys } = await import("@/components/communities/group-list-url");
const { VALIDATOR_LIST_KEYS } = await import("@/lib/directory/validator-list-url");

function listPage(page: number, total: number, totalPages = 1, count = 0) {
  return {
    items: Array.from({ length: count }, (_, i) => ({ card: { id: i } })),
    pagination: { page, page_size: 24, total, total_pages: totalPages },
  };
}

beforeEach(() => {
  session.value = null;
  nav.redirect.mockReset();
  discovery.fn.mockReset();
  discovery.fn.mockResolvedValue(listPage(1, 0));
  halls.fn.mockReset();
  halls.fn.mockResolvedValue({ result: null, error: null });
});
afterEach(cleanup);

async function show(params: Record<string, string>) {
  return render(await CommunitiesPage({ searchParams: Promise.resolve(params) }));
}

const tabsNav = () => screen.getByRole("navigation", { name: "Communities sections" });
const sentQuery = () => discovery.fn.mock.calls[0]?.[0] as Record<string, unknown>;
const searchProps = () => JSON.parse(screen.getByTestId("search-results").getAttribute("data-props") ?? "{}") as Record<string, unknown>;
const hrefParams = (link: HTMLElement) => new URL(link.getAttribute("href") ?? "", "https://example.test").searchParams;

it.each([{}, { chain: "cosmos" }, { mine: "1" }])("keeps a named results section through populated, empty and failed discovery: %j", async (params) => {
  session.value = { bccToken: "t" };
  discovery.fn.mockResolvedValue(listPage(1, 1, 1, 1));
  await show(params);
  const region = screen.getByRole("region", { name: "Community results" });
  expect(within(region).getAllByRole("heading").map((element) => element.tagName)).toEqual(["H2", "H3"]);
  for (const failed of [false, true]) {
    cleanup();
    if (failed) discovery.fn.mockRejectedValue(new Error("unavailable"));
    else discovery.fn.mockResolvedValue(listPage(1, 0));
    await show(params);
    expect(within(screen.getByRole("region", { name: "Community results" })).getByRole("heading", { level: 2, name: "Community results" })).toBeInTheDocument();
  }
});

it.each([{}, { mine: "1" }, { chain: "cosmos" }])("%j is headed Communities, and says what it lists", async (params) => {
  await show(params as Record<string, string>);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Communities$/);
  expect(screen.getByText("Communities started by members around shared interests.")).toBeInTheDocument();
});

it("hides the rail's two path lines on a phone, and only those", async () => {
  await show({});
  expect(screen.getByTestId("rail").parentElement).toHaveClass("max-sm:hidden");
  expect(screen.getByRole("heading", { level: 1 }).closest(".max-sm\\:hidden")).toBeNull();
});

describe("the list URL helper (group-list-url.ts)", () => {
  it("spells each list's URL, with optional chain, query, membership and page (page 1 left off)", () => {
    expect(groupListHref("/communities")).toBe("/communities");
    expect(groupListHref("/communities", { chain: "cosmos", page: 2 })).toBe("/communities?chain=cosmos&page=2");
    expect(groupListHref("/communities", { mine: true, page: 1 })).toBe("/communities?mine=1");
    expect(groupListHref("/communities", { chain: "cosmos", q: "forge & friends", mine: true, page: 2 })).toBe(
      "/communities?mine=1&chain=cosmos&q=forge%20%26%20friends&page=2",
    );
    // Chain Halls' own keys, never an old validator link's `chain` / `q` / `page`.
    expect(groupListHref("/explore", { chain: "akash", q: "hub", page: 3 })).toBe("/explore?hall_chain=akash&hall_q=hub&hall_page=3");
    for (const key of Object.values(groupListKeys("/explore"))) {
      expect(VALIDATOR_LIST_KEYS as readonly string[]).not.toContain(key);
    }
    expect(groupListHref("/explore/creators", { q: "punks" })).toBe("/explore/creators?q=punks");
    expect(groupListHref("/explore/validator-communities", { chain: "", q: "" })).toBe("/explore/validator-communities");
  });
});

describe("the tabs", () => {
  it("offers All communities and My communities, with 44px targets", async () => {
    await show({});
    const links = within(tabsNav()).getAllByRole("link");
    expect(links.map((a) => a.textContent?.replace(/\d/g, ""))).toEqual(["All communities", "My communities"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/communities",
      "/communities?mine=1",
    ]);
    for (const link of links) expect(link.className).toContain("min-h-[44px]");
  });

  it("unfiltered, the scope tab carries the count", async () => {
    discovery.fn.mockResolvedValue(listPage(1, 58, 3, 24));
    await show({});
    expect(within(tabsNav()).getByRole("link", { current: "page" }).textContent).toBe("All communities58");
    expect(screen.getByText("58 COMMUNITIES")).toBeInTheDocument();
  });

  it("filtered, the count moves to the results line", async () => {
    discovery.fn.mockResolvedValue(listPage(1, 33, 2, 24));
    await show({ chain: "cosmos" });
    // The scope tab's count is its whole list's, so a narrowed list's
    // total isn't put on it: "All communities 33" would be false.
    expect(within(tabsNav()).getByRole("link", { current: "page" }).textContent).toBe("All communities");
    expect(screen.getByText("33 COMMUNITIES")).toBeInTheDocument();
  });

  it("scope switching keeps chain and search, and resets the page", async () => {
    await show({ chain: "cosmos", q: "forge & friends", page: "3" });
    const mine = hrefParams(within(tabsNav()).getByRole("link", { name: "My communities" }));
    expect(Object.fromEntries(mine)).toEqual({ chain: "cosmos", q: "forge & friends", mine: "1" });
    cleanup();
    await show({ mine: "1", chain: "cosmos", q: "forge", page: "2" });
    const all = hrefParams(within(tabsNav()).getByRole("link", { name: "All communities" }));
    expect(Object.fromEntries(all)).toEqual({ chain: "cosmos", q: "forge" });
  });
});

describe("only the groups members make", () => {
  it("asks for kind=user, with the scope, chain and page", async () => {
    await show({});
    expect(sentQuery()).toEqual({ kind: "user", mine: false, page: 1, page_size: 24 });
    discovery.fn.mockClear();
    cleanup();
    await show({ chain: "cosmos", page: "2" });
    expect(sentQuery()).toEqual({ kind: "user", mine: false, chain: "cosmos", page: 2, page_size: 24 });
    expect(halls.fn).not.toHaveBeenCalled();
  });

  it("has no Type chips: there is one kind here", async () => {
    await show({});
    expect(screen.queryByRole("group", { name: "TYPE" })).toBeNull();
    expect(screen.queryByText("TYPE")).toBeNull();
    for (const old of ["HALLS", "NFT HOLDER GROUPS", "DELEGATOR GROUPS", "MEMBER-CREATED GROUPS"]) {
      expect(screen.queryByRole("link", { name: old })).toBeNull();
    }
  });

  it("combines mine, chain and search for the browser-side search, and clears only filters", async () => {
    session.value = { bccToken: "t" };
    const { container } = await show({ mine: "1", chain: "cosmos", q: "forge & friends", page: "2" });
    // The server never runs the search; it hands every filter to the browser.
    expect(discovery.fn).not.toHaveBeenCalled();
    // My communities: every kind of group the member is in.
    expect(searchProps()).toEqual({ q: "forge & friends", path: "/communities", chain: "cosmos", mineOnly: true, page: 2, kind: null, hallsListing: false });
    expect(within(screen.getByTestId("search-empty")).getByText("No communities match your search.")).toBeInTheDocument();
    const form = container.querySelector('form[action="/communities"]');
    expect(form?.querySelector('input[type="hidden"][name="mine"]')?.getAttribute("value")).toBe("1");
    expect(form?.querySelector('input[name="tab"]')).toBeNull();
    expect(screen.getByRole("combobox", { name: "CHAIN" })).toHaveValue("cosmos");
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toHaveValue("forge & friends");
    expect(form?.querySelector('input[name="page"]')).toBeNull();
    const clear = screen.getByRole("link", { name: "CLEAR FILTERS" });
    expect(clear.getAttribute("href")).toBe("/communities?mine=1");
    // CLEAR removes itself, so it leaves focus on the search field.
    const focusId = clear.getAttribute("data-focus-id");
    expect(focusId).not.toBeNull();
    expect(document.getElementById(focusId!)).toBe(screen.getByRole("searchbox", { name: "SEARCH" }));
  });

  it("keeps the filters in the server-rendered list's pagination", async () => {
    session.value = { bccToken: "t" };
    discovery.fn.mockResolvedValue(listPage(2, 60, 3, 24));
    await show({ mine: "1", chain: "cosmos", page: "2" });
    expect(sentQuery()).toEqual({ mine: true, chain: "cosmos", page: 2, page_size: 24 });
    expect(screen.getByText("60 COMMUNITIES")).toBeInTheDocument();
    // PagerNavLinks: PagerNav's pager, as links.
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(Object.fromEntries(hrefParams(within(pager).getByRole("link", { name: "← PREV" })))).toEqual({ chain: "cosmos", mine: "1" });
    expect(Object.fromEntries(hrefParams(within(pager).getByRole("link", { name: "NEXT →" })))).toEqual({ chain: "cosmos", mine: "1", page: "3" });
    expect(within(pager).getByText("PAGE 2 / 3")).toBeInTheDocument();
  });

  it("cuts a name search from an edited link to the API's 100 characters, so it isn't refused", async () => {
    // The field stops at 100 (maxLength); a longer `q` can only come from a
    // hand-edited URL, and the API answers 400 past 100.
    const long = "w".repeat(100);
    await show({ q: `  ${long}xyz  ` });
    expect(searchProps()).toMatchObject({ q: long });
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toHaveValue(long);
  });

  it("cuts in characters: an emoji on the 100th character stays whole and the page still renders", async () => {
    // 99 characters, then an emoji (two UTF-16 units). A cut in UTF-16 units
    // would keep half of it, and encodeURIComponent throws on that while
    // the page builds its links. The API counts characters, so 100 of
    // them is within its limit.
    const kept = `${"www ".repeat(25).trim()}😀`;
    await show({ q: `${kept}😀xyz` });
    expect(Array.from(kept)).toHaveLength(100);
    expect(searchProps()).toMatchObject({ q: kept });
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toHaveValue(kept);
    const all = hrefParams(within(tabsNav()).getByRole("link", { name: "All communities" }));
    expect(all.get("q")).toBe(kept);
  });

  it("hands a trimmed name search to the browser", async () => {
    await show({ q: "  workshop  " });
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(searchProps()).toMatchObject({ q: "workshop", kind: "user", mineOnly: false, hallsListing: false });
    const search = screen.getByRole("searchbox", { name: "SEARCH" });
    expect(search).toHaveAttribute("maxLength", "100");
    expect(search).toHaveValue("workshop");
    expect(search.closest("form")).toContainElement(screen.getByRole("button", { name: "Search" }));
  });

  it("never searches on the server, signed out or in", async () => {
    // Every server request comes from the frontend's host, so a signed-out
    // search there would share one rate limit with every other visitor.
    for (const [signedIn, params] of [
      [false, { q: "forge" }],
      [true, { q: "forge", mine: "1" }],
    ] as const) {
      cleanup();
      session.value = signedIn ? { bccToken: "t" } : null;
      await show(params);
      expect(discovery.fn, JSON.stringify(params)).not.toHaveBeenCalled();
      expect(halls.fn, JSON.stringify(params)).not.toHaveBeenCalled();
      expect(screen.getByTestId("search-results")).toBeInTheDocument();
      // The filters stay server-rendered above the results.
      expect(screen.getByRole("searchbox", { name: "SEARCH" })).toHaveValue(params.q);
    }
  });

  it("keeps the focused search field mounted across a search and CLEAR FILTERS", async () => {
    // A field re-keyed by q is replaced on every search: Enter, and CLEAR's
    // focus move onto it, would both end on <body>.
    const view = await show({ q: "forge" });
    const search = screen.getByRole("searchbox", { name: "SEARCH" });
    search.focus();
    view.rerender(await CommunitiesPage({ searchParams: Promise.resolve({ q: "workshop" }) }));
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toBe(search);
    expect(document.activeElement).toBe(search);
    expect(search).toHaveValue("workshop");
    view.rerender(await CommunitiesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toBe(search);
    expect(document.activeElement).toBe(search);
    expect(search).toHaveValue("");
  });

  it("CLEAR FILTERS shows only while a filter is set", async () => {
    await show({});
    expect(screen.queryByRole("link", { name: "CLEAR FILTERS" })).toBeNull();
    cleanup();
    await show({ mine: "1" });
    expect(screen.queryByRole("link", { name: "CLEAR FILTERS" })).toBeNull();
    for (const params of [{ q: "forge" }, { chain: "cosmos" }]) {
      cleanup();
      await show(params);
      expect(screen.getByRole("link", { name: "CLEAR FILTERS" }).getAttribute("href"), JSON.stringify(params)).toBe("/communities");
    }
  });

  it("drops a chain the picker doesn't know", async () => {
    await show({ chain: "not-a-chain" });
    expect(sentQuery()).toEqual({ kind: "user", mine: false, page: 1, page_size: 24 });
    expect(screen.getByRole("combobox", { name: "CHAIN" })).toHaveValue("");
  });
});

describe("membership scope", () => {
  it("signed in: two scope tabs and no Verified chip", async () => {
    session.value = { bccToken: "t" };
    await show({});
    expect(within(tabsNav()).getAllByRole("link").map((a) => a.textContent?.replace(/\d/g, ""))).toEqual(["All communities", "My communities"]);
    expect(screen.queryByRole("link", { name: "VERIFIED" })).toBeNull();
    expect(sentQuery()).toEqual({ kind: "user", mine: false, page: 1, page_size: 24 });
  });

  it("signed out: My communities remains discoverable and explains sign-in", async () => {
    await show({});
    expect(within(tabsNav()).getByRole("link", { name: "My communities" })).toBeInTheDocument();
    expect(sentQuery()).toEqual({ kind: "user", mine: false, page: 1, page_size: 24 });
    cleanup();
    await show({ mine: "1" });
    expect(screen.getByRole("heading", { name: "Sign in to see your communities." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SIGN IN →" })).toHaveAttribute("href", "/login");
  });

  it("My communities lists every group the member is in, of every kind, and keeps `mine` through the chain form", async () => {
    session.value = { bccToken: "t" };
    const { container } = await show({ mine: "1" });
    expect(within(tabsNav()).getByRole("link", { name: /^My communities/ }).getAttribute("aria-current")).toBe("page");
    // No `kind`: Halls, holder and delegator groups the member joined are theirs too.
    expect(sentQuery()).toEqual({ mine: true, page: 1, page_size: 24 });
    expect(halls.fn).not.toHaveBeenCalled();
    expect(container.querySelector('form input[name="mine"]')?.getAttribute("value")).toBe("1");
  });
});

describe("old type links land on their new homes, keeping chain, search and page", () => {
  it.each<[Record<string, string>, string]>([
    [{ tab: "halls" }, "/explore"],
    // A Hall link keeps a chain the dropdown doesn't offer; Explore has no My
    // scope. Chain Halls' own keys: a plain `chain` on /explore is an old
    // validator link's. An old /halls?chain= link arrives this way too.
    [{ tab: "halls", chain: "akash", q: "hub", page: "2", mine: "1" }, "/explore?hall_chain=akash&hall_q=hub&hall_page=2"],
    [{ tab: "gated" }, "/explore/creators"],
    [{ tab: "gated", chain: "cosmos", page: "3" }, "/explore/creators?chain=cosmos&page=3"],
    [{ tab: "gated", chain: "not-a-chain" }, "/explore/creators"],
    [{ tab: "delegators" }, "/explore/validator-communities"],
    [{ tab: "delegators", mine: "1", q: "lion", chain: "osmosis" }, "/explore/validator-communities?chain=osmosis&q=lion"],
    // Member-made groups are all this page holds: the plain list, scope kept.
    [{ tab: "member" }, "/communities"],
    [{ tab: "member", mine: "1", chain: "cosmos", q: "forge", page: "2" }, "/communities?mine=1&chain=cosmos&q=forge&page=2"],
  ])("%j → %s", async (params, to) => {
    await expect(show(params)).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith(to);
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(halls.fn).not.toHaveBeenCalled();
  });

  it("an unknown tab is ignored: the plain list", async () => {
    await show({ tab: "toString" });
    expect(nav.redirect).not.toHaveBeenCalled();
    expect(sentQuery()).toEqual({ kind: "user", mine: false, page: 1, page_size: 24 });
  });

  describe("old ?verified=1 links", () => {
    it("redirect to NFT Collections, keeping name, chain and page", async () => {
      await expect(show({ verified: "1", mine: "1", q: "forge", chain: "cosmos", page: "2" })).rejects.toThrow("NEXT_REDIRECT");
      expect(nav.redirect).toHaveBeenCalledWith("/explore/creators?chain=cosmos&q=forge&page=2");
      expect(discovery.fn).not.toHaveBeenCalled();
    });

    it("drop a chain the picker doesn't know, as the page does", async () => {
      await expect(show({ verified: "1", chain: "not-a-chain" })).rejects.toThrow("NEXT_REDIRECT");
      expect(nav.redirect).toHaveBeenCalledWith("/explore/creators");
    });

    it("with a type, follow the type", async () => {
      await expect(show({ tab: "halls", verified: "1" })).rejects.toThrow("NEXT_REDIRECT");
      expect(nav.redirect).toHaveBeenLastCalledWith("/explore");
      await expect(show({ tab: "delegators", verified: "1" })).rejects.toThrow("NEXT_REDIRECT");
      expect(nav.redirect).toHaveBeenLastCalledWith("/explore/validator-communities");
    });
  });
});

describe("empty states say plainly what's missing", () => {
  it("no communities, on every chain and on one", async () => {
    await show({});
    expect(screen.getByRole("heading", { name: "No communities yet." })).toBeInTheDocument();
    cleanup();
    await show({ chain: "cosmos" });
    expect(screen.getByRole("heading", { name: "No Cosmos Hub communities yet." })).toBeInTheDocument();
  });

  // True because My communities lists every group the member is in, of
  // every kind (the read pinned above): none listed means none joined.
  it("My communities, with and without a chain", async () => {
    session.value = { bccToken: "t" };
    await show({ mine: "1" });
    expect(sentQuery()).toEqual({ mine: true, page: 1, page_size: 24 });
    // cadence-pressure-guard:allow — asserts the page's existing neutral empty-state heading
    expect(screen.getByRole("heading", { name: "You haven't joined anything yet." })).toBeInTheDocument();
    expect(screen.getByText("Hop into a room from All — once you join, it'll show up here for one-click access.")).toBeInTheDocument();
    cleanup();
    discovery.fn.mockClear();
    await show({ mine: "1", chain: "cosmos" });
    expect(sentQuery()).toEqual({ mine: true, chain: "cosmos", page: 1, page_size: 24 });
    expect(screen.getByRole("heading", { name: "You're not in any Cosmos Hub communities yet." })).toBeInTheDocument();
    expect(
      screen.getByText("Drop the chain filter to see every room you've joined, or browse Cosmos Hub from All to find one to join."),
    ).toBeInTheDocument();
  });

  it("signed out, My communities says it lists every room you're in", async () => {
    await show({ mine: "1" });
    expect(
      screen.getByText("My communities lists every room you're a member of — sign in to surface them, or browse All to see what's on the floor."),
    ).toBeInTheDocument();
  });

  it("no BROWSE VALIDATORS here: delegator groups are on Explore now", async () => {
    await show({});
    expect(screen.queryByRole("link", { name: "BROWSE VALIDATORS →" })).toBeNull();
  });
});

describe("creating a community is the header's action", () => {
  it.each([
    [false, "Sign in to create", "/login"],
    [true, "Create community", "/communities/new"],
  ] as const)("signed in %s", async (signedIn, label, href) => {
    session.value = signedIn ? { bccToken: "t" } : null;
    const { container } = await show({});
    const create = screen.getByRole("link", { name: label });
    expect(create).toHaveAttribute("href", href);
    expect(container.querySelector("header")?.contains(create)).toBe(true);
    const panel = screen.getByRole("region", { name: "Community filters" });
    expect(panel.contains(create)).toBe(false);
    expect(within(panel).queryByRole("combobox", { name: "TRUST" })).toBeNull();
  });
});

describe("one title and canonical", () => {
  // F-673 (private tracker): a later page, a chain filter or a search is
  // not its own page to a crawler; the canonical is the list's own URL.
  it("is the list's own", () => {
    expect(metadata.title).toEqual({ default: "Communities", template: SITE_TITLE_TEMPLATE });
    expect(metadata.alternates?.canonical).toBe("/communities");
    expect(metadata.openGraph?.url).toBe("/communities");
    expect(metadata.description).toBe("Communities started by members around shared interests. Find yours.");
  });
});
