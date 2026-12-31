/**
 * Members, Mentors and Explore ▸ Projects: a searched text that holds a whole
 * address is searched and stays in the box, and never gets into the page's
 * URL. A name keeps its shareable URL. Explore ▸ Validators, which does the
 * same, is validator-search-address.test.tsx; the group lists are
 * group-list-search.test.tsx.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useMemo, useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { DirectoryFilters } from "@/hooks/useDirectory";

const wire = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  asked: [] as Array<{ q: string; type?: string | null | undefined; page?: number }>,
  linkQuery: undefined as string | undefined,
  emptyTitle: undefined as string | undefined,
  pages: 1,
  // Nobody is found: that is where "Search everywhere" stands. One object, as
  // the real hook keeps an answer's identity.
  nobody: {
    isSuccess: true,
    data: {
      items: [],
      pagination: { page: 1, per_page: 24, total: 0, total_pages: 1 },
      type_counts: { validator: 3, project: 0, nft: 0, dao: 0 },
    },
  },
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useRouter: () => ({
    push: () => { throw new Error("asks the server"); },
    replace: () => { throw new Error("asks the server"); },
  }),
  useSearchParams: () => {
    const [params, setParams] = useState(() => new URLSearchParams(window.location.search));
    useEffect(() => {
      // As in Next: a URL that stays the same tells the page nothing.
      const read = () =>
        setParams((now) => (`${now.size ? "?" : ""}${now}` === window.location.search ? now : new URLSearchParams(window.location.search)));
      wire.listeners.add(read);
      return () => void wire.listeners.delete(read);
    }, []);
    return params;
  },
}));
vi.mock("@/hooks/useMembers", () => ({
  useMembers: ({ q = "", type, page = 1 }: { q?: string; type?: string | null; page?: number }) => {
    wire.asked.push({ q, type, page });
    return useMemo(
      () =>
        wire.pages === 1
          ? wire.nobody
          : {
              isSuccess: true,
              data: { ...wire.nobody.data, items: [{ id: 1, is_mentor: true }], pagination: { page, per_page: 24, total: 60, total_pages: wire.pages } },
            },
      [page],
    );
  },
}));
vi.mock("@/components/cards/CardGrid", () => ({ CardGrid: () => null }));
vi.mock("@/components/directory/DirectoryResults", () => ({
  DirectoryResults: ({ filters, linkQuery, empty }: { filters: DirectoryFilters; linkQuery?: string; empty?: { title: string } }) => {
    wire.asked.push({ q: filters.q });
    wire.linkQuery = linkQuery;
    wire.emptyTitle = empty?.title;
    return null;
  },
}));

const { default: MembersPage } = await import("@/app/(main)/(app)/members/page");
const { default: MentorsPage } = await import("@/app/(main)/(app)/members/mentors/page");
const { KindDirectoryPage } = await import("@/app/(main)/(app)/explore/KindDirectoryPage");

const ADDRESS = "cosmosvaloper1madeupmadeupmadeupmadeupmadeupmadeupmade";

const url = () => window.location.pathname + window.location.search;
const box = () => screen.getByRole<HTMLInputElement>("searchbox");
const asked = () => wire.asked.at(-1);
const real = window.history.replaceState.bind(window.history);
let written: string[] = [];

async function wait(ms = 400) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function search(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  await wait();
}

/** The browser goes back, or a link leads to another list of the same page. */
async function goTo(href: string) {
  real(null, "", href);
  act(() => wire.listeners.forEach((read) => read()));
  await wait();
}

const PAGES = [
  { name: "Members", path: "/members", page: <MembersPage />, none: "Nobody by that name on the floor." },
  { name: "Mentors", path: "/members/mentors", page: <MentorsPage />, none: "No mentor by that name." },
  { name: "Projects", path: "/explore/projects", page: <KindDirectoryPage kind="project" />, none: "No projects match." },
] as const;

async function open(page: (typeof PAGES)[number], query = "") {
  real(null, "", page.path + query);
  const view = render(page.page);
  await wait(50);
  return view;
}

beforeAll(() => {
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  vi.useFakeTimers();
  written = [];
  wire.asked = [];
  wire.linkQuery = undefined;
  wire.emptyTitle = undefined;
  wire.pages = 1;
  vi.spyOn(window.history, "replaceState").mockImplementation((state, unused, href) => {
    written.push(String(href));
    real(state, unused, href);
    // Next's own update is a transition: it isn't there in the same moment.
    window.setTimeout(() => wire.listeners.forEach((read) => read()), 5);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe.each(PAGES)("$name", (page) => {
  it("a whole address is searched and stays in the box, not in the URL or a link", async () => {
    await open(page);
    await search(ADDRESS);
    expect([box().value, asked()?.q, url()]).toEqual([ADDRESS, ADDRESS, page.path]);
    expect(screen.queryByRole("link", { name: /Search everywhere/ })).toBeNull();
    if (page.name === "Projects") expect([wire.linkQuery, wire.emptyTitle]).toEqual(["", page.none]);
    // Nothing found by it is not an empty list.
    else expect(screen.getByRole("heading", { name: page.none })).toBeInTheDocument();

    // Shortened letter by letter: no piece of it either.
    await search(ADDRESS.slice(0, 20));
    expect([box().value, asked()?.q, url()]).toEqual([ADDRESS.slice(0, 20), ADDRESS.slice(0, 20), page.path]);
    expect(screen.queryByRole("link", { name: /Search everywhere/ })).toBeNull();
    expect(written.join()).not.toMatch(/q=/);

    await search("");
    expect([box().value, asked()?.q, url()]).toEqual(["", "", page.path]);
  });

  it("a reload forgets it", async () => {
    const { unmount } = await open(page);
    await search(ADDRESS);
    unmount();
    await open(page, window.location.search);
    expect([box().value, asked()?.q]).toEqual(["", ""]);
  });

  it("an old link moves it into the box and out of the URL", async () => {
    await open(page, `?q=${ADDRESS}`);
    await wait();
    expect([box().value, asked()?.q, url()]).toEqual([ADDRESS, ADDRESS, page.path]);
  });

  it("a name is in the URL, and survives a reload and Back", async () => {
    const { unmount } = await open(page);
    await search("Ever stake");
    expect([box().value, asked()?.q, url()]).toEqual(["Ever stake", "Ever stake", `${page.path}?q=Ever+stake`]);
    if (page.name === "Projects") expect(wire.linkQuery).toBe("Ever stake");
    else expect(screen.getByRole("link", { name: /Search everywhere/ })).toHaveAttribute("href", "/search?q=Ever%20stake");
    unmount();
    await open(page, window.location.search);
    expect([box().value, asked()?.q]).toEqual(["Ever stake", "Ever stake"]);

    // From an address, back to where the name was.
    await search(ADDRESS);
    expect(url()).toBe(page.path);
    await goTo(`${page.path}?q=Ever+stake`);
    expect([box().value, asked()?.q, url()]).toEqual(["Ever stake", "Ever stake", `${page.path}?q=Ever+stake`]);
  });
});

it.each([PAGES[0], PAGES[1]])("$name keeps an address while its pages turn", async (page) => {
  wire.pages = 3;
  await open(page);
  await search(ADDRESS);
  fireEvent.click(screen.getByRole("button", { name: /NEXT/ }));
  await wait();
  expect([box().value, asked()?.q, asked()?.page, url()]).toEqual([ADDRESS, ADDRESS, 2, `${page.path}?page=2`]);
});

it("Members keeps an address while a role is picked", async () => {
  await open(PAGES[0]);
  await search(ADDRESS);
  fireEvent.click(screen.getByRole("button", { name: "VALIDATORS · 3" }));
  await wait();
  expect([box().value, asked()?.q, asked()?.type, url()]).toEqual([ADDRESS, ADDRESS, "validator", "/members?type=validator"]);
});

it("Members with a filter offers no link with a piece of an address", async () => {
  await open(PAGES[0], "?verified=x");
  await search(ADDRESS);
  await search(ADDRESS.slice(0, 20));
  expect([box().value, url()]).toEqual([ADDRESS.slice(0, 20), "/members?verified=x"]);
  expect(screen.queryByRole("link", { name: /Search everywhere/ })).toBeNull();
  await search("Ever stake");
  expect(screen.getByRole("link", { name: /Search everywhere/ })).toHaveAttribute("href", "/search?q=Ever%20stake");
});

it("Projects drops a filter's chip without touching a held search", async () => {
  await open(PAGES[2], "?tier=elite");
  await search(ADDRESS);
  fireEvent.click(screen.getByRole("button", { name: "Clear filter ELITE" }));
  await wait();
  expect([box().value, asked()?.q, url()]).toEqual([ADDRESS, ADDRESS, "/explore/projects"]);
  fireEvent.click(screen.getByRole("button", { name: "CLEAR ALL" }));
  await wait();
  expect([box().value, asked()?.q, url()]).toEqual(["", "", "/explore/projects"]);
});
