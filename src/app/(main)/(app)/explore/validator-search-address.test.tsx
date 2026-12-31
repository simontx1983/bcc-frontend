/**
 * Explore ▸ Validators: a searched text that holds a whole address is
 * searched and stays in the box, and never gets into the page's URL. Names
 * keep their shareable URL.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DirectoryFilters } from "@/hooks/useDirectory";

const wire = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  // Milliseconds until the page hears of a new URL. Next's own update is a
  // transition, so it isn't there in the same moment.
  delay: 5,
  lists: [] as Array<{ filters: DirectoryFilters; next: string; linkQuery: string | undefined }>,
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/explore/validators",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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
vi.mock("@/components/directory/DirectoryResults", () => ({
  DirectoryResults: ({ filters, pageHref, linkQuery }: { filters: DirectoryFilters; pageHref: (page: number) => string; linkQuery?: string }) => {
    wire.lists.push({ filters, next: pageHref(2), linkQuery });
    return null;
  },
}));

const { ValidatorDirectoryPage } = await import("@/app/(main)/(app)/explore/ValidatorDirectoryPage");

const ADDRESS = "cosmosvaloper1madeupmadeupmadeupmadeupmadeupmadeupmade";
const WALLET = `0x${"ab".repeat(20)}`;

const url = () => window.location.pathname + window.location.search;
const box = () => screen.getByRole<HTMLInputElement>("searchbox");
const list = () => wire.lists.at(-1);
const wait = (ms = 400) => act(() => vi.advanceTimersByTime(ms));
const real = window.history.replaceState.bind(window.history);
let written: string[] = [];

/** Another page's link, or this page's own: the URL changes without the box. */
function follow(href: string) {
  real(null, "", href);
  act(() => wire.listeners.forEach((read) => read()));
}

function open(href: string) {
  real(null, "", href);
  render(<ValidatorDirectoryPage />);
}

function search(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  wait();
}

beforeEach(() => {
  vi.useFakeTimers();
  written = [];
  wire.lists = [];
  Element.prototype.scrollTo = () => {};
  vi.spyOn(window.history, "replaceState").mockImplementation((state, unused, href) => {
    written.push(String(href));
    real(state, unused, href);
    window.setTimeout(() => wire.listeners.forEach((read) => read()), wire.delay);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("a whole address", () => {
  it.each([ADDRESS, WALLET, ` ${ADDRESS} `, `https://explorer.example/validators/${ADDRESS}`])("%j is searched and stays in the box, not in the URL", (text) => {
    open("/explore/validators?chain=cosmos");
    search(text);
    expect(box().value).toBe(text);
    expect(list()).toEqual({
      filters: expect.objectContaining({ q: text, chain: "cosmos" }),
      next: "/explore/validators?chain=cosmos&page=2",
      linkQuery: "",
    });
    expect(url()).toBe("/explore/validators?chain=cosmos");
    expect(written.join()).not.toMatch(/q=/);
  });

  it("stays while another filter changes, and goes with the ✕ and with CLEAR ALL", () => {
    open("/explore/validators");
    search(ADDRESS);
    fireEvent.change(screen.getByRole("combobox", { name: /chain/i }), { target: { value: "cosmos" } });
    wait();
    expect([box().value, list()?.filters.q, url()]).toEqual([ADDRESS, ADDRESS, "/explore/validators?chain=cosmos"]);

    fireEvent.click(screen.getByRole("button", { name: `Clear filter "${ADDRESS}"` }));
    wait();
    expect([box().value, list()?.filters.q, url()]).toEqual(["", "", "/explore/validators?chain=cosmos"]);

    search(ADDRESS);
    fireEvent.click(screen.getByRole("button", { name: "CLEAR ALL" }));
    wait();
    expect([box().value, list()?.filters.q, url()]).toEqual(["", "", "/explore/validators"]);
  });

  it("shortened letter by letter, no piece of it gets into the URL; a name after it does", () => {
    open("/explore/validators");
    search(ADDRESS);
    for (const length of [53, 40, 20, 6]) {
      search(ADDRESS.slice(0, length));
      expect([box().value, list()?.filters.q]).toEqual([ADDRESS.slice(0, length), ADDRESS.slice(0, length)]);
      expect([list()?.next, list()?.linkQuery]).toEqual(["/explore/validators?page=2", ""]);
    }
    expect(written.join()).not.toMatch(/q=/);

    search("Everstake");
    expect([box().value, list()?.filters.q, url()]).toEqual(["Everstake", "Everstake", "/explore/validators?q=Everstake"]);
    // The address is forgotten: a piece of it is a word like any other now.
    search("cosmos");
    expect(url()).toBe("/explore/validators?q=cosmos");
    search("");
    expect([box().value, list()?.filters.q, url()]).toEqual(["", "", "/explore/validators"]);
  });

  it("takes the place of a name, which leaves the URL", () => {
    open("/explore/validators?q=Everstake");
    search(ADDRESS);
    expect([box().value, list()?.filters.q, url()]).toEqual([ADDRESS, ADDRESS, "/explore/validators"]);
  });

  it("the box is never empty between an address and the next search", () => {
    wire.delay = 200;
    open("/explore/validators");
    search(ADDRESS);
    wait();
    fireEvent.change(box(), { target: { value: "Everstake" } });
    wait(310);
    expect(box().value).toBe("Everstake");
    wire.lists = [];
    wait();
    // Once the URL has the name, not even one render goes back to the address.
    expect(new Set(wire.lists.map(({ filters }) => filters.q))).toEqual(new Set(["Everstake"]));
    expect([box().value, url()]).toEqual(["Everstake", "/explore/validators?q=Everstake"]);
    wire.delay = 5;
  });

  it("from an old link moves into the box and out of the URL", () => {
    open(`/explore/validators?q=${ADDRESS}&chain=cosmos&page=2`);
    wait();
    expect([box().value, list()?.filters.q, url()]).toEqual([ADDRESS, ADDRESS, "/explore/validators?chain=cosmos"]);
    expect(list()?.filters.startPage).toBeUndefined();
  });

  it("a link to another list drops it, as it drops a name", () => {
    open("/explore/validators");
    search(ADDRESS);
    follow("/explore/validators?chain=solana");
    wait();
    expect([box().value, list()?.filters.q, list()?.filters.chain]).toEqual(["", "", "solana"]);
  });

  it("after a name took its place, a link to another list never asks for it again", () => {
    open("/explore/validators");
    search(ADDRESS);
    search("Everstake");
    wire.lists = [];
    follow("/explore/validators?chain=solana");
    wait();
    expect(wire.lists.map(({ filters }) => filters.q)).not.toContain(ADDRESS);
    expect([box().value, list()?.filters.q, list()?.filters.chain]).toEqual(["", "", "solana"]);
  });
});

describe("a name", () => {
  it("keeps its shareable URL", () => {
    open("/explore/validators");
    search("Ever stake");
    expect([box().value, list()?.filters.q, url()]).toEqual(["Ever stake", "Ever stake", "/explore/validators?q=Ever+stake"]);
    expect([list()?.next, list()?.linkQuery]).toEqual(["/explore/validators?q=Ever+stake&page=2", "Ever stake"]);
  });
});
