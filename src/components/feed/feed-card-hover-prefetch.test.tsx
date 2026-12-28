/**
 * Hovering a feed card prefetches its post only once the pointer rests
 * there, and only as an AUTO prefetch.
 *
 * Before: every pointer-enter called `router.prefetch(href)`, which with no
 * kind is a FULL prefetch (Next 15.5, segment cache off): the whole post page
 * rendered on the server, its signed-in API read included, for every card
 * the pointer crossed while scrolling. An AUTO prefetch renders only down to
 * `post/[id]/loading.tsx`, which paints the post from the client cache, so a
 * click looks the same.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const router = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 7 } } }),
  getSession: async () => ({ user: { id: 7 } }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
// Not under test, and it pulls the reporting flow.
vi.mock("@/components/feed/PostOverflowMenu", () => ({ PostOverflowMenu: () => null }));
vi.mock("@/components/feed/HelpfulButton", () => ({
  CommentHelpfulButton: () => null,
  PostHelpfulButton: () => null,
}));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { HOVER_PREFETCH_DWELL_MS } = await import("@/hooks/useHoverPrefetch");

const ITEM = {
  id: "feed_1",
  post_kind: "status",
  external_id: 100,
  posted_at: "2026-11-05T00:00:00Z",
  scope_tags: [],
  author: {
    user_id: 7,
    handle: "anvil",
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
  },
  body: { text: "hello floor" },
  reactions: {
    kind_grammar: "social",
    counts: {},
    viewer_reaction: null,
    viewer_has_stoked: false,
    stoke_count: 0,
  },
  permissions: {},
  links: { self: "/post/feed_1", author: "/u/anvil" },
} as unknown as FeedItem;

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={qc}>
      <FeedItemCard item={ITEM} />
    </QueryClientProvider>,
  );
  const card = view.container.querySelector("article");
  if (card === null) throw new Error("no card");
  return { ...view, card };
}

async function wait(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  router.prefetch.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("feed card hover prefetch", () => {
  it("waits 150 ms, then asks for the post once, as an AUTO prefetch", async () => {
    expect(HOVER_PREFETCH_DWELL_MS).toBe(150);
    const { card } = renderCard();
    fireEvent.mouseEnter(card);
    await wait(HOVER_PREFETCH_DWELL_MS - 1);
    expect(router.prefetch).not.toHaveBeenCalled();
    await wait(1);
    expect(router.prefetch).toHaveBeenCalledTimes(1);
    expect(router.prefetch).toHaveBeenCalledWith("/post/feed_1", { kind: PrefetchKind.AUTO });
  });

  it("never asks for a FULL prefetch, or one with no kind (which Next makes FULL)", async () => {
    const { card } = renderCard();
    fireEvent.mouseEnter(card);
    await wait(HOVER_PREFETCH_DWELL_MS);
    for (const call of router.prefetch.mock.calls) {
      const options = call[1] as { kind?: unknown } | undefined;
      expect(options?.kind).toBe("auto");
      expect(options?.kind).not.toBe(PrefetchKind.FULL);
    }
    expect(router.prefetch).toHaveBeenCalled();
  });

  it("a pointer that only crosses the card asks for nothing", async () => {
    const { card } = renderCard();
    fireEvent.mouseEnter(card);
    await wait(HOVER_PREFETCH_DWELL_MS - 50);
    fireEvent.mouseLeave(card);
    await wait(1_000);
    expect(router.prefetch).not.toHaveBeenCalled();
  });

  it("coming back starts the wait again", async () => {
    const { card } = renderCard();
    fireEvent.mouseEnter(card);
    await wait(100);
    fireEvent.mouseLeave(card);
    fireEvent.mouseEnter(card);
    await wait(HOVER_PREFETCH_DWELL_MS - 1);
    expect(router.prefetch).not.toHaveBeenCalled();
    await wait(1);
    expect(router.prefetch).toHaveBeenCalledTimes(1);
  });

  it("a second pointer-enter with no leave keeps one wait, which a leave still cancels", async () => {
    const { card } = renderCard();
    fireEvent.mouseEnter(card);
    await wait(100);
    fireEvent.mouseEnter(card);
    await wait(HOVER_PREFETCH_DWELL_MS);
    expect(router.prefetch).toHaveBeenCalledTimes(1);

    router.prefetch.mockClear();
    fireEvent.mouseEnter(card);
    fireEvent.mouseEnter(card);
    fireEvent.mouseLeave(card);
    await wait(1_000);
    expect(router.prefetch).not.toHaveBeenCalled();
  });

  it("a card that unmounts during the wait asks for nothing", async () => {
    const { card, unmount } = renderCard();
    fireEvent.mouseEnter(card);
    await wait(100);
    unmount();
    await wait(1_000);
    expect(router.prefetch).not.toHaveBeenCalled();
  });
});
