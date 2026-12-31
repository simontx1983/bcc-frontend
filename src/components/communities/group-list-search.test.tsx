/**
 * The group lists' search (/communities, Chain Halls, Validators Communities,
 * NFT Collections). The server reads the search from the URL; one that holds
 * a whole address never gets there and is read in the browser all the same.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { groupListHref, groupListKeys, readGroupChain, readGroupPage, readGroupSearch, type GroupListPath } from "@/components/communities/group-list-url";

const wire = vi.hoisted(() => ({
  pushed: [] as string[],
  serve: () => {},
  /** Set: the server is still working on this page. As in Next, a newer one takes its place. */
  slow: null as { href: string } | null,
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: (href: string) => {
      wire.pushed.push(href);
      if (wire.slow !== null) {
        wire.slow.href = href;
        return;
      }
      window.history.pushState(null, "", href);
      wire.serve();
    },
  }),
}));
vi.mock("next/link", () => ({
  default: ({ href, onClick, children }: { href: string; onClick?: () => void; children: ReactNode }) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
        window.history.pushState(null, "", href);
        wire.serve();
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock("@/components/communities/CommunitySearchResults", () => ({
  CommunitySearchResults: ({ q, chain, page, onPageChange }: { q: string; chain: string | null; page: number; onPageChange?: (page: number) => void }) => (
    <div>
      <p data-testid="found">{JSON.stringify([q, chain, page])}</p>
      {onPageChange !== undefined && <button type="button" onClick={() => onPageChange(page + 1)}>NEXT</button>}
    </div>
  ),
}));

const { GroupListSearch } = await import("@/components/communities/GroupListSearch");

const ADDRESS = "cosmosvaloper1madeupmadeupmadeupmadeupmadeupmadeupmade";
const OTHER = `0x${"ab".repeat(20)}`;
const PATHS: GroupListPath[] = ["/communities", "/explore", "/explore/validator-communities", "/explore/creators"];

/** The server's page: everything it knows comes from the URL. */
function Page({ path }: { path: GroupListPath }) {
  const [, again] = useState(0);
  wire.serve = () => again((n) => n + 1);
  const params = new URLSearchParams(window.location.search);
  const keys = groupListKeys(path);
  const q = readGroupSearch(params.get(keys.q) ?? undefined);
  return (
    <GroupListSearch
      path={path} kind={null} hallsListing={false} mineOnly={params.get("mine") === "1"} lede={null} empty={null}
      chain={readGroupChain(params.get(keys.chain) ?? undefined)} q={q} page={readGroupPage(params.get(keys.page) ?? undefined)}
    >
      {q === "" && <p>the whole list</p>}
    </GroupListSearch>
  );
}

const url = () => window.location.pathname + window.location.search;
const box = () => screen.getByRole<HTMLInputElement>("searchbox");
const found = () => {
  const shown = screen.queryByTestId("found");
  return shown === null ? "the whole list" : (JSON.parse(shown.textContent ?? "") as unknown);
};
function open(path: GroupListPath, query = "") {
  window.history.replaceState(null, "", path + query);
  return render(<Page path={path} />);
}
function search(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  // Taken over: the plain form would put the text into the URL.
  expect(fireEvent.submit(box().closest("form")!)).toBe(false);
}

/** The page that was asked for last is there now. */
function answer() {
  const href = wire.slow?.href ?? "";
  wire.slow = null;
  if (href === "") return;
  window.history.pushState(null, "", href);
  act(() => wire.serve());
}

beforeEach(() => {
  wire.pushed = [];
  wire.slow = null;
});
afterEach(cleanup);

describe.each(PATHS)("%s", (path) => {
  const { q: key, chain } = groupListKeys(path);

  it("a whole address is searched and stays in the box, not in the URL; a reload forgets it", () => {
    const { unmount } = open(path);
    search(`${ADDRESS} `);
    expect([box().value, found(), url()]).toEqual([ADDRESS, [ADDRESS, null, 1], path]);
    expect(wire.pushed).toEqual([path]);

    search(ADDRESS.slice(0, 20));
    expect([box().value, found(), url()]).toEqual([ADDRESS.slice(0, 20), [ADDRESS.slice(0, 20), null, 1], path]);

    unmount();
    open(path, window.location.search);
    expect([box().value, found()]).toEqual(["", "the whole list"]);
  });

  it("stays while a chain is picked, and goes with CLEAR FILTERS", () => {
    open(path);
    search(ADDRESS);
    fireEvent.change(screen.getByRole("combobox", { name: "CHAIN" }), { target: { value: "cosmos" } });
    expect([box().value, found(), url()]).toEqual([ADDRESS, [ADDRESS, "cosmos", 1], `${path}?${chain}=cosmos`]);
    fireEvent.click(screen.getByRole("link", { name: "CLEAR FILTERS" }));
    expect([box().value, found(), url()]).toEqual(["", "the whole list", path]);
    expect(box()).toHaveFocus();

    // Also where the URL has nothing to clear.
    search(ADDRESS);
    fireEvent.click(screen.getByRole("link", { name: "CLEAR FILTERS" }));
    expect([box().value, found(), url()]).toEqual(["", "the whole list", path]);
  });

  it("an old link moves it into the box and out of the URL, with no step for Back", () => {
    const steps = window.history.length;
    open(path, `?${chain}=cosmos&${key}=${ADDRESS}`);
    expect([box().value, found(), url()]).toEqual([ADDRESS, [ADDRESS, "cosmos", 1], `${path}?${chain}=cosmos`]);
    expect([window.history.length, wire.pushed]).toEqual([steps, []]);
    fireEvent.click(screen.getByRole("button", { name: "NEXT" }));
    expect([found(), url()]).toEqual([[ADDRESS, "cosmos", 2], `${path}?${chain}=cosmos`]);
  });

  it.each([OTHER, ADDRESS.slice(0, 20), "Iron works", ""])("after an old link the next search counts: %s", (next) => {
    open(path, `?${key}=${ADDRESS}`);
    search(next);
    expect(box().value).toBe(next);
    expect(found()).toEqual(next === "" ? "the whole list" : [next, null, 1]);
    expect(url()).toBe(next === "Iron works" ? `${path}?${key}=Iron%20works` : path);
  });

  it("no link of the list holds it; after CLEAR FILTERS a piece of it is a word like any other", () => {
    expect(groupListHref(path, { q: ADDRESS, page: 2 })).toBe(`${path}?${groupListKeys(path).page}=2`);
    open(path);
    search(ADDRESS);
    fireEvent.click(screen.getByRole("link", { name: "CLEAR FILTERS" }));
    search("cosmos");
    expect([found(), url()]).toEqual([["cosmos", null, 1], `${path}?${key}=cosmos`]);
  });

  it("sent while a name's page is still on its way, an address counts; and the other way round", () => {
    open(path);
    wire.slow = { href: "" };
    search("Iron works");
    search(ADDRESS);
    expect([box().value, found()]).toEqual([ADDRESS, [ADDRESS, null, 1]]);
    answer();
    expect([box().value, found(), url()]).toEqual([ADDRESS, [ADDRESS, null, 1], path]);

    wire.slow = { href: "" };
    fireEvent.change(screen.getByRole("combobox", { name: "CHAIN" }), { target: { value: "cosmos" } });
    search("Iron works");
    answer();
    expect([box().value, found(), url()]).toEqual(["Iron works", ["Iron works", "cosmos", 1], `${path}?${chain}=cosmos&${key}=Iron%20works`]);
  });

  it("a search counts at once, also when its page never comes", () => {
    open(path);
    wire.slow = { href: "" };
    for (const text of [ADDRESS, "Iron works", ADDRESS, ADDRESS.slice(0, 20), "Steel", OTHER, "Iron works"]) {
      search(text);
      expect([box().value, found()]).toEqual([text, [text, null, 1]]);
    }
    // With the chain picked beside it; its results' own pages turn here.
    fireEvent.change(screen.getByRole("combobox", { name: "CHAIN" }), { target: { value: "cosmos" } });
    expect(found()).toEqual(["Iron works", "cosmos", 1]);
    fireEvent.click(screen.getByRole("button", { name: "NEXT" }));
    expect(found()).toEqual(["Iron works", "cosmos", 2]);
    expect(url()).toBe(path);

    // The page came after all: from here on its URL says everything.
    answer();
    expect([box().value, found(), url()]).toEqual(["Iron works", ["Iron works", "cosmos", 1], `${path}?${chain}=cosmos&${key}=Iron%20works`]);
    expect(screen.queryByRole("button", { name: "NEXT" })).toBeNull();

    // Another chain for the same name counts at once too.
    wire.slow = { href: "" };
    fireEvent.change(screen.getByRole("combobox", { name: "CHAIN" }), { target: { value: "" } });
    expect(found()).toEqual(["Iron works", null, 1]);
    // The whole list is the server's: the results stay until it is there.
    search("");
    expect(screen.getByTestId("found")).toBeInTheDocument();
    answer();
    expect([box().value, found(), url()]).toEqual(["", "the whole list", path]);
  });

  it("the same name sent again keeps its page's links", () => {
    open(path, `?${key}=Steel&${groupListKeys(path).page}=3`);
    expect(found()).toEqual(["Steel", null, 3]);
    search("Steel");
    expect([found(), url()]).toEqual([["Steel", null, 1], `${path}?${key}=Steel`]);
    expect(screen.queryByRole("button", { name: "NEXT" })).toBeNull();
  });

  it("a name is in the URL, and survives a reload and Back", () => {
    const { unmount } = open(path, `?${chain}=cosmos&page=1`);
    search("  Iron works ");
    const named = `${path}?${chain}=cosmos&${key}=Iron%20works`;
    expect([box().value, found(), url()]).toEqual(["Iron works", ["Iron works", "cosmos", 1], named]);
    expect(screen.queryByRole("button", { name: "NEXT" })).toBeNull();
    unmount();
    open(path, window.location.search);
    expect([box().value, found()]).toEqual(["Iron works", ["Iron works", "cosmos", 1]]);

    search(ADDRESS);
    expect([found(), url()]).toEqual([[ADDRESS, "cosmos", 1], `${path}?${chain}=cosmos`]);
    act(() => {
      window.history.replaceState(null, "", named);
      wire.serve();
    });
    expect([box().value, found()]).toEqual(["Iron works", ["Iron works", "cosmos", 1]]);
  });
});

it("My communities keeps its scope", () => {
  open("/communities", "?mine=1");
  search(ADDRESS);
  expect([found(), url()]).toEqual([[ADDRESS, null, 1], "/communities?mine=1"]);
  search("Iron works");
  expect(url()).toBe("/communities?mine=1&q=Iron%20works");
});

it("a held search turns its own pages, and a new one starts at the first", () => {
  open("/communities");
  search(ADDRESS);
  fireEvent.click(screen.getByRole("button", { name: "NEXT" }));
  expect([found(), url()]).toEqual([[ADDRESS, null, 2], "/communities"]);
  search(ADDRESS.slice(0, 10));
  expect(found()).toEqual([ADDRESS.slice(0, 10), null, 1]);
  // A piece of it too: its pages can't be links either.
  fireEvent.click(screen.getByRole("button", { name: "NEXT" }));
  expect(found()).toEqual([ADDRESS.slice(0, 10), null, 2]);
});
