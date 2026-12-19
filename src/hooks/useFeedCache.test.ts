import { QueryClient } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

// Transitive module-load requirements only (the typed API client reads
// clientEnv at import; the feed hooks import next-auth/react). Nothing
// in this test executes either.
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));

import { patchFeedItem, removeFeedItem, snapshotFeed } from "@/hooks/useFeedCache";
import { COLD_START_QUERY_KEY } from "@/hooks/useColdStart";
import {
  FEED_ITEM_QUERY_KEY,
  HOT_FEED_PEEK_QUERY_KEY,
  HOT_FEED_QUERY_KEY,
  PAGE_FEED_QUERY_KEY_ROOT,
} from "@/hooks/useFeed";
import { GROUP_FEED_QUERY_KEY_ROOT } from "@/hooks/useGroupFeed";
import type {
  ColdStartResponse,
  FeedItem,
  FeedReactions,
  FeedResponse,
} from "@/lib/api/types";

/**
 * Regression pin for the group-stream patch gap (2026-08-06): Stoke's
 * optimistic path patched only the ["feed", …] namespace, so a Stoke
 * fired inside a community stream (["groups","feed", …]) recorded
 * server-side but stayed visually inert until refetch. patchFeedItem
 * must write — and snapshotFeed must capture — BOTH page namespaces,
 * mirroring the helpful-mark fix that landed first.
 */

const baseReactions = (): FeedReactions => ({
  kind_grammar: "social",
  counts: {},
  viewer_reaction: null,
  viewer_has_stoked: false,
  stoke_count: 3,
});

const stokedReactions = (): FeedReactions => ({
  kind_grammar: "social",
  counts: {},
  viewer_reaction: null,
  viewer_has_stoked: true,
  stoke_count: 4,
});

function makeItem(id: string): FeedItem {
  return {
    id,
    post_kind: "status",
    external_id: 100,
    posted_at: "2026-08-06T00:00:00Z",
    scope_tags: [],
    author: {
      user_id: 7,
      handle: "anvil",
      reputation_tier: "neutral",
      reputation_tier_label: "Neutral",
    },
    body: { text: "hello" },
    reactions: baseReactions(),
    comment_count: 0,
    permissions: {},
    links: { self: "/post/abc", author: "/u/anvil" },
  };
}

function makePage(itemIds: string[]): InfiniteData<FeedResponse> {
  return {
    pages: [
      {
        items: itemIds.map(makeItem),
        pagination: { next_cursor: null, has_more: false },
      },
    ],
    pageParams: [null],
  };
}

const GROUP_STREAM_KEY = [...GROUP_FEED_QUERY_KEY_ROOT, 42, "new"];

describe("patchFeedItem group-stream coverage", () => {
  it("patches the item inside a ['groups','feed'] infinite query", () => {
    const qc = new QueryClient();
    qc.setQueryData(GROUP_STREAM_KEY, makePage(["f1", "f2"]));

    patchFeedItem(qc, "f1", () => stokedReactions());

    const data = qc.getQueryData<InfiniteData<FeedResponse>>(GROUP_STREAM_KEY);
    const patched = data?.pages[0]?.items.find((item) => item.id === "f1");
    const untouched = data?.pages[0]?.items.find((item) => item.id === "f2");
    expect(patched?.reactions.viewer_has_stoked).toBe(true);
    expect(patched?.reactions.stoke_count).toBe(4);
    expect(untouched?.reactions.viewer_has_stoked).toBe(false);
  });

  it("patches and snapshots the validator page feed without its own root", () => {
    const qc = new QueryClient();
    const key = [...PAGE_FEED_QUERY_KEY_ROOT, 35];
    qc.setQueryData(key, makePage(["f1"]));

    const context = snapshotFeed(qc, "f1");
    patchFeedItem(qc, "f1", () => stokedReactions());

    const data = qc.getQueryData<InfiniteData<FeedResponse>>(key);
    expect(data?.pages[0]?.items[0]?.reactions.viewer_has_stoked).toBe(true);
    expect(context.snapshots.map((snapshot) => snapshot.queryKey)).toContainEqual(key);
  });

  it("patches the ['feedItem', id] detail cache alongside the stream", () => {
    const qc = new QueryClient();
    qc.setQueryData(FEED_ITEM_QUERY_KEY("f1"), makeItem("f1"));

    patchFeedItem(qc, "f1", () => stokedReactions());

    const detail = qc.getQueryData<FeedItem>(FEED_ITEM_QUERY_KEY("f1"));
    expect(detail?.reactions.viewer_has_stoked).toBe(true);
  });

  it("snapshotFeed captures group-stream pages so an error can roll back", () => {
    const qc = new QueryClient();
    qc.setQueryData(GROUP_STREAM_KEY, makePage(["f1"]));

    const context = snapshotFeed(qc, "f1");

    expect(
      context.snapshots.some(
        (snapshot) => JSON.stringify(snapshot.queryKey) === JSON.stringify(GROUP_STREAM_KEY),
      ),
    ).toBe(true);
  });
});

/**
 * A feed root also matches the guest landing page's peek
 * (`["feed","hot","peek", n]`), a plain FeedResponse rather than a list in
 * pages, and it can still be cached after its visitor signs in. The
 * walkers step over it and leave it exactly as it is.
 */
describe("a cached entry under a feed root that is not a list in pages", () => {
  const PEEK_KEY = [...HOT_FEED_PEEK_QUERY_KEY, 3];

  function clientWithPeek(): { qc: QueryClient; peek: FeedResponse } {
    const qc = new QueryClient();
    const peek = makePage(["f1"]).pages[0] as FeedResponse;
    qc.setQueryData(PEEK_KEY, peek);
    qc.setQueryData(HOT_FEED_QUERY_KEY, makePage(["f1", "f2"]));
    return { qc, peek };
  }

  it("snapshotFeed skips it and still captures the Hot list", () => {
    const { qc } = clientWithPeek();

    const context = snapshotFeed(qc, "f1");

    expect(context.snapshots.map((snapshot) => snapshot.queryKey)).toEqual([HOT_FEED_QUERY_KEY]);
  });

  it("patchFeedItem leaves it as it is and patches the Hot list once", () => {
    const { qc, peek } = clientWithPeek();

    patchFeedItem(qc, "f1", (item) => ({
      ...item.reactions,
      stoke_count: (item.reactions.stoke_count ?? 0) + 1,
    }));

    const hot = qc.getQueryData<InfiniteData<FeedResponse>>(HOT_FEED_QUERY_KEY);
    expect(hot?.pages[0]?.items[0]?.reactions.stoke_count).toBe(4);
    expect(qc.getQueryData(PEEK_KEY)).toBe(peek);
  });

  it("removeFeedItem leaves it as it is and drops the post from the Hot list", () => {
    const { qc, peek } = clientWithPeek();

    removeFeedItem(qc, "f1");

    const hot = qc.getQueryData<InfiniteData<FeedResponse>>(HOT_FEED_QUERY_KEY);
    expect(hot?.pages[0]?.items.map((item) => item.id)).toEqual(["f2"]);
    expect(qc.getQueryData(PEEK_KEY)).toBe(peek);
  });
});

/**
 * The Discover panel's cold-start entry (`["feed","cold-start"]`) is the
 * other entry under `["feed"]` that is not a list in pages. Its
 * `hot_posts` render as full post cards, so the walkers patch them in
 * place and keep the rest of the entry as it is.
 */
describe("the Discover panel's cold-start entry", () => {
  function clientWithColdStart(): { qc: QueryClient; entry: ColdStartResponse } {
    const qc = new QueryClient();
    const entry: ColdStartResponse = {
      halls: [{ slug: "general", name: "General", chain_slug: null, member_count: 3 }],
      recent_operators: [],
      hot_posts: [makeItem("f1"), makeItem("f2")],
    };
    qc.setQueryData(COLD_START_QUERY_KEY, entry);
    return { qc, entry };
  }

  it("snapshotFeed captures it when one of its cards is the target, and only then", () => {
    const { qc } = clientWithColdStart();

    expect(snapshotFeed(qc, "f1").snapshots.map((snapshot) => snapshot.queryKey)).toEqual([
      COLD_START_QUERY_KEY,
    ]);
    expect(snapshotFeed(qc, "f9").snapshots).toEqual([]);
  });

  it("patchFeedItem patches the card and keeps the rest of the entry", () => {
    const { qc, entry } = clientWithColdStart();

    patchFeedItem(qc, "f1", () => stokedReactions());

    const after = qc.getQueryData<ColdStartResponse>(COLD_START_QUERY_KEY);
    expect(after?.hot_posts[0]?.reactions.viewer_has_stoked).toBe(true);
    expect(after?.hot_posts[1]).toBe(entry.hot_posts[1]);
    expect(after?.halls).toBe(entry.halls);
    expect(after?.recent_operators).toBe(entry.recent_operators);
    expect(Object.keys(after ?? {}).sort()).toEqual(["halls", "hot_posts", "recent_operators"]);
  });

  it("removeFeedItem drops the post from its cards; another post leaves it as it is", () => {
    const { qc, entry } = clientWithColdStart();

    removeFeedItem(qc, "f9");
    expect(qc.getQueryData(COLD_START_QUERY_KEY)).toBe(entry);

    removeFeedItem(qc, "f1");
    const after = qc.getQueryData<ColdStartResponse>(COLD_START_QUERY_KEY);
    expect(after?.hot_posts.map((item) => item.id)).toEqual(["f2"]);
    expect(after?.halls).toBe(entry.halls);
  });
});
