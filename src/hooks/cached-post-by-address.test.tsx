/**
 * Opening a post shows it at once when a list the reader came from already
 * holds it. That look-up goes through everything remembered, so it also
 * meets notifications, members, communities and half-loaded entries. None
 * of those is a post, and none of them may stop the page from opening.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem, NotificationItem, NotificationsListResponse } from "@/lib/api/types";

const SELF = "/u/ada/post/abcdefgh";
const server = vi.hoisted(() => ({ getNotifications: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => SELF,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));
vi.mock("@/components/feed/PostRailRegistrar", () => ({ PostRailRegistrar: () => null }));
vi.mock("@/lib/api/notifications-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getNotifications: server.getNotifications,
}));

const { useCachedFeedItemByPath } = await import("@/hooks/useCachedFeedItemByPath");
const { FEED_ITEM_QUERY_KEY, FEED_QUERY_KEY_ROOT } = await import("@/hooks/useFeed");
const { patchFeedItem, removeFeedItem, snapshotFeed } = await import("@/hooks/useFeedCache");
const { NOTIFICATIONS_QUERY_KEY, useNotifications } = await import("@/hooks/useNotifications");
const { default: ShortcodeLoading } = await import("@/app/(main)/(detail)/u/[handle]/post/[shortcode]/loading");
const { default: IdLoading } = await import("@/app/(main)/(detail)/post/[id]/loading");

/** The rows as NotificationViewService builds them: a `link`, and no `links`. */
const notifications = (): NotificationsListResponse => ({
  items: (["bcc_comment_received", "bcc_mention"] as const).map(
    (type, i): NotificationItem => ({
      id: 41 + i,
      type,
      message: type === "bcc_mention" ? "@grace mentioned you in a post" : "@grace commented on your post",
      created_at: "2026-12-24T09:00:00Z",
      read: false,
      actor: { id: 8, handle: "grace", display_name: "Grace", avatar_url: "" },
      link: SELF,
      target_available: true,
    }),
  ),
  pagination: { has_more: false, next_cursor: null },
});

const post = (self = SELF): FeedItem => ({
  id: "feed_9",
  post_kind: "status",
  external_id: 9,
  posted_at: "2026-12-24T08:00:00Z",
  scope_tags: [],
  author: { user_id: 7, handle: "ada", display_name: "Ada", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
  body: { text: "A status." },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
  comment_count: 0,
  permissions: {},
  links: { self, author: "/u/ada" },
});

const inPages = (...pages: unknown[]) => ({ pages, pageParams: pages.map(() => null) });
const page = (...items: unknown[]) => ({ items, pagination: { next_cursor: null, has_more: false } });

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);
const found = () => renderHook(() => useCachedFeedItemByPath(), { wrapper }).result.current;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server.getNotifications.mockReset().mockResolvedValue(notifications());
});
afterEach(cleanup);

describe("tapping a notification about a post", () => {
  const openTheBell = async () => {
    const bell = renderHook(() => useNotifications({ enabled: true }), { wrapper });
    await waitFor(() => expect(bell.result.current.data?.pages[0]?.items).toHaveLength(2));
    bell.unmount();
    expect(qc.getQueryData(NOTIFICATIONS_QUERY_KEY)).toBeDefined();
  };

  it.each([["the shortcode address", ShortcodeLoading], ["the id address", IdLoading]])(
    "shows that the post is loading, on %s",
    async (_name, Loading) => {
      await openTheBell();
      render(<Loading />, { wrapper });
      expect(screen.getByLabelText("Loading post")).toBeInTheDocument();
    },
  );

  it.each([["the shortcode address", ShortcodeLoading], ["the id address", IdLoading]])(
    "shows the post at once when a feed read later holds it, on %s",
    async (_name, Loading) => {
      await openTheBell();
      qc.setQueryData([...FEED_QUERY_KEY_ROOT, "all"], inPages(page(post())));
      render(<Loading />, { wrapper });
      expect(screen.getByText("A status.")).toBeInTheDocument();
      expect(screen.queryByLabelText("Loading post")).toBeNull();
    },
  );
});

describe("what is remembered but isn't a post", () => {
  const lists: Array<[string, unknown]> = [
    ["a page without items", inPages({ pagination: {} })],
    ["a page whose items aren't a list", inPages({ items: { 0: post("/other") } })],
    ["an empty page", inPages(null)],
    ["a page that is only text", inPages("items")],
    ["a good page followed by one without items", inPages(page(post("/other")), { pagination: {} })],
    ["pages that aren't a list", { pages: { 0: page(post("/other")) } }],
    ["empty rows", inPages(page(null, undefined, "", 0))],
    ["rows without an address", inPages(page({ id: 1 }, { id: 2, links: null }, { id: 3, links: {} }, { id: 4, links: "self" }))],
  ];
  const single: Array<[string, unknown]> = [
    ["an entry with empty links", { id: 1, links: null }],
    ["an entry with links missing", { id: 1, links: undefined }],
    ["an entry whose links are text", { id: 1, links: SELF }],
    ["an entry whose links have no address", { id: 1, links: { author: "/u/ada" } }],
    ["an entry whose address isn't text", { id: 1, links: { self: 7 } }],
    ["nothing", null],
    ["plain text", SELF],
  ];

  it.each([...lists, ...single])("%s is passed over, and a post after it is still found", (_name, data) => {
    qc.setQueryData(["something"], data);
    expect(found()).toBeNull();
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_9"), post());
    expect(found()?.id).toBe("feed_9");
  });

  it("finds a post that comes after rows that aren't posts, in the same list", () => {
    qc.setQueryData(["mixed"], inPages(page(null, ...notifications().items), page(post("/other"), post())));
    expect(found()?.links.self).toBe(SELF);
  });

  it("finds the original inside a repost, in a list or on its own page", () => {
    const repost = { ...post("/u/bo/post/rrrrrrrr"), id: "feed_12", repost_of: post() };
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_12"), repost);
    expect(found()?.id).toBe("feed_9");
    qc.clear();
    qc.setQueryData([...FEED_QUERY_KEY_ROOT, "all"], inPages(page(repost)));
    expect(found()?.id).toBe("feed_9");
  });

  it("doesn't take a post with another address", () => {
    qc.setQueryData([...FEED_QUERY_KEY_ROOT, "all"], inPages(page(post("/u/ada/post/zzzzzzzz"))));
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_8"), post("/u/ada/post/yyyyyyyy"));
    expect(found()).toBeNull();
  });

  // The feed's own readers and writers share the check for a list in pages.
  it.each(lists.slice(0, 6))("%s under the feed doesn't stop a Stoke or a delete", (_name, data) => {
    qc.setQueryData([...FEED_QUERY_KEY_ROOT, "odd"], data);
    qc.setQueryData([...FEED_QUERY_KEY_ROOT, "all"], inPages(page(post())));
    expect(() => snapshotFeed(qc, "feed_9")).not.toThrow();
    patchFeedItem(qc, "feed_9", (item) => ({ ...item.reactions, stoke_count: 1 }));
    expect(found()?.reactions.stoke_count).toBe(1);
    removeFeedItem(qc, "feed_9");
    expect(found()).toBeNull();
    expect(qc.getQueryData([...FEED_QUERY_KEY_ROOT, "odd"])).toEqual(data);
  });
});
