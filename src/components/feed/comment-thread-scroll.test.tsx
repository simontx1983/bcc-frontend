/**
 * Following a long comment thread and going back lands where the reader was.
 * The scroll functions behind it are shared with the Messages page
 * (`lib/dom/scroll-ancestor`), so this holds them to what comments need.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const thread = vi.hoisted(() => ({ items: [] as unknown[] }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 1 } } }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/u/anvil",
}));
vi.mock("@/hooks/useComments", async (original) => ({
  ...(await original<object>()),
  useComments: () => ({
    isPending: false, isLoading: false, isError: false,
    isLoadingError: false, isRefetchError: false, isFetchNextPageError: false,
    error: null,
    data: { pages: [{ items: thread.items, pagination: { next_cursor: null, has_more: false } }] },
    hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn(), refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/useGiphyIntegration", () => ({ useGiphyIntegration: () => ({ data: undefined }) }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));
vi.mock("@/components/identity/AuthorBadge", () => ({ AuthorBadge: () => null }));

import { CommentDrawer } from "@/components/feed/CommentDrawer";

const comment = (id: number, parent: number | null) => ({
  id: `c${id}`,
  body: `comment body ${id}`,
  parent_id: parent === null ? null : `c${parent}`,
  posted_at: "2026-10-01T12:00:00Z",
  author: { id: 10 + id, handle: `a${id}`, display_name: `A${id}`, avatar_url: "" },
  stoke_count: 0, viewer_has_stoked: false, helpful_count: 0, viewer_has_marked: false,
  is_deleted: false, permissions: {}, mentions: [],
});

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  thread.items = Array.from({ length: 8 }, (_, i) => comment(i + 1, i === 0 ? null : i));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const drawer = (overflowY: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <main data-testid="column" style={{ overflowY: overflowY as "auto" }}>
        <CommentDrawer feedId="f1" isOpen />
      </main>
    </QueryClientProvider>,
  );
const goDeeper = () => fireEvent.click(screen.getAllByRole("button", { name: /^Follow the thread/ })[0] as HTMLElement);
const goBack = () => fireEvent.click(screen.getAllByRole("button", { name: /back/i })[0] as HTMLElement);

describe("going back from a comment thread", () => {
  it("returns to the reader's place in the column that scrolls", async () => {
    drawer("auto");
    const column = screen.getByTestId("column");
    column.scrollTop = 420;
    goDeeper();
    column.scrollTop = 35;
    goBack();
    await waitFor(() => expect(column.scrollTop).toBe(420));
  });

  it("returns to the reader's place when the whole window scrolls", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(window, "scrollY", "get").mockReturnValue(260);
    drawer("visible");
    goDeeper();
    goBack();
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ top: 260, behavior: "instant" }));
    expect(screen.getByTestId("column").scrollTop).toBe(0);
  });
});
