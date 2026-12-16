/**
 * Communities keeps membership scope separate from the group-type filter.
 *
 * - Gated NFTs is the discovery list with `kind=nft` (holder groups) and
 *   Delegators with `kind=validator` (delegator groups). Not `verified=1`:
 *   that set is holder AND delegator groups.
 * - Name, group type, chain and membership combine at the server.
 * - Existing type URLs and legacy verified links keep working.
 * - All communities / My communities are the two scope tabs. Search and
 *   chain share the filter panel's first row; every type is a chip link
 *   below them. Create community is the header's action.
 *
 * The page is a server component: it's awaited with its searchParams and
 * the tree rendered, with the session, the API and the heavy children
 * mocked.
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
vi.mock("@/components/layout/RouteRail", () => ({ RouteRail: () => null }));
// A name search is read in the browser (community-search-results.test.tsx
// covers it); here, only what the page hands it.
vi.mock("@/components/communities/CommunitySearchResults", () => ({
  CommunitySearchResults: (p: {
    q: string; scope: string; chain: string | null; mineOnly: boolean; page: number;
    kind: string | null; hallsListing: boolean; lede: ReactNode; empty: ReactNode;
  }) => (
    <section
      data-testid="search-results"
      data-props={JSON.stringify({ q: p.q, scope: p.scope, chain: p.chain, mineOnly: p.mineOnly, page: p.page, kind: p.kind, hallsListing: p.hallsListing })}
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

const { default: CommunitiesPage, generateMetadata } = await import("./page");
const kinds = await import("@/components/communities/community-kind-tabs");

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
const typeGroup = () => screen.getByRole("group", { name: "TYPE" });
const typeChip = (name: string) => within(typeGroup()).getByRole("link", { name });
const selectedType = () => within(typeGroup()).getByRole("link", { current: "page" });
const hrefParams = (link: HTMLElement) => new URL(link.getAttribute("href") ?? "", "https://example.test").searchParams;

it.each([{}, { tab: "gated" }, { tab: "delegators" }])("keeps a named results section through populated, empty and failed discovery: %j", async (params) => {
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

// The Halls list is named for itself, as its tab title is (Phillip, 2026-12-16).
it.each([
  [{ tab: "halls" }, "Halls"],
  [{ tab: "halls", chain: "akash" }, "Halls"],
  [{}, "Communities"],
  [{ mine: "1" }, "Communities"],
  [{ tab: "gated" }, "Communities"],
])("%j is headed %s", async (params, heading) => {
  discovery.fn.mockResolvedValue(listPage(1, 0));
  await show(params as Record<string, string>);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(new RegExp(`^${heading}$`));
});

describe("the group-type URL helper (community-kind-tabs.ts)", () => {
  it("keeps existing type URLs, with optional chain, query, membership and page", () => {
    expect(kinds.GATED_TAB_HREF).toBe("/communities?tab=gated");
    expect(kinds.DELEGATORS_TAB_HREF).toBe("/communities?tab=delegators");
    expect(kinds.kindTabHref("gated", { chain: "cosmos", page: 2 })).toBe("/communities?tab=gated&chain=cosmos&page=2");
    expect(kinds.kindTabHref("delegators", { chain: null, page: 1 })).toBe("/communities?tab=delegators");
    expect(kinds.kindTabHref("gated", { chain: "cosmos", q: "forge & friends", mine: true, page: 2 })).toBe("/communities?tab=gated&chain=cosmos&q=forge%20%26%20friends&mine=1&page=2");
  });

  it("maps each user-facing group type to the existing wire kind", () => {
    expect(kinds.COMMUNITY_KIND_TABS).toEqual({
      halls: { kind: "hall", label: "Halls" },
      member: { kind: "user", label: "Member-created groups" },
      gated: { kind: "nft", label: "NFT holder groups" },
      delegators: { kind: "validator", label: "Delegator groups" },
    });
  });

  it("knows only its own tabs", () => {
    expect(kinds.isCommunityKindTab("gated")).toBe(true);
    expect(kinds.isCommunityKindTab("delegators")).toBe(true);
    expect(kinds.isCommunityKindTab("halls")).toBe(true);
    expect(kinds.isCommunityKindTab("member")).toBe(true);
    for (const other of ["all", "toString", "", undefined]) {
      expect(kinds.isCommunityKindTab(other)).toBe(false);
    }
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

  it.each([
    ["gated", "NFT holder groups"],
    ["delegators", "Delegator groups"],
  ])("?tab=%s selects %s as the type; the count moves to the results line", async (tab, label) => {
    discovery.fn.mockResolvedValue(listPage(1, 33, 2, 24));
    await show({ tab });
    // The scope tab's count is its whole list's, so a narrowed list's
    // total isn't put on it: "All communities 33" would be false.
    const current = within(tabsNav()).getByRole("link", { current: "page" });
    expect(current.textContent).toBe("All communities");
    expect(selectedType().textContent).toBe(label.toUpperCase());
    expect(screen.getByText("33 COMMUNITIES")).toBeInTheDocument();
  });

  it("unfiltered, the scope tab carries the count", async () => {
    discovery.fn.mockResolvedValue(listPage(1, 58, 3, 24));
    await show({});
    expect(within(tabsNav()).getByRole("link", { current: "page" }).textContent).toBe("All communities58");
    expect(screen.getByText("58 COMMUNITIES")).toBeInTheDocument();
  });

  it("scope switching keeps type, chain and search, and resets the page", async () => {
    await show({ tab: "gated", chain: "cosmos", q: "forge & friends", page: "3" });
    const mine = hrefParams(within(tabsNav()).getByRole("link", { name: "My communities" }));
    expect(Object.fromEntries(mine)).toEqual({ tab: "gated", chain: "cosmos", q: "forge & friends", mine: "1" });
    cleanup();
    await show({ mine: "1", tab: "gated", chain: "cosmos", q: "forge", page: "2" });
    const all = hrefParams(within(tabsNav()).getByRole("link", { name: "All communities" }));
    expect(Object.fromEntries(all)).toEqual({ tab: "gated", chain: "cosmos", q: "forge" });
  });
});

describe("the group-type filter", () => {
  it("asks for holder groups or delegator groups using kind, never verified=1", async () => {
    await show({ tab: "gated" });
    expect(sentQuery()).toEqual({ kind: "nft", mine: false, page: 1, page_size: 24 });
    discovery.fn.mockClear();
    cleanup();
    await show({ tab: "delegators", chain: "cosmos", page: "2" });
    expect(sentQuery()).toEqual({ kind: "validator", mine: false, chain: "cosmos", page: 2, page_size: 24 });
  });

  it("shows a type explanation and keeps both membership scopes available", async () => {
    session.value = { bccToken: "t" };
    await show({ tab: "gated" });
    expect(screen.getByText(/^Holder groups for NFT collections\./)).toBeTruthy();
    expect(within(tabsNav()).getByRole("link", { name: /^All communities/ })).toBeInTheDocument();
    expect(within(tabsNav()).getByRole("link", { name: "My communities" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "VERIFIED" })).toBeNull();
  });

  it("combines type, mine, chain and search for the browser-side search, and clears only filters", async () => {
    session.value = { bccToken: "t" };
    const { container } = await show({ tab: "gated", mine: "1", chain: "cosmos", q: "forge & friends", page: "2" });
    // The server never runs the search; it hands every filter to the browser.
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(searchProps()).toEqual({ q: "forge & friends", scope: "gated", chain: "cosmos", mineOnly: true, page: 2, kind: "nft", hallsListing: false });
    expect(within(screen.getByTestId("search-empty")).getByText("No communities match your search.")).toBeInTheDocument();
    const form = container.querySelector('form[action="/communities"]');
    expect(form?.querySelector('input[type="hidden"][name="mine"]')?.getAttribute("value")).toBe("1");
    // Search and chain keep the type through the form.
    expect(form?.querySelector('input[type="hidden"][name="tab"]')?.getAttribute("value")).toBe("gated");
    expect(selectedType().textContent).toBe("NFT HOLDER GROUPS");
    expect(screen.getByRole("combobox", { name: "CHAIN" })).toHaveValue("cosmos");
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toHaveValue("forge & friends");
    expect(form?.querySelector('input[name="page"]')).toBeNull();
    // Each type chip keeps search, chain and scope, and starts at page 1.
    expect(Object.fromEntries(hrefParams(typeChip("HALLS")))).toEqual({ tab: "halls", chain: "cosmos", q: "forge & friends", mine: "1" });
    expect(Object.fromEntries(hrefParams(typeChip("ALL")))).toEqual({ chain: "cosmos", q: "forge & friends", mine: "1" });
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
    await show({ tab: "gated", mine: "1", chain: "cosmos", page: "2" });
    expect(sentQuery()).toEqual({ kind: "nft", mine: true, chain: "cosmos", page: 2, page_size: 24 });
    expect(screen.getByText("60 COMMUNITIES")).toBeInTheDocument();
    // PagerNavLinks: PagerNav's pager, as links.
    const pager = screen.getByRole("navigation", { name: "Pagination" });
    expect(Object.fromEntries(hrefParams(within(pager).getByRole("link", { name: "← PREV" })))).toEqual({ tab: "gated", chain: "cosmos", mine: "1" });
    expect(Object.fromEntries(hrefParams(within(pager).getByRole("link", { name: "NEXT →" })))).toEqual({ tab: "gated", chain: "cosmos", mine: "1", page: "3" });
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
    // 99 letters, then an emoji (two UTF-16 units). A cut in UTF-16 units
    // would keep half of it, and encodeURIComponent throws on that while
    // the page builds its links. The API counts characters, so 100 of
    // them is within its limit.
    const kept = `${"w".repeat(99)}😀`;
    await show({ q: `${kept}😀xyz` });
    expect(Array.from(kept)).toHaveLength(100);
    expect(searchProps()).toMatchObject({ q: kept });
    expect(screen.getByRole("searchbox", { name: "SEARCH" })).toHaveValue(kept);
    const all = hrefParams(within(tabsNav()).getByRole("link", { name: "All communities" }));
    expect(all.get("q")).toBe(kept);
  });

  it("supports member-created groups and hands a trimmed name search to the browser", async () => {
    await show({ tab: "member", q: "  workshop  " });
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(searchProps()).toMatchObject({ q: "workshop", kind: "user", mineOnly: false, hallsListing: false });
    const search = screen.getByRole("searchbox", { name: "SEARCH" });
    expect(search).toHaveAttribute("maxLength", "100");
    expect(search).toHaveValue("workshop");
    expect(search.closest("form")).toContainElement(screen.getByRole("button", { name: "Search" }));
  });

  it("never searches on the server, signed out or in, on either list", async () => {
    // Every server request comes from the frontend's host, so a signed-out
    // search there would share one rate limit with every other visitor.
    for (const [signedIn, params] of [
      [false, { q: "forge" }],
      [true, { q: "forge", mine: "1" }],
      [false, { tab: "halls", q: "osmo" }],
      [true, { tab: "halls", mine: "1", q: "osmo" }],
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

  it("Halls keeps the primary-Hall hint on the page, not in its share description", async () => {
    await show({ tab: "halls" });
    expect(screen.getByText(/^Official communities for a chain or a shared subject\. Open a Hall to join it, and set one as your primary from that Hall.s page; you can hold membership in many\.$/)).toBeInTheDocument();
    const meta = await generateMetadata({ searchParams: Promise.resolve({ tab: "halls" }) });
    expect(meta.description).toBe(
      "Halls are open communities, one for each chain from Cosmos Hub to Bitcoin. Ask a question or post your own update.",
    );
  });

  it("uses the existing Hall listing for All, and the membership-aware listing for My Halls", async () => {
    await show({ tab: "halls", chain: "cosmos", page: "2" });
    expect(halls.fn).toHaveBeenCalledWith({ chain: "cosmos", page: 2, token: null });
    expect(discovery.fn).not.toHaveBeenCalled();
    expect(selectedType().textContent).toBe("HALLS");
    expect(screen.getByTestId("hall-results")).toBeInTheDocument();
    cleanup();
    session.value = { bccToken: "t" };
    await show({ tab: "halls", mine: "1" });
    expect(sentQuery()).toEqual({ kind: "hall", mine: true, page: 1, page_size: 24 });
  });

  it("hands a Hall search to the browser: GET /halls for All, the membership listing for Mine", async () => {
    await show({ tab: "halls", q: "chain", chain: "cosmos", page: "2" });
    expect(searchProps()).toEqual({ q: "chain", scope: "halls", chain: "cosmos", mineOnly: false, page: 2, kind: "hall", hallsListing: true });
    // The type's description travels with it, above the results.
    expect(within(screen.getByTestId("search-results")).getByText(/^Official communities for a chain/)).toBeInTheDocument();
    cleanup();
    session.value = { bccToken: "t" };
    await show({ tab: "halls", mine: "1", q: "chain" });
    expect(searchProps()).toMatchObject({ kind: "hall", mineOnly: true, hallsListing: false });
  });

  it("keeps the focused type chip mounted when moving between All and Halls", async () => {
    // Halls swaps the results for its own listing; the filters must not
    // remount, or a keyboard user's focus falls to <body>.
    const view = await show({});
    const halls = typeChip("HALLS");
    halls.focus();
    view.rerender(await CommunitiesPage({ searchParams: Promise.resolve({ tab: "halls" }) }));
    expect(typeChip("HALLS")).toBe(halls);
    expect(halls).toHaveAttribute("aria-current", "page");
    expect(document.activeElement).toBe(halls);
    const all = typeChip("ALL");
    all.focus();
    view.rerender(await CommunitiesPage({ searchParams: Promise.resolve({}) }));
    expect(typeChip("ALL")).toBe(all);
    expect(all).toHaveAttribute("aria-current", "page");
    expect(document.activeElement).toBe(all);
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

  it("offers every type as a chip link, in view at once", async () => {
    await show({});
    expect(within(typeGroup()).getAllByRole("link").map((a) => a.textContent)).toEqual([
      "ALL", "HALLS", "MEMBER-CREATED GROUPS", "NFT HOLDER GROUPS", "DELEGATOR GROUPS",
    ]);
    expect(selectedType().textContent).toBe("ALL");
    expect(screen.queryByRole("combobox", { name: "TYPE" })).toBeNull();
    // The chips are 36px with a 44px tap area.
    for (const chip of within(typeGroup()).getAllByRole("link")) {
      expect(chip.className).toContain("min-h-[36px]");
      expect(chip.className).toContain("before:h-11");
    }
  });

  it("CLEAR FILTERS shows only while a filter is set", async () => {
    await show({});
    expect(screen.queryByRole("link", { name: "CLEAR FILTERS" })).toBeNull();
    for (const params of [{ q: "forge" }, { tab: "member" }, { chain: "cosmos" }]) {
      cleanup();
      await show(params);
      expect(screen.getByRole("link", { name: "CLEAR FILTERS" }).getAttribute("href"), JSON.stringify(params)).toBe("/communities");
    }
  });

  it("explains the type below the filters, so picking one never moves the chips", async () => {
    await show({ tab: "gated" });
    const panel = screen.getByRole("region", { name: "Community filters" });
    const lede = screen.getByText(/^Holder groups for NFT collections\./);
    expect(panel.contains(lede)).toBe(false);
    expect(panel.compareDocumentPosition(lede) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows an unknown Hall chain as the selected filter instead of silently showing All chains", async () => {
    await show({ tab: "halls", chain: "unknown-chain" });
    expect(halls.fn).toHaveBeenCalledWith({ chain: "unknown-chain", page: 1, token: null });
    expect(screen.getByRole("combobox", { name: "CHAIN" })).toHaveValue("unknown-chain");
    expect(screen.getByRole("option", { name: /Unknown chain/ })).toHaveAttribute("value", "unknown-chain");
  });
});

describe("membership scope", () => {
  it("signed in: two scope tabs and no Verified chip", async () => {
    session.value = { bccToken: "t" };
    await show({});
    expect(within(tabsNav()).getAllByRole("link").map((a) => a.textContent?.replace(/\d/g, ""))).toEqual(["All communities", "My communities"]);
    expect(screen.queryByRole("link", { name: "VERIFIED" })).toBeNull();
    expect(sentQuery()).toEqual({ mine: false, page: 1, page_size: 24 });
  });

  it("signed out: My communities remains discoverable and explains sign-in", async () => {
    await show({});
    expect(within(tabsNav()).getByRole("link", { name: "My communities" })).toBeInTheDocument();
    expect(sentQuery()).toEqual({ mine: false, page: 1, page_size: 24 });
    cleanup();
    await show({ mine: "1" });
    expect(screen.getByRole("heading", { name: "Sign in to see your communities." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SIGN IN →" })).toHaveAttribute("href", "/login");
  });

  it("My communities still works signed in, and keeps `mine` through the chain form", async () => {
    session.value = { bccToken: "t" };
    const { container } = await show({ mine: "1" });
    expect(within(tabsNav()).getByRole("link", { name: /^My communities/ }).getAttribute("aria-current")).toBe("page");
    expect(sentQuery()).toEqual({ mine: true, page: 1, page_size: 24 });
    expect(container.querySelector('form input[name="mine"]')?.getAttribute("value")).toBe("1");
    expect(selectedType().textContent).toBe("ALL");
    expect(typeChip("ALL").getAttribute("href")).toBe("/communities?mine=1");
  });
});

describe("old ?verified=1 links", () => {
  it("redirect to NFT holder groups, keeping membership, name, chain and page", async () => {
    await expect(show({ verified: "1", mine: "1", q: "forge", chain: "cosmos", page: "2" })).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith("/communities?tab=gated&chain=cosmos&q=forge&mine=1&page=2");
    expect(discovery.fn).not.toHaveBeenCalled();
  });

  it("drop a chain the picker doesn't know, as the page does", async () => {
    await expect(show({ verified: "1", chain: "not-a-chain" })).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith("/communities?tab=gated");
  });

  it("aren't redirected on Halls or a kind tab", async () => {
    await show({ tab: "halls", verified: "1" });
    await show({ tab: "delegators", verified: "1" });
    expect(nav.redirect).not.toHaveBeenCalled();
    expect(sentQuery()).toEqual({ kind: "validator", mine: false, page: 1, page_size: 24 });
  });
});

describe("empty states say plainly what's missing", () => {
  it("an empty My holder-group filter describes the member's selection, without claiming no holder groups exist", async () => {
    session.value = { bccToken: "t" };
    await show({ mine: "1", tab: "gated" });
    expect(screen.getByRole("heading", { name: "None of your communities match these filters." })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No NFT-gated groups." })).toBeNull();
    expect(sentQuery()).toEqual({ kind: "nft", mine: true, page: 1, page_size: 24 });
  });

  it("Gated NFTs, with and without a chain", async () => {
    await show({ tab: "gated" });
    expect(screen.getByRole("heading", { name: "No NFT-gated groups." })).toBeTruthy();
    expect(screen.getByText(/opens here once the collection is approved\.$/)).toBeTruthy();
    cleanup();
    await show({ tab: "gated", chain: "cosmos" });
    expect(screen.getByRole("heading", { name: "No NFT-gated groups on Cosmos Hub." })).toBeTruthy();
  });

  it("Delegators: what a delegator group is and how one starts, signed out too (no sign-in gate)", async () => {
    await show({ tab: "delegators" });
    const heading = screen.getByRole("heading", { name: "No validator has opened a delegator group." });
    const panel = heading.closest(".bcc-panel") as HTMLElement;
    expect(within(panel).getByText(/^A validator's operator can create one from the validator's page and set the minimum delegation\./)).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "BROWSE VALIDATORS →" }).getAttribute("href")).toBe("/explore");
    // The header's creation action is separate from this empty state.
    expect(within(panel).queryByText(/sign in/i)).toBeNull();
  });

  it("Delegators on a chain", async () => {
    await show({ tab: "delegators", chain: "cosmos" });
    expect(screen.getByRole("heading", { name: "No delegator groups on Cosmos Hub." })).toBeTruthy();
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

describe("each group type keeps its own title and canonical", () => {
  it.each([
    ["gated", "NFT holder groups", "/communities?tab=gated"],
    ["delegators", "Delegator groups", "/communities?tab=delegators"],
    ["member", "Member-created groups", "/communities?tab=member"],
    ["halls", "Halls", "/communities?tab=halls"],
  ])("?tab=%s", async (tab, title, canonical) => {
    const meta = await generateMetadata({ searchParams: Promise.resolve({ tab }) });
    expect(meta.title).toEqual({ default: title, template: SITE_TITLE_TEMPLATE });
    expect(meta.alternates?.canonical).toBe(canonical);
  });

  it("an old ?verified=1 link keeps the All tab's (the page redirects it)", async () => {
    const meta = await generateMetadata({ searchParams: Promise.resolve({ verified: "1" }) });
    expect(meta.alternates?.canonical).toBe("/communities");
  });

  // F-673 (private tracker): a later page, a chain filter or a search is
  // not its own page to a crawler; the canonical is the list's own URL.
  it.each([
    [{ page: "2" }, "/communities", "Communities"],
    [{ page: "3", chain: "akash", q: "hall" }, "/communities", "Communities"],
    [{ tab: "halls", page: "2" }, "/communities?tab=halls", "Halls"],
    [{ tab: "member", page: "4", chain: "cosmos" }, "/communities?tab=member", "Member-created groups"],
  ])("%j canonicalises to %s", async (params, canonical, title) => {
    const meta = await generateMetadata({ searchParams: Promise.resolve(params) });
    expect(meta.alternates?.canonical).toBe(canonical);
    expect(meta.openGraph?.url).toBe(canonical);
    expect(meta.title).toEqual({ default: title, template: SITE_TITLE_TEMPLATE });
  });
});
