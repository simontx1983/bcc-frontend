/**
 * A repost carries its original inside it, and a plain repost's card IS that
 * original. So what is pressed on the card, taken back after a failure, or
 * deleted has to reach the copy inside the repost too, in every cached list.
 */

import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 7 } } }),
  getSession: async () => null,
}));

import { FEED_ITEM_QUERY_KEY, FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import {
  FEED_PAGE_ROOTS,
  patchFeedItem,
  patchRepostState,
  removeFeedItem,
  restoreFeed,
  snapshotFeed,
  updateFeedItemInLists,
} from "@/hooks/useFeedCache";
import { USER_ACTIVITY_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import type { FeedItem, FeedResponse } from "@/lib/api/types";

const YES = { allowed: true, unlock_hint: null };
const NO = { allowed: false, unlock_hint: null };

function post(id: string, text: string, over: Partial<FeedItem> = {}): FeedItem {
  return {
    id,
    post_kind: "status",
    external_id: 1,
    posted_at: "2026-12-24T08:00:00Z",
    scope_tags: [],
    author: { user_id: 7, handle: "ada", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 2 },
    comment_count: 1,
    permissions: { can_repost: YES, can_quote: YES },
    links: { self: `/u/ada/post/${id}`, author: "/u/ada" },
    repost_of: null,
    repost_of_unavailable: false,
    repost_count: 2,
    quote_count: 1,
    viewer_has_reposted: false,
    ...over,
  };
}

const ROOT = post("feed_10", "The original.");
const PLAIN = post("feed_20", "", { repost_of: ROOT });
const QUOTE = post("feed_30", "Worth reading.", { repost_of: ROOT });
const OTHER = post("feed_40", "Unrelated.");

const FLOOR = [...FEED_QUERY_KEY_ROOT, "for_you"];
const WALL = [...USER_ACTIVITY_QUERY_KEY_ROOT, "ada"];
const inPages = (...items: FeedItem[]): InfiniteData<FeedResponse> => ({
  pages: [{ items, pagination: { next_cursor: null, has_more: false } }],
  pageParams: [null],
});

let qc: QueryClient;
const rows = (key: readonly unknown[]) => qc.getQueryData<InfiniteData<FeedResponse>>(key)?.pages[0]?.items ?? [];

beforeEach(() => {
  qc = new QueryClient();
  qc.setQueryData(FLOOR, inPages(ROOT, PLAIN, QUOTE, OTHER));
  qc.setQueryData(WALL, inPages(PLAIN));
});

describe("a Stoke on the original, pressed on a repost's card", () => {
  const stoked = (item: FeedItem) => ({ ...item.reactions, viewer_has_stoked: true, stoke_count: 3 });

  it("shows on every copy, and goes again when it failed", () => {
    const before = snapshotFeed(qc, "feed_10");
    patchFeedItem(qc, "feed_10", stoked);
    expect(rows(FLOOR)[0]?.reactions.stoke_count).toBe(3);
    expect(rows(FLOOR)[1]?.repost_of?.reactions.stoke_count).toBe(3);
    // A list that holds the original only inside the repost.
    expect(rows(WALL)[0]?.repost_of?.reactions.viewer_has_stoked).toBe(true);
    // Not the repost's own.
    expect(rows(WALL)[0]?.reactions.stoke_count).toBe(2);
    expect(rows(FLOOR)[3]).toBe(OTHER);

    restoreFeed(qc, before);
    expect(rows(FLOOR)).toEqual([ROOT, PLAIN, QUOTE, OTHER]);
    expect(rows(WALL)).toEqual([PLAIN]);
  });

  it("the comment count reaches it as well", () => {
    updateFeedItemInLists(qc, FEED_PAGE_ROOTS, "feed_10", (item) => ({ ...item, comment_count: 5 }));
    expect(rows(WALL)[0]?.repost_of?.comment_count).toBe(5);
  });
});

describe("the server's answer to a repost", () => {
  it("goes into the original, its reposts and the copies they carry, and nowhere else", () => {
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_30"), QUOTE);
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_40"), OTHER);
    const figures = { repost_count: 3, quote_count: null, viewer_has_reposted: true };
    patchRepostState(qc, { root_feed_id: "feed_10", ...figures });

    const [root, plain, quote, other] = rows(FLOOR);
    for (const copy of [root, plain, plain?.repost_of, quote, quote?.repost_of]) expect(copy).toMatchObject(figures);
    expect(other).toBe(OTHER);
    expect(rows(WALL)[0]?.repost_of).toMatchObject(figures);
    expect(qc.getQueryData<FeedItem>(FEED_ITEM_QUERY_KEY("feed_30"))?.repost_of).toMatchObject(figures);
    expect(qc.getQueryData(FEED_ITEM_QUERY_KEY("feed_40"))).toBe(OTHER);
  });
});

describe("deleting the original", () => {
  it("takes its plain reposts along, and leaves a quote's words without it", () => {
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_30"), QUOTE);
    removeFeedItem(qc, "feed_10");
    expect(rows(WALL)).toEqual([]);
    const [quote, other, ...rest] = rows(FLOOR);
    expect(rest).toEqual([]);
    expect(other).toEqual(OTHER);
    const gone = {
      body: { text: "Worth reading." },
      repost_of: null,
      repost_of_unavailable: true,
      repost_count: null,
      quote_count: null,
      viewer_has_reposted: false,
      permissions: { can_repost: NO, can_quote: NO },
    };
    expect(quote).toMatchObject(gone);
    expect(qc.getQueryData(FEED_ITEM_QUERY_KEY("feed_30"))).toMatchObject(gone);
  });

  it("deleting a repost leaves its original", () => {
    removeFeedItem(qc, "feed_20");
    expect(rows(FLOOR)).toEqual([ROOT, QUOTE, OTHER]);
  });
});
