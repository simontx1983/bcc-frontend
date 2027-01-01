/**
 * Tabbing on from the header search closes its panel.
 *
 * The panel lies over the page. It used to stay open after focus had moved
 * on, on top of the very control that had focus. It closes when focus goes
 * to something outside the search, and only then: moving between the box, the
 * scope and the panel's own buttons keeps it, and so does leaving the window.
 *
 * Harness as in global-search-escape-b12.test.tsx.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SearchSuggestion } from "@/lib/api/types";

const hoisted = vi.hoisted(() => ({
  push: vi.fn(),
  getSearchSuggestions: vi.fn(),
  getTrendingSearches: vi.fn(async () => ({ results: [], categories: [] })),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: hoisted.push, replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("@/lib/api/cards-search-endpoints", () => ({
  getSearchSuggestions: (...args: unknown[]) => hoisted.getSearchSuggestions(...(args as [])),
  getTrendingSearches: (...args: unknown[]) => hoisted.getTrendingSearches(...(args as [])),
}));

import { GlobalSearch } from "@/components/search/GlobalSearch";

const NODE: SearchSuggestion = {
  id: 7,
  name: "Blacksmith Node",
  handle: "blacksmith-node",
  card_kind: "validator",
  reputation_tier: "trusted",
  reputation_tier_label: "Trusted",
  trust_score: 80,
  is_verified: true,
  is_claim_verified: false,
  href: "/v/blacksmith-node",
};

function renderSearch() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GlobalSearch />
      <button type="button">Next on the page</button>
    </QueryClientProvider>,
  );
  return screen.getByRole("combobox", { name: "Search BCC" }) as HTMLInputElement;
}

const listbox = () => screen.queryByRole("listbox", { name: "Suggestions" });
const beforeTyping = () => screen.queryByText("PAGES BY TRUST SCORE");
const focus = (el: HTMLElement) => act(() => el.focus());
const nextOnPage = () => screen.getByRole("button", { name: "Next on the page" });

async function openWithRows(input: HTMLInputElement) {
  focus(input);
  fireEvent.change(input, { target: { value: "cosmos" } });
  await waitFor(() => expect(listbox()).not.toBeNull());
}

beforeEach(() => {
  // jsdom has none; a row the arrow keys reach is scrolled into view.
  Element.prototype.scrollIntoView = () => {};
  hoisted.push.mockReset();
  hoisted.getSearchSuggestions.mockReset();
  hoisted.getSearchSuggestions.mockResolvedValue({ items: [NODE] });
  window.localStorage.clear();
});
afterEach(cleanup);

describe("focus leaving the header search", () => {
  it("closes the results, keeps the words typed, and leaves focus where it went", async () => {
    const input = renderSearch();
    await openWithRows(input);

    focus(nextOnPage());

    expect(listbox()).toBeNull();
    expect(input.value).toBe("cosmos");
    expect(document.activeElement).toBe(nextOnPage());
  });

  it("closes the panel shown before typing", () => {
    const input = renderSearch();
    focus(input);
    expect(beforeTyping()).not.toBeNull();

    focus(nextOnPage());

    expect(beforeTyping()).toBeNull();
  });

  it("closes it from the panel's own last button as well", async () => {
    const input = renderSearch();
    await openWithRows(input);
    focus(screen.getByRole("button", { name: /^VIEW ALL RESULTS/ }));
    expect(listbox()).not.toBeNull();

    focus(nextOnPage());

    expect(listbox()).toBeNull();
  });

  it("moving to the scope and back keeps it open", async () => {
    const input = renderSearch();
    await openWithRows(input);

    focus(screen.getByRole("combobox", { name: "Search scope" }));
    expect(listbox()).not.toBeNull();
    focus(input);
    expect(listbox()).not.toBeNull();
  });

  it("another window taking focus keeps it open", async () => {
    const input = renderSearch();
    await openWithRows(input);

    act(() => input.blur());

    expect(listbox()).not.toBeNull();
  });

  it("coming back opens it again, with no row picked", async () => {
    const input = renderSearch();
    await openWithRows(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBeTruthy();
    focus(nextOnPage());

    focus(input);

    await waitFor(() => expect(listbox()).not.toBeNull());
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
  });
});
