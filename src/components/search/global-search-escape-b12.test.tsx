/**
 * UI audit B-12: Escape in the header search keeps focus in the box.
 *
 * Escape used to close the list and blur the box, so focus fell to the
 * page and a keyboard user had to find their place again. A combobox
 * keeps focus on Escape:
 * - with the list open, Escape closes it and focus stays in the box;
 * - from a control inside the open panel (a recent search), focus comes
 *   back to the box, and that focus doesn't reopen the list;
 * - with the list closed, a second Escape empties the box and leaves it
 *   closed;
 * - with focus elsewhere on the page, Escape closes the list and leaves
 *   focus where it is.
 *
 * Harness as in global-search-a11y-f264.test.tsx.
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
      <button type="button">Elsewhere</button>
      <GlobalSearch />
    </QueryClientProvider>,
  );
  return screen.getByRole("combobox", { name: "Search BCC" }) as HTMLInputElement;
}

const listbox = () => screen.queryByRole("listbox", { name: "Suggestions" });

/** Move focus as a keyboard would, letting React apply what it sets off. */
const focus = (el: HTMLElement) => act(() => el.focus());

async function openWithRows(input: HTMLInputElement) {
  focus(input);
  fireEvent.change(input, { target: { value: "cosmos" } });
  await waitFor(() => expect(listbox()).not.toBeNull());
}

beforeEach(() => {
  hoisted.push.mockReset();
  hoisted.getSearchSuggestions.mockReset();
  hoisted.getSearchSuggestions.mockResolvedValue({ items: [NODE] });
  window.localStorage.clear();
});
afterEach(cleanup);

describe("B-12 — Escape in the header search", () => {
  it("with the list open, closes it and keeps focus in the box", async () => {
    const input = renderSearch();
    await openWithRows(input);

    fireEvent.keyDown(input, { key: "Escape" });

    expect(listbox()).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("cosmos");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("a second Escape, with the list closed, empties the box and leaves it closed", async () => {
    const input = renderSearch();
    await openWithRows(input);

    fireEvent.keyDown(input, { key: "Escape" });
    const second = fireEvent.keyDown(input, { key: "Escape" });

    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
    // Handled: the search input's own clear would reopen the list.
    expect(second).toBe(false);
    // An empty, open box shows the pre-search panel (always headed
    // PAGES BY TRUST SCORE); it stays closed.
    expect(screen.queryByText("PAGES BY TRUST SCORE")).toBeNull();
    expect(listbox()).toBeNull();
  });

  it("Escape with the list closed and the box empty does nothing", () => {
    const input = renderSearch();
    focus(input);
    expect(screen.getByText("PAGES BY TRUST SCORE")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Escape" }); // closes the pre-search panel
    expect(screen.queryByText("PAGES BY TRUST SCORE")).toBeNull();
    const again = fireEvent.keyDown(input, { key: "Escape" });
    expect(again).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it("from a recent search inside the open panel, brings focus back to the box without reopening it", async () => {
    const input = renderSearch();
    // Save a recent search the way a viewer does: submit it.
    focus(input);
    fireEvent.change(input, { target: { value: "osmosis" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(hoisted.push).toHaveBeenCalledWith("/search?q=osmosis");
    focus(input);
    fireEvent.change(input, { target: { value: "" } });
    const recent = await screen.findByRole("button", { name: "osmosis" });
    focus(recent);
    expect(document.activeElement).toBe(recent);

    fireEvent.keyDown(recent, { key: "Escape" });

    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole("button", { name: "osmosis" })).toBeNull();
    expect(screen.queryByText("PAGES BY TRUST SCORE")).toBeNull();
  });

  it("with focus elsewhere on the page, closes the list and leaves focus there", async () => {
    const input = renderSearch();
    await openWithRows(input);
    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
    focus(elsewhere);

    fireEvent.keyDown(elsewhere, { key: "Escape" });

    expect(listbox()).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
  });

  it("focusing the box from the page still opens it", async () => {
    const input = renderSearch();
    await openWithRows(input);
    fireEvent.keyDown(input, { key: "Escape" });
    focus(screen.getByRole("button", { name: "Elsewhere" }));

    focus(input);

    await waitFor(() => expect(listbox()).not.toBeNull());
  });
});
