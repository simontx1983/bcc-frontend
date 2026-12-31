/**
 * The header's search and /search: a searched text that holds a whole address
 * is searched and stays in the box, and never gets into the page's URL, its
 * history or its title. A name keeps its shareable URL. The phone's search is
 * site-header-search-overlay-prefill.test.tsx.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode, useEffect, useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const wire = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  // As in Next: a navigation asks the server for its page, the page's own replaceState doesn't.
  visit: () => {},
  stuck: false,
  pushed: [] as string[],
  asked: [] as string[],
}));
const tell = () => act(() => wire.listeners.forEach((read) => read()));
/** A navigation arrived: a link, Back, or the router. The server's page for it can be stuck. */
const arrive = () => act(() => {
  if (!wire.stuck) wire.visit();
  wire.listeners.forEach((read) => read());
});

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => {
  const useUrl = () => {
    const [url, setUrl] = useState(() => window.location.href);
    useEffect(() => {
      const read = () => setUrl(window.location.href);
      wire.listeners.add(read);
      return () => void wire.listeners.delete(read);
    }, []);
    return new URL(url);
  };
  const go = (how: "pushState" | "replaceState") => (href: string) => {
    wire.pushed.push(href);
    window.history[how](null, "", href);
    // The new page is there a moment later.
    window.setTimeout(arrive, 0);
  };
  const router = { push: go("pushState"), replace: go("replaceState") };
  return {
    useRouter: () => router,
    usePathname: () => useUrl().pathname,
    useSearchParams: () => {
      const { search } = useUrl();
      const [params, setParams] = useState(() => new URLSearchParams(search));
      if (`${params.size ? "?" : ""}${params}` !== search.replace(/%20/g, "+")) setParams(new URLSearchParams(search));
      return params;
    },
  };
});
const none = { data: { results: [], items: [] }, isLoading: false, isError: false, isPlaceholderData: false, refetch: vi.fn() };
vi.mock("@/hooks/useGlobalSearch", () => ({ useGlobalSearch: () => ({ ...none, isFetching: false }) }));
vi.mock("@/hooks/useTrendingSearches", () => ({ useTrendingSearches: () => ({ data: undefined, isLoading: true, isError: false }) }));
vi.mock("@/hooks/useSearchGroups", () => ({ useSearchGroups: () => none }));
vi.mock("@/hooks/useSearchUsers", () => ({ useSearchUsers: () => none }));
vi.mock("@/hooks/useSearchProjects", () => ({
  useSearchProjects: (q: string) => {
    wire.asked.push(q);
    return none;
  },
}));

const { GlobalSearch } = await import("@/components/search/GlobalSearch");
const { forgetHeldText } = await import("@/lib/search/held-text");
const { default: SearchPage, generateMetadata } = await import("@/app/(main)/(app)/search/page");

const ADDRESS = "cosmosvaloper1madeupmadeupmadeupmadeupmadeupmadeupmade";
const INTRO = "Find pages, members and communities.";

/** The site: the header on every page, and /search as the server renders it for its URL. */
function Site() {
  const [at, setAt] = useState(() => window.location.href);
  const [page, setPage] = useState<{ at: string; body: React.ReactNode } | null>(null);
  wire.visit = () => setAt(window.location.href);
  useEffect(() => {
    const { pathname, searchParams } = new URL(at);
    if (pathname !== "/search") {
      setPage(null);
      return;
    }
    const q = searchParams.get("q");
    void SearchPage({ searchParams: Promise.resolve(q !== null ? { q } : {}) }).then((body) => setPage({ at, body }));
  }, [at]);
  return (
    <>
      <GlobalSearch />
      {page?.body}
    </>
  );
}

const url = () => window.location.pathname + window.location.search;
const box = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search BCC" });
const resultsFor = () => screen.queryByText(/RESULTS FOR/)?.textContent;
/** Several rounds: a change of the URL is told a moment later, and a slow render comes in between. */
async function settle() {
  for (let round = 0; round < 5; round++) await act(async () => { await new Promise((done) => setTimeout(done, 10)); });
}

async function open(href: string) {
  window.history.replaceState(null, "", href);
  const view = render(<StrictMode><Site /></StrictMode>);
  await settle();
  return view;
}
async function search(text: string) {
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.keyDown(box(), { key: "Enter" });
  await settle();
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  // Next's useSearchParams follows the page's own replaceState too.
  const real = window.history.replaceState.bind(window.history);
  vi.spyOn(window.history, "replaceState").mockImplementation((state, unused, href) => {
    real(state, unused, href);
    window.setTimeout(tell, 0);
  });
  // A fresh tab.
  forgetHeldText();
  window.localStorage.clear();
  wire.stuck = false;
  wire.pushed = [];
  wire.asked = [];
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a whole address", () => {
  it("is searched from any page and stays in the box, not in the URL", async () => {
    await open("/members");
    await search(` ${ADDRESS} `);
    expect([box().value, resultsFor(), wire.asked.at(-1), url()]).toEqual([ADDRESS, `RESULTS FOR “${ADDRESS}”`, ADDRESS, "/search"]);
    expect(screen.queryByText(INTRO)).toBeNull();
    // It has no spaces: both lines that repeat it must wrap inside the page.
    expect(screen.getByText(/RESULTS FOR/)).toHaveClass("break-words");
    expect(screen.getByRole("heading", { name: `Nothing found for “${ADDRESS}”.` })).toHaveClass("break-words");

    // The page's own changes keep it, and keep it out.
    fireEvent.click(screen.getByRole("tab", { name: /Members/ }));
    await settle();
    expect([resultsFor(), url()]).toEqual([`RESULTS FOR “${ADDRESS}”`, "/search?tab=users"]);

    // Another address, and a piece of it left over while shortening.
    await search(ADDRESS.slice(0, 20));
    expect([box().value, resultsFor(), url()]).toEqual([ADDRESS.slice(0, 20), `RESULTS FOR “${ADDRESS.slice(0, 20)}”`, "/search"]);
    expect(wire.pushed.join()).not.toMatch(/q=/);
  });

  it("is forgotten by a reload and by leaving /search", async () => {
    const { unmount } = await open("/search");
    await search(ADDRESS);
    window.history.pushState(null, "", "/members");
    arrive();
    await settle();
    expect(box().value).toBe("");
    window.history.pushState(null, "", "/search");
    arrive();
    await settle();
    expect([box().value, resultsFor()]).toEqual(["", undefined]);
    expect(screen.getByText(INTRO)).toBeInTheDocument();
    unmount();
  });

  it("from an old link moves into the box and out of the URL, with no step for Back", async () => {
    const steps = window.history.length;
    await open(`/search?q=${ADDRESS}&tab=groups`);
    expect([box().value, resultsFor(), url()]).toEqual([ADDRESS, `RESULTS FOR “${ADDRESS}”`, "/search?tab=groups"]);
    expect([window.history.length, wire.pushed]).toEqual([steps, []]);
  });

  it("isn't searched by a kept page after it has left the URL", async () => {
    // Back shows the page an old link opened, as it was, at its new URL.
    window.history.replaceState(null, "", "/search");
    render(await SearchPage({ searchParams: Promise.resolve({ q: ADDRESS }) }));
    await settle();
    expect(resultsFor()).toBeUndefined();
    expect(screen.getByText(INTRO)).toBeInTheDocument();
  });

  it("is not in the page's title", async () => {
    const title = async (q: string) => (await generateMetadata({ searchParams: Promise.resolve({ q }) })).title;
    expect(await Promise.all([ADDRESS, "", "Ever stake"].map(title))).toEqual(["Search", "Search", "Search: Ever stake"]);
  });
});

it("a name is in the URL, and survives a reload and Back", async () => {
  const { unmount } = await open("/search");
  await search("Ever stake");
  expect([box().value, resultsFor(), url()]).toEqual(["Ever stake", "RESULTS FOR “Ever stake”", "/search?q=Ever%20stake"]);
  unmount();
  await open("/search?q=Ever%20stake");
  expect([box().value, resultsFor()]).toEqual(["Ever stake", "RESULTS FOR “Ever stake”"]);

  await search(ADDRESS);
  expect([resultsFor(), url()]).toEqual([`RESULTS FOR “${ADDRESS}”`, "/search"]);
  act(() => window.history.back());
  await waitFor(() => expect(url()).toBe("/search?q=Ever%20stake"));
  wire.asked = [];
  arrive();
  await settle();
  expect(new Set(wire.asked)).toEqual(new Set(["Ever stake"]));
  expect([box().value, resultsFor()]).toEqual(["Ever stake", "RESULTS FOR “Ever stake”"]);

  // The address is gone: a piece of it is a word like any other now.
  await search("cosmos");
  expect([resultsFor(), url()]).toEqual(["RESULTS FOR “cosmos”", "/search?q=cosmos"]);
});

it("the results follow the box, also when the server's page for a search never comes", async () => {
  await open("/search");
  wire.stuck = true;
  for (const text of [ADDRESS, "Everstake", ADDRESS, "cosmos", "Ever stake"]) {
    await search(text);
    expect([box().value, resultsFor(), wire.asked.at(-1)]).toEqual([text, `RESULTS FOR “${text}”`, text]);
    expect(screen.queryByText(INTRO)).toBeNull();
  }
  expect(url()).toBe("/search?q=Ever%20stake");
});

it("the box never shows the old address on the way to a name", async () => {
  await open("/search");
  await search(ADDRESS);
  fireEvent.change(box(), { target: { value: "Everstake" } });
  fireEvent.keyDown(box(), { key: "Enter" });
  expect([box().value, resultsFor()]).toEqual(["Everstake", `RESULTS FOR “${ADDRESS}”`]);
  await settle();
  expect([box().value, resultsFor(), url()]).toEqual(["Everstake", "RESULTS FOR “Everstake”", "/search?q=Everstake"]);
});
