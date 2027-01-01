/**
 * /search: the buttons on the Explore tab, cut-off lists, and what the page
 * says when it finds nothing or has no search yet.
 *
 * The buttons used to send a page category. Pages no longer have one, so
 * every button found nothing. They now send `kind`, as the header search
 * does. Real hooks and real request functions; only the transport is mocked,
 * so these tests see the address that goes to the server.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const wire = vi.hoisted(() => ({ get: vi.fn(), calls: [] as string[] }));
const state = vi.hoisted(() => ({ searchParams: new URLSearchParams(), replace: vi.fn(), pathname: "/search" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: state.replace, push: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => state.searchParams,
  usePathname: () => state.pathname,
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/lib/api/client", () => ({
  bccFetchAsClient: vi.fn(),
  bccSearchFetchAsClient: (path: string) => {
    wire.calls.push(path);
    return wire.get(path);
  },
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));

import SearchPage from "@/app/(main)/(app)/search/page";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { SearchResultsPage } from "@/components/search/SearchResultsPage";

type Kind = "validator" | "project" | "creator";
const ROUTE = { validator: "/v/", project: "/p/", creator: "/c/" } as const;
let pages: Array<{ name: string; kind: Kind }> = [];
let members = 0;
let communities = 0;

const pageRow = (p: { name: string; kind: Kind }, i: number) => ({
  page_id: i + 1, page_name: p.name, page_url: `${ROUTE[p.kind]}page-${i}`, avatar_url: "",
  trust_score: null, tier: null, endorsements: 0, verified: false, is_claim_verified: false,
  followers: 0, category: null, category_slug: null,
});

/** The server's rules: `kind` filters, an unknown `type` category finds nothing, at most 12 pages. */
function answer(path: string): unknown {
  const url = new URL(path, "http://x/");
  const kind = url.searchParams.get("kind");
  if (url.pathname === "/search/users") {
    return { results: Array.from({ length: members }, (_, i) => ({
      id: i + 1, username: `m${i}`, display_name: `Member ${i}`, avatar_url: null, profile_url: `/u/m${i}`,
    })), meta: { count: members, query: "" } };
  }
  if (url.pathname === "/search/groups") {
    return { results: Array.from({ length: communities }, (_, i) => ({
      id: i + 1, name: `Hall ${i}`, slug: `hall-${i}`, description: null, avatar_url: null, group_url: `/communities/h${i}`,
    })), meta: { count: communities, query: "" } };
  }
  if (url.searchParams.has("type")) return { results: [], categories: [] };
  const rows = pages.filter((p) => kind === null || p.kind === kind).slice(0, 12).map(pageRow);
  return { results: rows, categories: [{ slug: "vaildators", name: "Validators" }] };
}

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => {
  pages = [{ name: "Cosmos Node", kind: "validator" }, { name: "Cosmos Tool", kind: "project" }];
  members = 0;
  communities = 0;
  wire.calls.length = 0;
  wire.get.mockReset();
  wire.get.mockImplementation((path: string) => Promise.resolve(answer(path)));
  state.searchParams = new URLSearchParams();
  state.replace.mockReset();
});
afterEach(cleanup);

function show(params: string) {
  state.searchParams = new URLSearchParams(params);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = () => (
    <QueryClientProvider client={client}>
      <SearchResultsPage />
    </QueryClientProvider>
  );
  const view = render(ui());
  return { go: (next: string) => { state.searchParams = new URLSearchParams(next); view.rerender(ui()); } };
}
const pageCalls = () => wire.calls.filter((c) => c.startsWith("search?"));
const chip = (name: string) => screen.getByRole("button", { name });

describe("the kind buttons on Explore", () => {
  it("a button asks the server for that kind and shows what it finds", async () => {
    const { go } = show("q=cosmos&tab=projects");
    expect(await screen.findByText("Cosmos Tool")).toBeInTheDocument();
    fireEvent.click(chip("VALIDATORS"));
    expect(state.replace).toHaveBeenCalledWith("/search?q=cosmos&tab=projects&type=validator", { scroll: false });

    go("q=cosmos&tab=projects&type=validator");
    await waitFor(() => expect(screen.queryByText("Cosmos Tool")).not.toBeInTheDocument());
    expect(await screen.findByText("Cosmos Node")).toBeInTheDocument();
    expect(pageCalls()).toEqual(["search?q=cosmos&group=name", "search?q=cosmos&kind=validator&group=name"]);
    expect(chip("VALIDATORS")).toHaveAttribute("aria-pressed", "true");
  });

  it("the tab numbers stay about the whole search", async () => {
    show("q=cosmos&tab=projects&type=validator");
    expect(await screen.findByText("Cosmos Node")).toBeInTheDocument();
    expect(await screen.findByRole("tab", { name: "Explore 2" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "All 2" })).toBeInTheDocument();
  });

  it("another kind's rows are not shown while one loads", async () => {
    const { go } = show("q=cosmos&tab=projects&type=validator");
    expect(await screen.findByText("Cosmos Node")).toBeInTheDocument();
    wire.get.mockImplementation(() => new Promise(() => {}));
    go("q=cosmos&tab=projects&type=project");
    expect(screen.queryByText("Cosmos Node")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Loading search results" })).toBeInTheDocument();
  });

  it("a kind that can't be read says so, and Retry asks for that kind again", async () => {
    const one = "search?q=cosmos&kind=validator&group=name";
    wire.get.mockImplementation((path: string) =>
      path === one ? Promise.reject(new Error("down")) : Promise.resolve(answer(path)),
    );
    show("q=cosmos&tab=projects&type=validator");
    const retry = await screen.findByRole("button", { name: /retry/i });
    expect(screen.getByText("Couldn't load pages. Try again in a moment.")).toBeInTheDocument();

    wire.get.mockImplementation((path: string) => Promise.resolve(answer(path)));
    wire.calls.length = 0;
    fireEvent.click(retry);
    expect(await screen.findByText("Cosmos Node")).toBeInTheDocument();
    expect(wire.calls).toEqual([one]);
  });

  it("the other tabs don't ask for a kind", async () => {
    members = 1;
    show("q=cosmos&tab=users&type=validator");
    expect(await screen.findByText("Member 0")).toBeInTheDocument();
    expect(pageCalls()).toEqual(["search?q=cosmos&group=name"]);
  });

  it.each([
    ["vaildators", "validator", "VALIDATORS"],
    ["validators", "validator", "VALIDATORS"],
    ["chain-builder", "project", "PROJECTS"],
    ["dapp-builder", "project", "PROJECTS"],
    ["nft-creators", "creator", "NFT COLLECTIONS"],
  ])("an old link with ?type=%s opens the kind %s", async (old, kind, label) => {
    pages.push({ name: "Cosmos Art", kind: "creator" });
    show(`q=cosmos&tab=projects&type=${old}`);
    await waitFor(() => expect(pageCalls()).toContain(`search?q=cosmos&kind=${kind}&group=name`));
    await waitFor(() => expect(chip(label)).toHaveAttribute("aria-pressed", "true"));
    expect(await screen.findAllByRole("link")).toHaveLength(1);
  });

  it.each(["dao", "", "constructor"])("an unknown ?type=%s shows every kind", async (old) => {
    show(`q=cosmos&tab=projects&type=${old}`);
    expect(await screen.findByText("Cosmos Node")).toBeInTheDocument();
    expect(screen.getByText("Cosmos Tool")).toBeInTheDocument();
    expect(chip("ALL")).toHaveAttribute("aria-pressed", "true");
    expect(pageCalls()).toEqual(["search?q=cosmos&group=name"]);
  });

  it("a kind without results says so and points back to All", async () => {
    show("q=cosmos&tab=projects&type=creator");
    expect(await screen.findByRole("heading", { name: "No NFT collections found for “cosmos”." })).toBeInTheDocument();
    expect(screen.getByText("Try another word, or press All above.")).toBeInTheDocument();
    expect(chip("ALL")).toBeInTheDocument();
  });

  it("a link to one kind keeps the way back to All, also when the search finds nothing", async () => {
    pages = [];
    show("q=cosmos&tab=projects&type=validator");
    expect(await screen.findByRole("heading", { name: "No validators found for “cosmos”." })).toBeInTheDocument();
    expect(chip("ALL")).toBeInTheDocument();
    expect(screen.getByText("Check the spelling or try another word.")).toBeInTheDocument();
  });

  it("no buttons when the search found no page at all", async () => {
    pages = [];
    members = 1;
    show("q=cosmos&tab=projects");
    expect(await screen.findByRole("heading", { name: "No pages found for “cosmos”." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "VALIDATORS" })).not.toBeInTheDocument();
  });

  it("the buttons have the names of the header search's filter", async () => {
    show("q=cosmos&tab=projects");
    await screen.findByText("Cosmos Node");
    const chips = screen.getAllByRole("button").map((b) => b.textContent);
    cleanup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GlobalSearch />
      </QueryClientProvider>,
    );
    const scopes = screen.getAllByRole("option").map((o) => o.textContent?.toUpperCase());
    expect(chips).toEqual(scopes.slice(0, 4));
  });
});

describe("a list the server cut off", () => {
  const LINE = "There may be more. Try a more exact name.";

  it("a full list says there may be more, and its number has a plus", async () => {
    pages = Array.from({ length: 15 }, (_, i) => ({ name: `Node ${i}`, kind: "validator" as const }));
    const { go } = show("q=cosmos&tab=projects");
    expect(await screen.findByText(LINE)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Explore 12 or more" })).toHaveTextContent("12+");
    expect(screen.getByRole("tab", { name: "All 12 or more" })).toBeInTheDocument();
    go("q=cosmos");
    expect(screen.getByText(LINE)).toBeInTheDocument();
    go("q=cosmos&tab=users");
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
  });

  it.each([["users", "Members"], ["groups", "Communities"]])("20 rows on %s: the same; 19: not", async (tab, label) => {
    members = communities = 20;
    show(`q=cosmos&tab=${tab}`);
    expect(await screen.findByText(LINE)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: `${label} 20 or more` })).toBeInTheDocument();
    cleanup();
    members = communities = 19;
    show(`q=cosmos&tab=${tab}`);
    expect(await screen.findByRole("tab", { name: `${label} 19` })).toBeInTheDocument();
    expect(screen.queryByText(LINE)).not.toBeInTheDocument();
  });
});

describe("nothing found", () => {
  it("nothing anywhere: no word about other tabs", async () => {
    pages = [];
    show("q=cosmos&tab=users");
    expect(await screen.findByRole("heading", { name: "No members found for “cosmos”." })).toBeInTheDocument();
    expect(screen.getByText("Check the spelling or try another word.")).toBeInTheDocument();
    cleanup();
    show("q=cosmos");
    expect(await screen.findByRole("heading", { name: "Nothing found for “cosmos”." })).toBeInTheDocument();
    expect(screen.getByText("Check the spelling or try another word.")).toBeInTheDocument();
  });

  it("an empty tab points at the others when they hold something", async () => {
    show("q=cosmos&tab=users");
    expect(await screen.findByRole("heading", { name: "No members found for “cosmos”." })).toBeInTheDocument();
    expect(await screen.findByText("Try another word, or look at the other tabs.")).toBeInTheDocument();
  });
});

describe("without a search", () => {
  it("the list is called what it is, on the page and under the search box", async () => {
    pages = Array.from({ length: 12 }, (_, i) => ({ name: `Node ${i}`, kind: "validator" as const }));
    show("");
    expect(await screen.findByText("Node 0")).toBeInTheDocument();
    expect(screen.getByText("PAGES BY TRUST SCORE")).toBeInTheDocument();
    expect(screen.queryByText(/trending/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/There may be more/)).not.toBeInTheDocument();
    cleanup();
    state.pathname = "/";
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GlobalSearch />
      </QueryClientProvider>,
    );
    fireEvent.focus(screen.getByPlaceholderText("Search BCC…"));
    expect(await screen.findByText("PAGES BY TRUST SCORE")).toBeInTheDocument();
    expect(screen.queryByText(/trending/i)).not.toBeInTheDocument();
    state.pathname = "/search";
  });

  it("the sentence under the title makes way for results", async () => {
    const at = async (q?: string) => {
      state.searchParams = new URLSearchParams(q === undefined ? {} : { q });
      const ui = await SearchPage({ searchParams: Promise.resolve(q === undefined ? {} : { q }) });
      render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
    };
    await at();
    expect(screen.getByText("Find pages, members and communities.")).toBeInTheDocument();
    cleanup();
    await at("cosmos");
    expect(screen.queryByText("Find pages, members and communities.")).not.toBeInTheDocument();
    expect(screen.getByText("FLOOR", { exact: false }).closest("div")).toHaveClass("max-sm:hidden");
  });
});
