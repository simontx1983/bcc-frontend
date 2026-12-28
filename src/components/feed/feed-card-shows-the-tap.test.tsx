/**
 * A tap on a feed card shows the logo between pages at once, as a pressed
 * link does. The card opens its post with `router.push`, so on a phone
 * nothing at all happened until the server had answered.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const router = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }));
const path = vi.hoisted(() => ({ now: "/" }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 7 } } }),
  getSession: async () => ({ user: { id: 7 } }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => path.now,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/PostOverflowMenu", () => ({ PostOverflowMenu: () => <button>more</button> }));
vi.mock("@/components/feed/HelpfulButton", () => ({ CommentHelpfulButton: () => null, PostHelpfulButton: () => null }));

import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { NavigationProgress } from "@/components/preloader/NavigationProgress";

const post = (n: number) =>
  ({
    id: `feed_${n}`,
    post_kind: "status",
    external_id: n,
    posted_at: "2026-11-05T00:00:00Z",
    scope_tags: [],
    author: { user_id: 7, handle: "anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text: `hello ${n}` },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    permissions: {},
    links: { self: `/post/feed_${n}`, author: "/u/anvil" },
  }) as unknown as FeedItem;

const page = () => (
  <QueryClientProvider client={new QueryClient()}>
    <FeedItemCard item={post(1)} />
    <FeedItemCard item={post(2)} />
    <NavigationProgress />
  </QueryClientProvider>
);
let view: ReturnType<typeof render>;
const logo = () => document.querySelector(".bcc-nav-ring-wrap");
const opened = () => router.push.mock.calls.map(([href]) => href as string);

beforeEach(() => {
  vi.useFakeTimers();
  path.now = "/";
  view = render(page());
});
afterEach(() => {
  cleanup();
  router.push.mockReset();
  vi.useRealTimers();
});

describe("a tap on a feed card", () => {
  it("shows the logo at once, and it goes away when the post is there", () => {
    fireEvent.click(screen.getByText("hello 1"));
    expect(opened()).toEqual(["/post/feed_1"]);
    expect(logo()).not.toBeNull();
    path.now = "/post/feed_1";
    view.rerender(page());
    act(() => vi.advanceTimersByTime(500));
    expect(logo()).toBeNull();
  });

  it("the comment button does the same", () => {
    fireEvent.click(screen.getAllByTitle("Open comments, focus the composer")[0] as HTMLElement);
    expect(opened()).toEqual(["/post/feed_1?intent=comment"]);
    expect(logo()).not.toBeNull();
  });

  it("a second tap on another card: still one logo, for the second", () => {
    fireEvent.click(screen.getByText("hello 1"));
    fireEvent.click(screen.getByText("hello 2"));
    expect(opened()).toEqual(["/post/feed_1", "/post/feed_2"]);
    expect(document.querySelectorAll(".bcc-nav-ring-wrap")).toHaveLength(1);
  });

  it("the post that is already open: no logo", () => {
    path.now = "/post/feed_1";
    view.rerender(page());
    fireEvent.click(screen.getByText("hello 1"));
    expect(logo()).toBeNull();
  });

  it("what opens nothing shows nothing: another button on the card, or text that is being selected", () => {
    fireEvent.click(screen.getAllByRole("button", { name: "more" })[0] as HTMLElement);
    vi.spyOn(window, "getSelection").mockReturnValueOnce({ toString: () => "hel" } as Selection);
    fireEvent.click(screen.getByText("hello 1"));
    expect(opened()).toEqual([]);
    expect(logo()).toBeNull();
  });
});
