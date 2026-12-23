/**
 * Back from a post, Home opens on the tab the viewer left. The scroll
 * position means nothing without it (useScrollRestoration puts it back):
 * another tab holds other posts.
 *
 * Opening a post unmounts the feed, so each case unmounts and renders again
 * against the same QueryClient, as the app does.
 */

import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedResponse, FeedScope } from "@/lib/api/types";

const getFeed = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeed }));
vi.mock("@/components/feed/HighlightStrip", () => ({ HighlightStrip: () => null }));
vi.mock("@/components/feed/DiscoverPanel", () => ({ DiscoverPanel: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { id: string } }) => <p data-testid="row">{item.id}</p>,
}));

/** Two pages of two posts per tab, named after the tab. */
function page(scope: FeedScope, cursor: string | null | undefined): FeedResponse {
  const from = typeof cursor === "string" ? 2 : 0;
  return {
    items: [from, from + 1].map((n) => ({ id: `${scope}-${n}` })),
    pagination: { next_cursor: from === 0 ? "2" : null, has_more: from === 0 },
  } as unknown as FeedResponse;
}

let queryClient: QueryClient;
let Home: () => React.ReactElement;

const rows = () => screen.queryAllByTestId("row").map((row) => row.textContent);
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(async () => {
  vi.useFakeTimers();
  getFeed.mockReset();
  getFeed.mockImplementation(async (scope: FeedScope, params: { cursor?: string | null }) => page(scope, params.cursor));
  // The chosen tab lives as long as the page load, so each case gets its own.
  vi.resetModules();
  const { FeedView } = await import("@/components/feed/FeedView");
  const { createQueryClient } = await import("@/app/providers");
  queryClient = createQueryClient();
  Home = function Home() {
    return (
      <QueryClientProvider client={queryClient}>
        <FeedView isAuthenticated />
      </QueryClientProvider>
    );
  };
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.useRealTimers();
});

describe("Home after opening a post", () => {
  it("starts on For You", async () => {
    render(<Home />);
    await settle();
    expect(screen.getByRole("tab", { name: "For You" })).toHaveAttribute("aria-selected", "true");
    expect(rows()).toEqual(["for_you-0", "for_you-1"]);
  });

  it("opens on the tab the viewer left, with every page they had loaded", async () => {
    const home = render(<Home />);
    await settle();
    fireEvent.click(screen.getByRole("tab", { name: "Watching" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await settle();
    const loaded = ["following-0", "following-1", "following-2", "following-3"];
    expect(rows()).toEqual(loaded);

    home.unmount();
    render(<Home />);

    // At once: the scroll is put back one frame after the page appears.
    expect(screen.getByRole("tab", { name: "Watching" })).toHaveAttribute("aria-selected", "true");
    expect(rows()).toEqual(loaded);
  });
});
