/**
 * The "Verified Operator" tick in search. It stands beside a page whose
 * verified operator or creator claimed it (`is_claim_verified`), and beside
 * nothing else. `is_verified` is the owner's email check: it never brings
 * the tick (contract, `GET /cards/search`).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ProjectSearchResult, SearchSuggestion } from "@/lib/api/types";

const api = vi.hoisted(() => ({ getSearchSuggestions: vi.fn(), getTrendingSearches: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/lib/api/cards-search-endpoints", () => api);

import { GlobalSearch } from "@/components/search/GlobalSearch";
import { ProjectRow } from "@/components/search/SearchResultsTab";

const suggestion = (id: number, name: string, claimed: boolean): SearchSuggestion => ({
  id,
  name,
  handle: name.toLowerCase().replace(" ", "-"),
  card_kind: "validator",
  reputation_tier: "neutral",
  reputation_tier_label: "Neutral",
  trust_score: 50,
  is_verified: true,
  is_claim_verified: claimed,
  href: `/v/${name.toLowerCase().replace(" ", "-")}`,
});
const row = (claimed: boolean): ProjectSearchResult => ({
  page_id: 1,
  page_name: "Blacksmith Node",
  page_url: "/v/blacksmith-node",
  avatar_url: "",
  trust_score: null,
  tier: null,
  endorsements: 0,
  verified: true,
  is_claim_verified: claimed,
  followers: 0,
  category: null,
  category_slug: null,
});

beforeEach(() => {
  api.getSearchSuggestions.mockReset();
  api.getTrendingSearches.mockReset().mockResolvedValue({ results: [], categories: [] });
  window.localStorage.clear();
});
afterEach(cleanup);

describe("the tick of a claimed page", () => {
  it("in the search box: on the claimed page's row, not on the unclaimed one", async () => {
    api.getSearchSuggestions.mockResolvedValue({ items: [suggestion(1, "Blacksmith Node", true), suggestion(2, "Quiet Node", false)] });
    render(<QueryClientProvider client={new QueryClient()}><GlobalSearch /></QueryClientProvider>);
    const input = screen.getByRole("combobox", { name: "Search BCC" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "node" } });
    await waitFor(() => expect(document.querySelectorAll('[role="option"]')).toHaveLength(2));
    const [claimed, unclaimed] = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(within(claimed!).getByText("Blacksmith Node")).toBeInTheDocument();
    expect(within(claimed!).getByText("Verified Operator")).toBeInTheDocument();
    expect(within(unclaimed!).getByText("Quiet Node")).toBeInTheDocument();
    expect(within(unclaimed!).queryByText("Verified Operator")).toBeNull();
  });

  it("on the results page: with a claim, and not for a checked email alone", () => {
    render(<ProjectRow row={row(true)} />);
    expect(screen.getByRole("link", { name: /Blacksmith Node.*Verified Operator/ })).toBeInTheDocument();
    cleanup();
    render(<ProjectRow row={row(false)} />);
    expect(screen.queryByText("Verified Operator")).toBeNull();
  });
});
