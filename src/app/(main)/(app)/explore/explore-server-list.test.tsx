/**
 * Explore ▸ Validators (/explore/validators) is in the server's HTML, with
 * links a search engine can follow.
 *
 * The page used to load its list in the browser, so its HTML held no link to
 * any validator, and more results sat behind a button and a dropdown (SEO
 * check, 2026-12-15). These tests run the real page: the HTML a signed-out
 * reader gets, which reads the server makes and for whom, and the title and
 * canonical of each list. Only the wire is faked.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Card, CardPermissionEntry, CardsListResponse } from "@/lib/api/types";

const wire = vi.hoisted(() => ({
  session: null as unknown,
  search: new URLSearchParams(),
  server: vi.fn(),
  browser: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: () => Promise.resolve(wire.session) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/client", async () => {
  const { toAnonSeed } = await import("@/lib/api/anon-seed");
  return {
    bccFetch: wire.server,
    bccFetchAsClient: wire.browser,
    // The real one reads through the shared cache; here, the same fake wire,
    // and a copy read just now.
    bccFetchAnonSeed: async (path: string, revalidate: number) =>
      toAnonSeed(await wire.server(path, { method: "GET", token: null, revalidate }), Date.now(), revalidate),
  };
});
vi.mock("@/components/cards/CardActionBar", () => ({ ActionBar: () => null, CommunityActionBar: () => null }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/explore/validators",
  useSearchParams: () => wire.search,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { default: ExplorePage, generateMetadata } = await import("@/app/(main)/(app)/explore/validators/page");
const { VALIDATOR_CHAIN_CATALOG } = await import("@/lib/validators/chain-catalog");

const denied = (): CardPermissionEntry => ({ allowed: false, unlock_hint: null, reason_code: null });

function validator(id: number, name: string): Card {
  return {
    id,
    name,
    handle: `v-${id}`,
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
    crest: { initials: "V", monogram_color: "#8a8a8a", background_kind: "tier", background_value: "neutral", image_url: null },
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
    links: { self: `/v/v-${id}` },
  } as unknown as Card;
}

function list(page: number, hasMore: boolean, ...names: string[]): CardsListResponse {
  return {
    items: names.map((name, i) => validator(page * 100 + i, name)),
    pagination: { page, per_page: 24, total: 999, total_pages: 20, has_more: hasMore },
  } as unknown as CardsListResponse;
}

type Query = Record<string, string | string[]>;

async function page(query: Query): Promise<ReactElement> {
  wire.search = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(Array.isArray(v) ? v[0] : v)]));
  const el = await ExplorePage({ searchParams: Promise.resolve(query) });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{el}</QueryClientProvider>;
}

/** The HTML as a reader without scripts gets it, parsed. */
async function html(query: Query = {}): Promise<HTMLElement> {
  const root = document.createElement("div");
  root.innerHTML = renderToString(await page(query));
  return root;
}

const hrefs = (root: HTMLElement) => [...root.querySelectorAll("a")].map((a) => a.getAttribute("href"));

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollTo = () => {};
});
beforeEach(() => {
  wire.session = null;
  wire.server.mockReset();
  wire.server.mockResolvedValue(list(1, true, "Everstake", "Chorus One"));
  wire.browser.mockReset();
  wire.browser.mockResolvedValue(list(1, false, "From the browser"));
});
afterEach(cleanup);

describe("the HTML a signed-out reader gets", () => {
  it("names the validators and links to their pages", async () => {
    const root = await html();
    expect(root.textContent).toContain("Everstake");
    expect(hrefs(root)).toEqual(expect.arrayContaining(["/v/v-100", "/v/v-101"]));
  });

  it("links to every chain's list, and marks the one on screen", async () => {
    const root = await html({ chain: "cosmos" });
    const nav = root.querySelector('nav[aria-label="Validators by chain"]') as HTMLElement;
    expect(hrefs(nav)).toEqual(VALIDATOR_CHAIN_CATALOG.map(({ slug }) => `/explore/validators?chain=${slug}`));
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe("Cosmos Hub");
  });

  it("links to the next page, keeping the chain, and back one page", async () => {
    expect(hrefs(await html({ chain: "cosmos" }))).toContain("/explore/validators?chain=cosmos&page=2");

    wire.server.mockResolvedValue(list(3, true, "Third page"));
    const third = hrefs(await html({ chain: "cosmos", page: "3" }));
    expect(third).toContain("/explore/validators?chain=cosmos&page=4");
    expect(third).toContain("/explore/validators?chain=cosmos&page=2");
  });

  it("page 2 links back to the list's one first address, and the last page to no next", async () => {
    wire.server.mockResolvedValue(list(2, false, "Last page"));
    const links = hrefs(await html({ page: "2" }));
    expect(links).toContain("/explore/validators");
    expect(links.filter((h) => h?.includes("page="))).toEqual([]);
  });
});

describe("what the server reads", () => {
  it("one token-less read of the page asked for, cached for 60 s", async () => {
    await page({ chain: "cosmos", page: "2" });
    expect(wire.server.mock.calls).toEqual([
      ["cards?kind=validator&sort=trust&page=2&per_page=24&chain=cosmos", { method: "GET", token: null, revalidate: 60 }],
    ]);
  });

  it.each<[string, Query]>([
    ["a search", { q: "node" }],
    ["a sort", { sort: "newest" }],
    ["a trust filter", { tier: "elite" }],
    ["a status filter", { status: "jailed" }],
    ["a chain it doesn't know", { chain: "made-up" }],
  ])("nothing for %s", async (_name, query) => {
    await page(query);
    expect(wire.server).not.toHaveBeenCalled();
  });

  it("nothing for a signed-in member, whose cards carry their own state", async () => {
    wire.session = { user: { handle: "anvil" } };
    render(await page({}));
    expect((await screen.findAllByText("From the browser")).length).toBeGreaterThan(0);
    expect(wire.server).not.toHaveBeenCalled();
  });

  it.each(["0", "-1", "21", "abc", "2.5"])("page %s isn't a page the server has: page 1", async (value) => {
    await page({ page: value });
    expect(wire.server.mock.calls[0]?.[0]).toContain("&page=1&");
  });

  it("answers 404 for a page past the end of a list", async () => {
    wire.server.mockResolvedValue(list(9, false));
    await expect(page({ chain: "akash", page: "9" })).rejects.toThrow("NOT_FOUND");
  });
});

describe("in the browser", () => {
  it("doesn't ask again for the list the server just read", async () => {
    render(await page({}));
    expect(screen.getAllByText("Everstake").length).toBeGreaterThan(0);
    await Promise.resolve();
    expect(wire.browser).not.toHaveBeenCalled();
  });

  it("opens a member's list on the page in the URL", async () => {
    wire.session = { user: { handle: "anvil" } };
    render(await page({ page: "3" }));
    await screen.findAllByText("From the browser");
    expect(wire.browser.mock.calls[0]?.[0]).toContain("&page=3&");
  });

  it("loads the list when the server's read failed", async () => {
    wire.server.mockRejectedValue(new Error("down"));
    render(await page({}));
    expect((await screen.findAllByText("From the browser")).length).toBeGreaterThan(0);
  });

  it("doesn't show the server's list under filters it isn't for", async () => {
    const el = await page({});
    wire.search = new URLSearchParams("sort=newest");
    render(el);
    expect((await screen.findAllByText("From the browser")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Everstake")).toBeNull();
  });

  it("LOAD MORE adds the next page in place; with Ctrl it stays a normal link", async () => {
    wire.server.mockResolvedValue(list(3, true, "Third page"));
    wire.browser.mockResolvedValue(list(4, false, "Fourth page"));
    render(await page({ page: "3" }));
    const more = screen.getByRole("link", { name: "LOAD MORE" });

    // Keep jsdom from trying to open the link.
    const stop = (e: Event) => e.preventDefault();
    window.addEventListener("click", stop);
    fireEvent.click(more, { ctrlKey: true });
    window.removeEventListener("click", stop);
    expect(wire.browser).not.toHaveBeenCalled();

    fireEvent.click(more);
    expect((await screen.findAllByText("Fourth page")).length).toBeGreaterThan(0);
    expect(wire.browser.mock.calls[0]?.[0]).toContain("&page=4&");
    expect(screen.getAllByText("Third page").length).toBeGreaterThan(0);
  });
});

// The house rule of share-previews.test.ts: a page's tab title and its
// visible heading name the same thing.
describe("the heading and the tab title name the same list", () => {
  const SITE = " · Blue Collar Crypto";
  const heading = (root: ParentNode) => root.querySelector("h1")?.textContent;

  it.each<[Query, string, string]>([
    [{}, "Explore", "Explore validators: every chain we cover"],
    [{ page: "2" }, "Explore", "Explore validators, page 2"],
    [{ chain: "cosmos" }, "Cosmos Hub validators", "Cosmos Hub validators list"],
    [{ chain: "cosmos", page: "2" }, "Cosmos Hub validators", "Cosmos Hub validators list, page 2"],
    [{ chain: "cosmos", status: "jailed" }, "Cosmos Hub validators", "Cosmos Hub validators list"],
    [{ q: "node" }, "Explore", "Explore validators: every chain we cover"],
    [{ chain: "made-up" }, "Explore", "Explore validators: every chain we cover"],
  ])("%j", async (query, h1, title) => {
    const server = await generateMetadata({ searchParams: Promise.resolve(query) });
    expect((server.title as { default: string }).default).toBe(title);
    expect(title.startsWith(h1)).toBe(true);

    expect(heading(await html(query))).toBe(h1);

    // The browser keeps what the server wrote.
    document.title = "";
    const { container } = render(await page(query));
    expect(heading(container)).toBe(h1);
    expect(document.title).toBe(title + SITE);
  });

  it("both follow the chain filter without a reload, and back again", async () => {
    // Next keeps useSearchParams in step with history.replaceState; so does this.
    const replaceState = vi.spyOn(window.history, "replaceState").mockImplementation((_state, _unused, url) => {
      wire.search = new URL(String(url), "https://bcc.example").searchParams;
    });
    const { container } = render(await page({ page: "2" }));
    expect(document.title).toBe("Explore validators, page 2" + SITE);

    const chain = screen.getByRole("combobox", { name: /chain/i });
    fireEvent.change(chain, { target: { value: "cosmos" } });
    expect(replaceState).toHaveBeenLastCalledWith(null, "", "/explore/validators?chain=cosmos");
    expect([heading(container), document.title]).toEqual(["Cosmos Hub validators", "Cosmos Hub validators list" + SITE]);

    fireEvent.click(screen.getByRole("button", { name: "CLEAR ALL" }));
    expect([heading(container), document.title]).toEqual(["Explore", "Explore validators: every chain we cover" + SITE]);
    replaceState.mockRestore();
  });
});

describe("title and canonical", () => {
  const meta = async (query: Query) => {
    const m = await generateMetadata({ searchParams: Promise.resolve(query) });
    return [(m.title as { default: string }).default, m.alternates?.canonical];
  };

  it.each<[Query, string, string]>([
    [{}, "Explore validators: every chain we cover", "/explore/validators"],
    [{ page: "2" }, "Explore validators, page 2", "/explore/validators?page=2"],
    [{ chain: "cosmos" }, "Cosmos Hub validators list", "/explore/validators?chain=cosmos"],
    [{ chain: "cosmos", page: "2" }, "Cosmos Hub validators list, page 2", "/explore/validators?chain=cosmos&page=2"],
    // Narrowed views point at the plain list.
    [{ q: "node" }, "Explore validators: every chain we cover", "/explore/validators"],
    [{ chain: "cosmos", sort: "newest", page: "2" }, "Cosmos Hub validators list", "/explore/validators?chain=cosmos"],
    [{ tier: "elite" }, "Explore validators: every chain we cover", "/explore/validators"],
    [{ status: "jailed" }, "Explore validators: every chain we cover", "/explore/validators"],
    // Unknown values never reach a title or a canonical.
    [{ chain: "made-up" }, "Explore validators: every chain we cover", "/explore/validators"],
    [{ page: "999" }, "Explore validators: every chain we cover", "/explore/validators"],
    [{ chain: ["solana", "cosmos"] }, "Solana validators list", "/explore/validators?chain=solana"],
  ])("%j", async (query, title, canonical) => {
    expect(await meta(query)).toEqual([title, canonical]);
  });
});

describe("the description", () => {
  const description = async (query: Query) => (await generateMetadata({ searchParams: Promise.resolve(query) })).description;
  const COSMOS = "Cosmos Hub validators, each with its own page. Filter by status, or sort by trust, vouches or self stake. Trust Scores can’t be bought.";

  it("a chain's says how many validators its list has", async () => {
    expect(await description({ chain: "cosmos" })).toBe(`999 ${COSMOS}`);
  });

  it("has no number for a list of one", async () => {
    const one = list(1, false, "Everstake");
    wire.server.mockResolvedValue({ ...one, pagination: { ...one.pagination, total: 1 } });
    expect(await description({ chain: "cosmos" })).toBe(COSMOS);
  });

  it("has no number when the read failed, or wasn't made", async () => {
    wire.server.mockRejectedValue(new Error("down"));
    expect(await description({ chain: "cosmos" })).toBe(COSMOS);
    wire.server.mockClear();
    expect(await description({ chain: "cosmos", sort: "newest" })).toBe(COSMOS);
    wire.session = { user: { handle: "anvil" } };
    expect(await description({ chain: "cosmos" })).toBe(COSMOS);
    expect(wire.server).not.toHaveBeenCalled();
  });

  it("the full list's needs no read, and counts the chains we list", async () => {
    expect(await description({})).toBe(
      `Over 3,400 validators on ${VALIDATOR_CHAIN_CATALOG.length} chains, from Cosmos Hub to Solana, each with its own page. Filter by chain and status. Trust Scores can’t be bought.`,
    );
    expect(wire.server).not.toHaveBeenCalled();
  });
});
