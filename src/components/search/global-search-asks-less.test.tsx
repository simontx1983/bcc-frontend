/**
 * How often the header search asks the server: one request per pause of
 * 300 ms in typing, and the trending list at most once in five minutes, also
 * when the box was closed in between.
 *
 * Fake timers, a QueryClient with the app's own defaults, and the real
 * useSearchTerm, useGlobalSearch and useTrendingSearches; only the requests,
 * the router and the session are replaced.
 */

import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ suggestions: vi.fn(), trending: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));
vi.mock("@/lib/api/cards-search-endpoints", () => ({
  getSearchSuggestions: api.suggestions,
  getTrendingSearches: api.trending,
}));

const { createQueryClient } = await import("@/app/providers");
const { GlobalSearch } = await import("@/components/search/GlobalSearch");
const { useTrendingSearches } = await import("@/hooks/useTrendingSearches");

const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const asked = () => api.suggestions.mock.calls.map((call) => (call[0] as { q: string }).q);

beforeEach(() => {
  vi.useFakeTimers();
  api.suggestions.mockReset().mockResolvedValue({ items: [], incomplete: false });
  api.trending.mockReset().mockResolvedValue({ results: [], categories: [] });
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the header search box", () => {
  function box() {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <GlobalSearch />
      </QueryClientProvider>,
    );
    const input = screen.getByRole("combobox", { name: "Search BCC" });
    fireEvent.focus(input);
    return (value: string) => fireEvent.change(input, { target: { value } });
  }

  it("asks 300 ms after the last letter, not earlier", async () => {
    const type = box();
    type("cosmos");
    await pass(299);
    expect(asked()).toEqual([]);
    await pass(1);
    expect(asked()).toEqual(["cosmos"]);
  });

  it("asks once for a word typed at 250 ms a letter, and again after a real pause", async () => {
    const type = box();
    for (const text of ["co", "cos", "cosm", "cosmo", "cosmos"]) {
      type(text);
      await pass(250);
    }
    expect(asked()).toEqual([]);
    await pass(50);
    expect(asked()).toEqual(["cosmos"]);
    await pass(400);
    type("cosmos hub");
    await pass(300);
    expect(asked()).toEqual(["cosmos", "cosmos hub"]);
  });
});

describe("the trending list", () => {
  it("is asked for once in five minutes, however often it is shown", async () => {
    const client = createQueryClient();
    const show = async () => {
      const { unmount } = renderHook(() => useTrendingSearches(), {
        wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
      });
      await pass(0);
      unmount();
    };
    await show();
    expect(api.trending).toHaveBeenCalledTimes(1);
    // Longer than the two minutes the app keeps an answer nobody uses.
    await pass(4 * 60_000);
    await show();
    expect(api.trending).toHaveBeenCalledTimes(1);
    await pass(61_000);
    await show();
    expect(api.trending).toHaveBeenCalledTimes(2);
  });
});
