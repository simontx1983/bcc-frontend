/**
 * Post views while the switch is off (`POST_VIEW_COUNTS_ON`): a server that
 * already sends the figures changes nothing on screen, no view is sent, and
 * the privacy policy doesn't mention view counts.
 * Turning it on retires this file.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as Client from "@/lib/api/client";
import type { FeedItem } from "@/lib/api/types";

const bccFetch = vi.hoisted(() => vi.fn(async () => undefined));
const observed = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/client", async (importActual) => ({ ...(await importActual<typeof Client>()), bccFetch }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/post/feed_1",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { PostDetail } = await import("@/components/feed/PostDetail");
const { sendPostView } = await import("@/lib/api/post-view-endpoints");
const { POST_VIEW_COUNTS_ON } = await import("@/lib/legal/post-view-counts");
const { default: PrivacyPage } = await import("@/app/(main)/(app)/(info)/privacy/page");

/** The author's own, much-read post. */
const ITEM = {
  id: "feed_1",
  post_kind: "status",
  external_id: 100,
  posted_at: "2026-11-05T00:00:00Z",
  scope_tags: [],
  author: { user_id: 7, handle: "anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
  body: { text: "my own words" },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
  comment_count: 0,
  view_count: 1234,
  permissions: { can_view_analytics: { allowed: true, unlock_hint: null } },
  links: { self: "/post/feed_1", author: "/u/anvil" },
} as unknown as FeedItem;

const show = (ui: ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("post views, switched off", () => {
  it("is off", () => {
    expect(POST_VIEW_COUNTS_ON).toBe(false);
  });

  it.each([
    ["a card", () => <FeedItemCard item={ITEM} viewSource="feed" />],
    ["the author's own post page", () => <PostDetail item={ITEM} />],
  ])("%s shows no count and no stats, and watches nothing", (_place, ui) => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = observed;
        unobserve() {}
        disconnect() {}
      },
    );
    show(ui());
    expect(screen.getByText("my own words")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/1,234|views?\b|stats/i);
    expect(observed).not.toHaveBeenCalled();
  });

  it("a view that is reported anyway isn't sent", async () => {
    vi.useFakeTimers();
    sendPostView(1, "feed");
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(bccFetch).not.toHaveBeenCalled();
  });

  it("the privacy policy says nothing about view counts", () => {
    show(<PrivacyPage />);
    expect(screen.getByText(/information we collect/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/post view counts|view count/i);
  });
});
