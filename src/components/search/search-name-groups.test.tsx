/**
 * Pages that share a name are one row in search, which opens to show them.
 * The row says nothing about any one of the pages, because they may have
 * different owners.
 *
 * Real hooks and requests; only the transport is mocked.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const wire = vi.hoisted(() => ({ calls: [] as string[], answer: (() => ({})) as (path: string) => unknown }));
const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), pathname: "/" }));

// Like Next's hook, this follows history.replaceState.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const listeners = new Set<() => void>();
  const replaceState = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args: Parameters<History["replaceState"]>) => {
    replaceState(...args);
    listeners.forEach((l) => l());
  };
  return {
    useRouter: () => ({ push: nav.push, replace: nav.replace, prefetch: vi.fn() }),
    usePathname: () => nav.pathname,
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (l) => { listeners.add(l); return () => listeners.delete(l); },
          () => window.location.search,
        ),
      ),
  };
});
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/lib/api/client", () => {
  const get = async (path: string) => {
    wire.calls.push(path);
    return wire.answer(path);
  };
  return { bccFetchAsClient: get, bccSearchFetchAsClient: get };
});
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));

import { GlobalSearch } from "@/components/search/GlobalSearch";
import { SearchResultsPage } from "@/components/search/SearchResultsPage";
import type { ProjectNameGroup, ProjectSearchResult, SearchNameGroup, SearchSuggestion } from "@/lib/api/types";

const NOTE = "The same name doesn't mean the same owner.";
const scrolled = vi.fn();
let client: QueryClient;

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
// The box waits before it asks, and a busy machine needs longer than a second.
configure({ asyncUtilTimeout: 4000 });

beforeEach(() => {
  Element.prototype.scrollIntoView = function (this: Element) { scrolled(this.id); };
  scrolled.mockReset();
  wire.calls.length = 0;
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.pathname = "/";
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(cleanup);

// ── The search box ──────────────────────────────────────────────────

const page = (id: number, over: Partial<SearchSuggestion> = {}): SearchSuggestion => ({
  id, name: "Acme Validator", handle: `acme-${id}`, card_kind: "validator", reputation_tier: "neutral",
  reputation_tier_label: "Neutral", trust_score: 1, is_verified: false, is_claim_verified: false,
  chain_name: null, href: `/v/acme-${id}`, ...over,
});
const ACME: SearchNameGroup = {
  card_kind: "name_group", name: "Acme Validator", page_count: 4, page_count_is_minimum: false,
  pages: [
    page(1, { chain_name: "Cosmos Hub", is_claim_verified: true, reputation_tier: "trusted", reputation_tier_label: "Trusted" }),
    page(2, { chain_name: "Osmosis" }),
    page(3, { card_kind: "project", href: "/p/acme-3" }),
    page(4, { card_kind: "creator", href: "/c/acme-4" }),
  ],
};
const BOLT: SearchNameGroup = { ...ACME, name: "Bolt", page_count: 2, pages: [page(5, { name: "Bolt" }), page(6, { name: "Bolt" })] };
const TOOLS = page(9, { name: "Acme Tools", handle: "acme-tools", card_kind: "project", href: "/p/acme-tools" });

const box = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search BCC" });
/** The rows; the scope select has options of its own. */
const options = () => within(screen.getByRole("listbox")).getAllByRole("option");
const names = () => options().map((o) => o.querySelector("span span")?.textContent ?? o.textContent);
const highlighted = () => {
  const id = box().getAttribute("aria-activedescendant");
  return id === null ? null : document.getElementById(id)?.textContent ?? "gone";
};
const key = (k: string, more: object = {}) => fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...more });
const option = (name: RegExp) => within(screen.getByRole("listbox")).getByRole("option", { name });
const said = () => screen.getByRole("status").textContent;

async function type(items: Array<SearchSuggestion | SearchNameGroup>, value = "acme") {
  wire.answer = () => ({ items });
  render(<QueryClientProvider client={client}><GlobalSearch /></QueryClientProvider>);
  box().focus();
  fireEvent.change(box(), { target: { value } });
  await waitFor(() => expect(options()).toHaveLength(items.length));
  await waitFor(() => expect(said()).toMatch(/suggestion/));
}

describe("a shared name in the search box", () => {
  it("asks for one row per name, and the closed row shows only the name and the count", async () => {
    await type([ACME, TOOLS]);
    expect(wire.calls).toEqual(["cards/search?q=acme&group=name"]);
    expect(names()).toEqual(["Acme Validator", "Acme Tools"]);
    const row = option(/Acme Validator/);
    expect(row.textContent).toBe("Acme Validator4 pages with this name");
    expect(within(row).queryByText("✓")).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it("a click opens it, each page with its own chain or kind, name, check mark and trust word", async () => {
    await type([ACME, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    expect(nav.push).not.toHaveBeenCalled();
    expect(names()).toEqual(["Acme Validator", "Cosmos Hub", "Osmosis", "Project", "NFT Collection", "Acme Tools"]);
    expect(option(/Cosmos Hub/).textContent).toContain("@acme-1");
    expect(option(/Cosmos Hub/).textContent).toContain("TRUSTED");
    expect(option(/Osmosis/).textContent).toContain("NEUTRAL");
    expect(within(option(/Cosmos Hub/)).getByText("✓")).toBeTruthy();
    expect(within(option(/Osmosis/)).queryByText("✓")).toBeNull();
    // Drawn, no choice, and heard with the name.
    expect(screen.queryByRole("option", { name: NOTE })).toBeNull();
    expect(option(/Acme Validator/)).toHaveAccessibleDescription(NOTE);
    expect(said()).toBe("Acme Validator is open, 4 pages");
    const ids = options().map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.join("")).not.toMatch(/\s/);

    fireEvent.click(option(/Acme Validator/));
    expect(names()).toEqual(["Acme Validator", "Acme Tools"]);
    expect(said()).toBe("Acme Validator is closed");
    // No further request for any of it.
    expect(wire.calls).toHaveLength(1);
  });

  it("only one name is open", async () => {
    await type([ACME, BOLT]);
    fireEvent.click(option(/Acme Validator/));
    fireEvent.click(option(/^Bolt/));
    expect(names()).toEqual(["Acme Validator", "Bolt", "Validator", "Validator"]);
  });

  it("the arrows skip the pages of a name that is closed", async () => {
    await type([ACME, BOLT, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    key("ArrowUp");
    expect(highlighted()).toContain("Acme Tools");
    key("ArrowUp");
    expect(highlighted()).toContain("Bolt");
    key("ArrowUp");
    expect(highlighted()).toContain("@acme-4");
  });

  it("the arrows go through every row, and Enter opens a name and goes to a page", async () => {
    await type([TOOLS, ACME]);
    key("ArrowDown");
    key("ArrowDown");
    expect(highlighted()).toContain("Acme Validator");
    key("Enter");
    // The highlight stays on the name.
    expect(highlighted()).toContain("4 pages with this name");
    key("Enter", { repeat: true });
    expect(names()).toHaveLength(6);
    key("ArrowDown");
    key("ArrowDown");
    expect(highlighted()).toContain("Osmosis");
    expect(scrolled).toHaveBeenLastCalledWith(option(/Osmosis/).id);
    key("Enter");
    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/v/acme-2");
    expect(window.localStorage.getItem(Object.keys(window.localStorage)[0] ?? "")).toContain("acme");
  });

  it("wraps from the last row to the first and back", async () => {
    await type([ACME, TOOLS]);
    key("ArrowUp");
    expect(highlighted()).toContain("Acme Tools");
    key("ArrowDown");
    expect(highlighted()).toContain("4 pages with this name");
  });

  it("Escape closes the name when the highlight is in it, then the list, then empties the box", async () => {
    await type([ACME, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    key("ArrowDown");
    key("ArrowDown");
    expect(highlighted()).toContain("Cosmos Hub");
    key("Escape");
    expect(names()).toEqual(["Acme Validator", "Acme Tools"]);
    expect(highlighted()).toContain("4 pages with this name");
    expect(said()).toBe("Acme Validator is closed");
    key("Escape");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(box().value).toBe("acme");
    key("Escape");
    expect(box().value).toBe("");
  });

  it("Escape on an open name itself closes that name", async () => {
    await type([ACME, TOOLS]);
    key("ArrowDown");
    key("Enter");
    key("Escape");
    expect(names()).toEqual(["Acme Validator", "Acme Tools"]);
    expect(said()).toBe("Acme Validator is closed");
  });

  it("Escape closes the list at once when the highlight is elsewhere", async () => {
    await type([ACME, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    key("ArrowUp");
    expect(highlighted()).toContain("Acme Tools");
    key("Escape");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("the highlight follows a pointer that moves, not rows that scroll past it", async () => {
    await type([ACME, TOOLS]);
    fireEvent.mouseEnter(option(/Acme Tools/));
    expect(highlighted()).toBeNull();
    fireEvent.mouseMove(option(/Acme Tools/));
    expect(highlighted()).toContain("Acme Tools");
    expect(scrolled).not.toHaveBeenCalled();
  });

  it("a press on a row leaves the focus in the box, and the list is no Tab stop", async () => {
    await type([ACME]);
    expect(fireEvent.mouseDown(option(/Acme Validator/))).toBe(false);
    expect(screen.getByRole("listbox").getAttribute("tabindex")).toBe("-1");
  });

  it("typing on closes the name", async () => {
    await type([ACME, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    fireEvent.change(box(), { target: { value: "acme v" } });
    expect(screen.queryByText(NOTE)).toBeNull();
    await waitFor(() => expect(said()).toBe("2 suggestions."));
  });

  it("VIEW ALL RESULTS closes the name, and the status line doesn't say that it is open", async () => {
    // Still that search afterwards, so nothing else clears the line.
    await type([ACME, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    expect(said()).toBe("Acme Validator is open, 4 pages");
    fireEvent.click(screen.getByRole("button", { name: /VIEW ALL RESULTS/ }));
    expect(screen.queryByRole("listbox")).toBeNull();
    act(() => box().focus());
    expect(names()).toEqual(["Acme Validator", "Acme Tools"]);
    expect(said()).toBe("2 suggestions.");
  });

  it("another kind with the same rows, read before, starts closed and says so", async () => {
    await type([ACME, TOOLS]);
    const scope = (value: string) => fireEvent.change(screen.getByRole("combobox", { name: "Search scope" }), { target: { value } });
    scope("project");
    await waitFor(() => expect(wire.calls).toHaveLength(2));
    await waitFor(() => expect(said()).toBe("2 suggestions."));
    fireEvent.click(option(/Acme Validator/));
    expect(said()).toMatch(/is open/);
    scope("all");
    expect(names()).toEqual(["Acme Validator", "Acme Tools"]);
    expect(said()).toBe("2 suggestions.");
  });

  it("the same search ranked again keeps the name open and drops the highlight", async () => {
    await type([ACME, TOOLS]);
    fireEvent.click(option(/Acme Validator/));
    key("ArrowDown");
    wire.answer = () => ({ items: [TOOLS, ACME] });
    await act(async () => { await client.refetchQueries(); });
    await waitFor(() => expect(names()[0]).toBe("Acme Tools"));
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(highlighted()).toBeNull();
  });

  it("with a filter it says what was counted", async () => {
    await type([{ ...ACME, page_count: 3 }]);
    fireEvent.change(screen.getByRole("combobox", { name: "Search scope" }), { target: { value: "validator" } });
    await waitFor(() => expect(wire.calls).toContain("cards/search?q=acme&kind=validator&group=name"));
    expect(await screen.findByText("3 validators with this name")).toBeTruthy();
  });

  it.each([
    ["every page came", { page_count: 4 }, "4 pages"],
    ["more were counted", { page_count: 18 }, "4 of 18 pages"],
    ["more were counted than the server could", { page_count: 40, page_count_is_minimum: true }, "4 of 40+ pages"],
  ])("says how many pages it shows when %s", async (_case, over, words) => {
    await type([{ ...ACME, ...over }]);
    fireEvent.click(option(/Acme Validator/));
    expect(said()).toBe(`Acme Validator is open, ${words}`);
  });

  it("a longer list ends with the way to the rest", async () => {
    await type([{ ...ACME, page_count: 18 }]);
    fireEvent.click(option(/Acme Validator/));
    key("ArrowUp");
    expect(highlighted()).toBe("See all 18");
    key("Enter");
    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/search?q=Acme+Validator&open=Acme+Validator");
    // The address may hold that name already, and then nothing else fills the box.
    expect(box().value).toBe("Acme Validator");
  });

  it("has a way to the rest when the server may not have counted them all", async () => {
    await type([{ ...ACME, page_count_is_minimum: true }]);
    fireEvent.click(option(/Acme Validator/));
    expect(option(/^See all 4\+$/)).toBeTruthy();
  });
});

// ── The results page ────────────────────────────────────────────────

const result = (id: number, over: Partial<ProjectSearchResult> = {}): ProjectSearchResult => ({
  page_id: id, page_name: "Acme Validator", handle: `acme-${id}`, page_url: `/v/acme-${id}`, avatar_url: "",
  trust_score: 1, tier: "neutral", endorsements: 0, verified: false, is_claim_verified: false, followers: 0,
  category: null, category_slug: null, chain_name: null, ...over,
});
const GROUP: ProjectNameGroup = {
  page_name: "Acme Validator", page_count: 4, page_count_is_minimum: false,
  pages: [
    result(1, { chain_name: "Cosmos Hub", is_claim_verified: true, tier: "trusted" }),
    result(2),
    result(3, { page_url: "/p/acme-3" }),
    result(4, { page_url: "/c/acme-4" }),
  ],
};
const BOLTS: ProjectNameGroup = { ...GROUP, page_name: "Bolt & Co", page_count: 2, pages: [result(5), result(6)] };

function results(entries: Array<ProjectSearchResult | ProjectNameGroup>, search = "?q=acme", query = "acme") {
  window.history.replaceState(null, "", `/search${search}`);
  wire.answer = (path) => (path.startsWith("search?") ? { results: entries, categories: [] } : { results: [], meta: { count: 0, query } });
  return render(<QueryClientProvider client={client}><SearchResultsPage query={query} /></QueryClientProvider>);
}
const nameButton = (name: RegExp) => screen.findByRole("button", { name });

describe("a shared name on the results page", () => {
  it("is a button with the name and the count, and nothing of any one page", async () => {
    results([GROUP, result(9, { page_name: "Acme Tools" })]);
    const button = await nameButton(/Acme Validator/);
    expect(button).toHaveAccessibleName(/^Acme Validator ?4 pages with this name$/);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button.querySelector("img")).toBeNull();
    expect(screen.queryByText("Cosmos Hub")).toBeNull();
    expect(screen.queryByText("TRUSTED")).toBeNull();
    expect(wire.calls).toContain("search?q=acme&group=name");
    // One row each: the count on the tab is of rows.
    expect(screen.getByRole("tab", { name: "Explore 2" })).toBeTruthy();
  });

  it("opens to its pages, keeps that in the address, and asks the server nothing", async () => {
    results([GROUP, BOLTS]);
    const asked = (await nameButton(/Acme Validator/), wire.calls.length);
    fireEvent.click(await nameButton(/Acme Validator/));
    const list = screen.getByRole("list", { name: "Acme Validator" });
    const links = within(list).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/v/acme-1", "/v/acme-2", "/p/acme-3", "/c/acme-4"]);
    expect(links.map((a) => a.textContent)).toEqual([
      expect.stringMatching(/^ACosmos Hub.*@acme-1TRUSTED$/),
      "AValidator@acme-2NEUTRAL",
      "AProject@acme-3NEUTRAL",
      "ANFT Collection@acme-4NEUTRAL",
    ]);
    expect(within(links[0]!).getByText("✓")).toBeTruthy();
    expect(within(links[1]!).queryByText("✓")).toBeNull();
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(await nameButton(/Acme Validator/)).toHaveAttribute("aria-expanded", "true");
    expect(window.location.search).toBe("?q=acme&open=Acme+Validator");

    // Several may be open here.
    fireEvent.click(await nameButton(/Bolt/));
    expect(new URLSearchParams(window.location.search).getAll("open")).toEqual(["Acme Validator", "Bolt & Co"]);
    expect(screen.getAllByText(NOTE)).toHaveLength(2);
    fireEvent.click(await nameButton(/Acme Validator/));
    expect(new URLSearchParams(window.location.search).getAll("open")).toEqual(["Bolt & Co"]);
    expect(screen.getAllByText(NOTE)).toHaveLength(1);
    expect(nav.push).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(wire.calls).toHaveLength(asked);
  });

  it("two presses before the page is drawn again leave it as it was", async () => {
    results([GROUP]);
    const button = await nameButton(/Acme Validator/);
    act(() => { button.click(); button.click(); });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(window.location.search).toBe("?q=acme");
  });

  it("coming back finds the same name open", async () => {
    results([GROUP, BOLTS], "?q=acme&open=Bolt+%26+Co");
    expect(await nameButton(/Bolt/)).toHaveAttribute("aria-expanded", "true");
    expect(await nameButton(/Acme Validator/)).toHaveAttribute("aria-expanded", "false");
  });

  it("changing the tab keeps the open names in the address", async () => {
    results([GROUP], "?q=acme&open=Acme+Validator");
    await nameButton(/Acme Validator/);
    fireEvent.click(screen.getByRole("tab", { name: /Explore/ }));
    expect(nav.replace).toHaveBeenCalledWith("/search?q=acme&open=Acme+Validator&tab=projects", { scroll: false });
  });

  it.each([
    [40, true, "40+ pages with this name", "See all 40+"],
    [18, false, "18 pages with this name", "See all 18"],
  ])("a name with more pages than were sent (%i, more: %s) says so and leads to the rest", async (count, more, line, link) => {
    results([{ ...GROUP, page_count: count, page_count_is_minimum: more }], "?q=acme&open=Acme+Validator");
    expect(await screen.findByText(line)).toBeTruthy();
    expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", "/search?q=Acme+Validator&open=Acme+Validator");
  });

  it("with a kind chosen, the count and the way to the rest are about that kind", async () => {
    results([{ ...GROUP, page_count: 18 }], "?q=acme&tab=projects&type=creator&open=Acme+Validator");
    expect(await screen.findByText("18 NFT collections with this name")).toBeTruthy();
    expect(screen.getByRole("link", { name: "See all 18" })).toHaveAttribute(
      "href",
      "/search?q=Acme+Validator&tab=projects&type=creator&open=Acme+Validator",
    );
  });

  it.each([
    ["every page is here", 4, "acme"],
    ["the search is for that name already", 60, "  ACME   validator "],
  ])("no way to the rest when %s", async (_why, count, query) => {
    results([{ ...GROUP, page_count: count }], "?q=x&open=Acme+Validator", query);
    expect(await screen.findByText(NOTE)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /See all/ })).toBeNull();
  });

  it("a server that doesn't group yet: every page is its own row", async () => {
    results([result(1), result(2)]);
    expect(await screen.findAllByRole("link", { name: /Acme Validator/ })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Acme Validator/ })).toBeNull();
  });
});
