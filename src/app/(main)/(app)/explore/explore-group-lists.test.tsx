/**
 * Explore holds every group BCC creates (the owner, 2026-12-18): Chain
 * Halls is its first tab and what /explore opens on; Validators moved to
 * /explore/validators; Validators Communities lists the delegator groups;
 * NFT Collections (/explore/creators) lists the collections, one page each
 * (the owner, 2026-12-23: two lists became one).
 *
 * Each group tab has the Communities look (a name search, the chain, the
 * list's description and count, the community cards, the pager) under
 * Explore's header and tabs. The pages are server components: each is
 * awaited with its searchParams and the tree rendered, with the session,
 * the API and the heavy children mocked. Communities' side is
 * communities-kind-tabs.test.tsx.
 */

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";

const session = vi.hoisted(() => ({ value: null as null | { bccToken: string } }));
const nav = vi.hoisted(() => ({ redirect: vi.fn(), notFound: vi.fn(), pathname: "/explore" }));
const discovery = vi.hoisted(() => ({ fn: vi.fn() }));
const halls = vi.hoisted(() => ({ fn: vi.fn(), chains: vi.fn() }));

vi.mock("next-auth", () => ({ getServerSession: async () => session.value }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    nav.redirect(to);
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  notFound: () => {
    nav.notFound();
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => nav.pathname,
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
  getGroupsDiscoveryAnon: vi.fn(),
}));
vi.mock("@/components/communities/CommunityCardGrid", () => ({
  CommunityCardGrid: ({ cards }: { cards: unknown[] }) => <p>{cards.length} cards</p>,
}));
vi.mock("@/components/communities/HallsTabPanel", () => ({
  HallsTabPanel: ({ chain }: { chain: string | null }) => <section data-testid="hall-results" data-chain={chain ?? ""}>Hall results</section>,
  loadHalls: (...args: unknown[]) => halls.fn(...args),
  loadHallChains: () => halls.chains(),
}));
vi.mock("@/components/layout/RouteRail", () => ({
  RouteRail: ({ kicker, label }: { kicker: string; label: string }) => <p data-testid="rail">{`${kicker} | ${label}`}</p>,
}));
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
vi.mock("@/components/ui/FocusOnClickLink", () => ({
  FocusOnClickLink: ({ href, className, children }: { href: string; className?: string; children: ReactNode }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

const halls$ = await import("./page");
const delegators$ = await import("./validator-communities/page");
const holders$ = await import("./creators/page");
const movedHolders$ = await import("./creators/groups/page");
const { EXPLORE_TABS } = await import("./explore-tabs");

type Params = Record<string, string | string[]>;
const PAGES = {
  "/explore": halls$.default,
  "/explore/validator-communities": delegators$.default,
  "/explore/creators": holders$.default,
} as const;

function listPage(page: number, total: number, totalPages = 1, count = 0) {
  return {
    items: Array.from({ length: count }, (_, i) => ({ card: { id: i } })),
    pagination: { page, page_size: 24, total, total_pages: totalPages },
  };
}

beforeEach(() => {
  session.value = null;
  nav.redirect.mockReset();
  nav.notFound.mockReset();
  discovery.fn.mockReset();
  discovery.fn.mockResolvedValue(listPage(1, 0));
  halls.chains.mockReset();
  halls.chains.mockResolvedValue([]);
  halls.fn.mockReset();
  halls.fn.mockResolvedValue({ result: { items: [], pagination: { page: 1, page_size: 24, total: 12, total_pages: 1 } }, fetchError: null });
});
afterEach(cleanup);

async function show(path: keyof typeof PAGES, params: Params = {}) {
  nav.pathname = path;
  return render(await PAGES[path]({ searchParams: Promise.resolve(params) }));
}

const tabsNav = () => screen.getByRole("navigation", { name: "Explore sections" });
const sentQuery = () => discovery.fn.mock.calls[0]?.[0] as Record<string, unknown>;
const searchProps = () => JSON.parse(screen.getByTestId("search-results").getAttribute("data-props") ?? "{}") as Record<string, unknown>;

describe("Explore's tabs", () => {
  it("are in the owner's order: Chain Halls first, on the bare /explore", () => {
    expect(EXPLORE_TABS.map((t) => [t.label, t.href])).toEqual([
      ["Chain Halls", "/explore"],
      ["Validators", "/explore/validators"],
      ["Validators Communities", "/explore/validator-communities"],
      ["Projects", "/explore/projects"],
      ["NFT Collections", "/explore/creators"],
    ]);
  });

  it.each<[keyof typeof PAGES, string]>([
    ["/explore", "Chain Halls"],
    ["/explore/validator-communities", "Validators Communities"],
    ["/explore/creators", "NFT Collections"],
  ])("%s marks %s, under Explore's header", async (path, tab) => {
    await show(path);
    expect(within(tabsNav()).getByRole("link", { current: "page" })).toHaveTextContent(tab);
    expect(within(tabsNav()).getAllByRole("link", { current: "page" })).toHaveLength(1);
    // On a phone, the menu button names the current tab (SectionTabs' phoneMenu).
    expect(within(tabsNav()).getByRole("button", { name: tab })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Explore$/);
    expect(screen.getByTestId("rail").textContent).toMatch(/^FLOOR  \/\/  EXPLORE \| FILE INDEX  \/\/  ALL /);
  });
});

describe("Chain Halls (/explore)", () => {
  it("reads GET /halls, keeping a chain the dropdown doesn't offer, and names it", async () => {
    halls.fn.mockResolvedValue({ result: { items: [{ id: 1 }], pagination: { page: 2, page_size: 24, total: 25, total_pages: 2 } }, fetchError: null });
    await show("/explore", { hall_chain: "akash", hall_page: "2" });
    expect(halls.fn).toHaveBeenCalledWith({ chain: "akash", page: 2, token: null });
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(screen.getByTestId("hall-results").getAttribute("data-chain")).toBe("akash");
    // Akash has a Hall but isn't one of the dropdown's chains: named, not "Unknown chain".
    expect(screen.getByRole("combobox", { name: "CHAIN" })).toHaveValue("akash");
    expect(screen.getByRole("option", { name: "Akash" })).toHaveAttribute("value", "akash");
    cleanup();
    await show("/explore", { hall_chain: "unknown-chain" });
    expect(screen.getByRole("option", { name: "Unknown chain" })).toHaveAttribute("value", "unknown-chain");
  });

  const chainChoices = () =>
    within(screen.getByRole("combobox", { name: "CHAIN" }))
      .getAllByRole("option")
      .map((option) => [option.getAttribute("value"), option.textContent]);

  it("offers every chain that has a Hall, by name", async () => {
    halls.chains.mockResolvedValue(["thorchain", "bsc", "cryptoorgchain", "akash", "newchain"]);
    await show("/explore", { hall_chain: "akash" });
    expect(chainChoices()).toEqual([
      ["", "All chains"],
      ["akash", "Akash"],
      ["bsc", "BNB Smart Chain"],
      ["cryptoorgchain", "Cronos POS"],
      ["newchain", "NEWCHAIN"],
      ["thorchain", "THORChain"],
    ]);
    expect(screen.getByRole("combobox", { name: "CHAIN" })).toHaveValue("akash");
  });

  it("falls back to the short list when the Halls' chains can't be read; the other lists never ask", async () => {
    await show("/explore");
    expect(chainChoices()).toContainEqual(["cosmos", "Cosmos Hub"]);
    cleanup();
    halls.chains.mockClear();
    await show("/explore/creators");
    expect(halls.chains).not.toHaveBeenCalled();
    expect(chainChoices()).toContainEqual(["cosmos", "Cosmos Hub"]);
  });

  it("says what a Hall is, with the primary-Hall hint, and counts them", async () => {
    await show("/explore");
    expect(
      screen.getByText(/^Communities run by Blue Collar Crypto, each for a chain or a shared subject\. Open a Hall to join it, and set one as your primary from that Hall.s page; you can hold membership in many\.$/),
    ).toBeInTheDocument();
    expect(screen.getByText("12 COMMUNITIES")).toBeInTheDocument();
  });

  it("filters with the Communities panel, to its own address, under its own keys", async () => {
    const { container } = await show("/explore", { hall_chain: "cosmos" });
    const panel = screen.getByRole("region", { name: "Community filters" });
    expect(container.querySelector('form[action="/explore"]')).not.toBeNull();
    expect(container.querySelector('form input[type="hidden"]')).toBeNull();
    // Not `q` / `chain`: on /explore those are an old validator link's.
    expect(within(panel).getByRole("searchbox", { name: "SEARCH" })).toHaveAttribute("name", "hall_q");
    expect(within(panel).getByRole("combobox", { name: "CHAIN" })).toHaveAttribute("name", "hall_chain");
    expect(within(panel).getByRole("combobox", { name: "CHAIN" })).toHaveValue("cosmos");
    expect(within(panel).getByRole("link", { name: "CLEAR FILTERS" })).toHaveAttribute("href", "/explore");
    // No membership scope and no type chips here.
    expect(screen.queryByRole("navigation", { name: "Communities sections" })).toBeNull();
    expect(screen.queryByRole("group", { name: "TYPE" })).toBeNull();
  });

  it("hands a Hall search to the browser: GET /halls", async () => {
    session.value = { bccToken: "t" };
    await show("/explore", { hall_q: " osmo ", hall_chain: "osmosis", hall_page: "2" });
    expect(halls.fn).not.toHaveBeenCalled();
    expect(searchProps()).toEqual({ q: "osmo", path: "/explore", chain: "osmosis", mineOnly: false, page: 2, kind: "hall", hallsListing: true });
    expect(within(screen.getByTestId("search-results")).getByText(/^Communities run by Blue Collar Crypto/)).toBeInTheDocument();
  });

  it("is titled Chain Halls, with /explore as its one canonical", () => {
    expect(halls$.metadata.title).toEqual({ default: "Chain Halls", template: SITE_TITLE_TEMPLATE });
    expect(halls$.metadata.alternates?.canonical).toBe("/explore");
    expect(halls$.metadata.description).toBe(
      "Halls are open communities, one for each chain from Cosmos Hub to Bitcoin. Ask a question or post your own update.",
    );
  });

  describe("an old /explore link to the validator list", () => {
    // Every key the validator list read at /explore (validator-list-url.ts at d61f571b).
    it.each<[Params, string]>([
      [{ chain: "cosmos" }, "/explore/validators?chain=cosmos"],
      [{ page: "3" }, "/explore/validators?page=3"],
      [{ q: "lion" }, "/explore/validators?q=lion"],
      [{ sort: "newest" }, "/explore/validators?sort=newest"],
      [{ tier: "elite" }, "/explore/validators?tier=elite"],
      [{ status: "jailed" }, "/explore/validators?status=jailed"],
      [{ chain: "polkadot", status: "active" }, "/explore/validators?chain=polkadot&status=active"],
      [{ tier: "elite", chain: "cosmos", page: "2" }, "/explore/validators?tier=elite&chain=cosmos&page=2"],
      // The whole query goes, a repeated value and a stray key too.
      [{ chain: ["cosmos", "osmosis"], utm_source: "x" }, "/explore/validators?chain=cosmos&chain=osmosis&utm_source=x"],
    ])("%j goes to %s", async (params, to) => {
      await expect(show("/explore", params)).rejects.toThrow("NEXT_REDIRECT");
      expect(nav.redirect).toHaveBeenCalledWith(to);
      expect(halls.fn).not.toHaveBeenCalled();
    });

    it("an empty value is still an old validator key", async () => {
      await expect(show("/explore", { chain: "" })).rejects.toThrow("NEXT_REDIRECT");
      expect(nav.redirect).toHaveBeenCalledWith("/explore/validators?chain=");
    });

    it("the Halls list's own keys stay on Chain Halls", async () => {
      halls.fn.mockResolvedValue({ result: { items: [{ id: 1 }], pagination: { page: 2, page_size: 24, total: 25, total_pages: 2 } }, fetchError: null });
      await show("/explore", { hall_chain: "cosmos", hall_page: "2" });
      expect(nav.redirect).not.toHaveBeenCalled();
      expect(halls.fn).toHaveBeenCalledWith({ chain: "cosmos", page: 2, token: null });
      cleanup();
      await show("/explore", { utm_source: "x" });
      expect(nav.redirect).not.toHaveBeenCalled();
    });
  });

  describe("a page past the end", () => {
    const EMPTY = { result: { items: [], pagination: { page: 5, page_size: 24, total: 12, total_pages: 1 } }, fetchError: null };

    it("is a 404, not \"No Halls chartered yet\"", async () => {
      halls.fn.mockResolvedValue(EMPTY);
      await expect(show("/explore", { hall_page: "5" })).rejects.toThrow("NEXT_NOT_FOUND");
      expect(nav.notFound).toHaveBeenCalledTimes(1);
    });

    it("but page 1 empty, a failed read, or a search is not", async () => {
      halls.fn.mockResolvedValue(EMPTY);
      await show("/explore");
      halls.fn.mockResolvedValue({ result: null, fetchError: "Couldn't load Halls. Try again in a moment." });
      cleanup();
      await show("/explore", { hall_page: "5" });
      cleanup();
      await show("/explore", { hall_page: "5", hall_q: "osmo" });
      expect(nav.notFound).not.toHaveBeenCalled();
    });
  });
});

describe.each([
  {
    path: "/explore/validator-communities" as const,
    kind: "validator",
    title: "Validators Communities",
    lede: "Groups a validator opens for the people who delegate to it. You join once your delegation is verified on chain.",
    emptyTitle: "No validator has opened a delegator group.",
    chainTitle: "No delegator groups on Cosmos Hub.",
    count: (n: number) => (n === 1 ? "1 COMMUNITY" : `${n} COMMUNITIES`),
    results: "Community results",
    searchTitle: "No communities match your search.",
  },
  {
    path: "/explore/creators" as const,
    kind: "nft",
    title: "NFT Collections",
    lede: "One page for each NFT collection. If you own one of its NFTs, you can join its community.",
    emptyTitle: "No NFT collections yet.",
    chainTitle: "No NFT collections on Cosmos Hub.",
    count: (n: number) => (n === 1 ? "1 COLLECTION" : `${n} COLLECTIONS`),
    results: "NFT collection results",
    searchTitle: "No NFT collections match your search.",
  },
])("$title ($path)", ({ path, kind, title, lede, emptyTitle, chainTitle, count, results, searchTitle }) => {
  it(`reads GET /groups?kind=${kind}, with the chain and the page, and drops a chain the picker doesn't know`, async () => {
    discovery.fn.mockResolvedValue(listPage(2, 30, 2, 6));
    await show(path, { chain: "cosmos", page: "2" });
    expect(sentQuery()).toEqual({ kind, mine: false, chain: "cosmos", page: 2, page_size: 24 });
    discovery.fn.mockClear();
    cleanup();
    await show(path, { chain: "not-a-chain" });
    expect(sentQuery()).toEqual({ kind, mine: false, page: 1, page_size: 24 });
    expect(halls.fn).not.toHaveBeenCalled();
  });

  it("says what the list is, then the count, the cards and a pager that keeps the filters", async () => {
    discovery.fn.mockResolvedValue(listPage(2, 60, 3, 24));
    const { container } = await show(path, { chain: "cosmos", page: "2" });
    expect(screen.getByText(lede)).toBeInTheDocument();
    expect(screen.getByText(count(60))).toBeInTheDocument();
    expect(screen.getByText("24 cards")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: results })).toBeInTheDocument();
    expect(container.querySelector(`form[action="${path}"]`)).not.toBeNull();
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(within(pager).getByRole("link", { name: "← PREV" })).toHaveAttribute("href", `${path}?chain=cosmos`);
    expect(within(pager).getByRole("link", { name: "NEXT →" })).toHaveAttribute("href", `${path}?chain=cosmos&page=3`);
  });

  it("counts one as one", async () => {
    discovery.fn.mockResolvedValue(listPage(1, 1, 1, 1));
    await show(path);
    expect(screen.getByText(count(1))).toBeInTheDocument();
  });

  it("a page past the end is a 404; a failed read there is not", async () => {
    discovery.fn.mockResolvedValue(listPage(4, 30, 2, 0));
    await expect(show(path, { page: "4" })).rejects.toThrow("NEXT_NOT_FOUND");
    discovery.fn.mockRejectedValue(new Error("down"));
    cleanup();
    await show(path, { page: "4" });
    expect(nav.notFound).toHaveBeenCalledTimes(1);
  });

  it("empty: what the list is for, and on a chain, which chain", async () => {
    await show(path);
    expect(screen.getByRole("heading", { name: emptyTitle })).toBeInTheDocument();
    cleanup();
    await show(path, { chain: "cosmos" });
    expect(screen.getByRole("heading", { name: chainTitle })).toBeInTheDocument();
    expect(screen.getByText("Pick a different chain, or clear the filter.")).toBeInTheDocument();
  });

  it("hands a name search to the browser", async () => {
    await show(path, { q: "lion" });
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(searchProps()).toEqual({ q: "lion", path, chain: null, mineOnly: false, page: 1, kind, hallsListing: false });
    expect(within(screen.getByTestId("search-empty")).getByRole("heading", { name: searchTitle })).toBeInTheDocument();
  });

  it("has its own title and canonical", async () => {
    const metadata = await (path === "/explore/creators" ? holders$ : delegators$).generateMetadata();
    expect(metadata.title).toEqual({ default: title, template: SITE_TITLE_TEMPLATE });
    expect(metadata.alternates?.canonical).toBe(path);
  });
});

describe("Validators Communities' empty state", () => {
  it("points at the validators, where a delegator group starts; not on a chain", async () => {
    await show("/explore/validator-communities");
    const heading = screen.getByRole("heading", { name: "No validator has opened a delegator group." });
    const panel = heading.closest(".bcc-panel") as HTMLElement;
    expect(within(panel).getByText(/^A validator's operator can create one from the validator's page and set the minimum delegation\./)).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "BROWSE VALIDATORS →" })).toHaveAttribute("href", "/explore/validators");
    expect(within(panel).queryByText(/sign in/i)).toBeNull();
    cleanup();
    await show("/explore/validator-communities", { chain: "cosmos" });
    expect(screen.queryByRole("link", { name: "BROWSE VALIDATORS →" })).toBeNull();
  });
});

describe("the holder groups' old list, /explore/creators/groups", () => {
  it.each<[Params, string]>([
    [{}, "/explore/creators"],
    [{ chain: "cosmos", q: "lion", page: "3" }, "/explore/creators?chain=cosmos&q=lion&page=3"],
    // Read as the list reads them: a chain it doesn't know, a stray key and page 1 are dropped.
    [{ chain: "not-a-chain", utm_source: "x", page: "1" }, "/explore/creators"],
  ])("%j goes to %s, reading nothing", async (params, to) => {
    await expect(movedHolders$.default({ searchParams: Promise.resolve(params) })).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith(to);
    expect(discovery.fn).not.toHaveBeenCalled();
  });
});
