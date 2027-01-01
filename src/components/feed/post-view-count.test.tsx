/**
 * The public view count (contract §3.3 `view_count`).
 *
 * The server sends the key only when the figure may be shown (from ten
 * views); otherwise it is ABSENT, never 0 and never null. So:
 *
 *   - present → "N views", with the eye glyph, at the right of the action
 *     row, on the feed card and on the post's own page;
 *   - absent → nothing at all, and never a substituted zero;
 *   - a value the contract says never arrives (0, null, a negative, a
 *     fraction, a string) → nothing too, so a server regression can't
 *     publish "0 views";
 *   - one number format with the author's stats panel (`formatCount`),
 *     with a fixed locale so the server render and the browser agree.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";
import type * as PostViewCounts from "@/lib/legal/post-view-counts";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/legal/post-view-counts", async (importActual) => ({
  ...(await importActual<typeof PostViewCounts>()),
  POST_VIEW_COUNTS_ON: true,
}));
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

const { PostActionBar } = await import("@/components/feed/PostActionBar");
const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { PostDetail } = await import("@/components/feed/PostDetail");
const { formatCount } = await import("@/lib/format");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const BASE = {
  id: "feed_1",
  post_kind: "status",
  external_id: 100,
  posted_at: "2026-11-05T00:00:00Z",
  scope_tags: [],
  author: { user_id: 7, handle: "anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
  body: { text: "my own words" },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
  comment_count: 0,
  permissions: {},
  links: { self: "/post/feed_1", author: "/u/anvil" },
};

/** `viewCount` undefined → the key is left OUT, as the server does below the floor. */
function item(viewCount?: unknown): FeedItem {
  return (viewCount === undefined ? { ...BASE } : { ...BASE, view_count: viewCount }) as unknown as FeedItem;
}

function withQuery(node: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  return render(<QueryClientProvider client={qc}>{node}</QueryClientProvider>);
}

function bar(viewCount?: unknown, timestamp?: string) {
  const { container } = withQuery(
    <PostActionBar
      item={item(viewCount)}
      onComment={() => {}}
      {...(timestamp !== undefined ? { timestamp } : {})}
    />,
  );
  return container.querySelector("footer") as HTMLElement;
}

/** The count's element: the span holding the eye glyph's text, if any. */
const countIn = (root: HTMLElement) =>
  Array.from(root.querySelectorAll("span")).find((s) => /\bviews?\b/.test(s.textContent ?? "")) ?? null;

describe("on the action row", () => {
  it("a count the server sent → 'N views' with the eye glyph", () => {
    const footer = bar(12);
    const count = countIn(footer);
    expect(count).not.toBeNull();
    expect(count?.textContent).toBe("12 views");
    expect(count?.querySelector("svg[aria-hidden]")).not.toBeNull();
  });

  it("an absent key → nothing, and no zero in its place", () => {
    const footer = bar();
    expect(countIn(footer)).toBeNull();
    expect(footer.textContent ?? "").not.toMatch(/\bviews?\b/);
  });

  it.each([
    ["0", 0],
    ["null", null],
    ["a negative", -5],
    ["a fraction", 12.5],
    ["NaN", Number.NaN],
    ["a string", "12"],
  ])("%s (never sent by the contract) → nothing", (_label, value) => {
    const footer = bar(value);
    expect(countIn(footer)).toBeNull();
    expect(footer.textContent ?? "").not.toMatch(/\bviews?\b/);
  });

  it("the panel's number format: as written below 10,000, then compact and rounded down", () => {
    expect(countIn(bar(9_999))?.textContent).toBe("9,999 views");
    expect(countIn(bar(12_499))?.textContent).toBe("12.4k views");
    expect(countIn(bar(1_200_000))?.textContent).toBe("1.2M views");
  });

  it("one view reads in the singular (the server's floor makes it rare, not impossible to send)", () => {
    expect(countIn(bar(1))?.textContent).toBe("1 view");
  });

  it("with a timestamp: the count comes first, and only it takes the right-hand auto margin", () => {
    const footer = bar(12, "2026-11-05T00:00:00Z");
    const count = countIn(footer) as HTMLElement;
    const time = footer.querySelector("time") as HTMLElement;
    expect(count.compareDocumentPosition(time) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(count.className.split(" ")).toContain("ml-auto");
    expect(time.className.split(" ")).not.toContain("ml-auto");
  });

  it("without a count, the time keeps the right-hand auto margin", () => {
    const time = bar(undefined, "2026-11-05T00:00:00Z").querySelector("time") as HTMLElement;
    expect(time.className.split(" ")).toContain("ml-auto");
  });
});

describe("on the surfaces", () => {
  it("a feed card shows the count, and nothing when the key is absent", () => {
    const shown = withQuery(<FeedItemCard item={item(1_234)} />);
    expect(countIn(shown.container)?.textContent).toBe("1,234 views");
    cleanup();
    const hidden = withQuery(<FeedItemCard item={item()} />);
    expect(countIn(hidden.container)).toBeNull();
  });

  it("the post's own page shows the count, and nothing when the key is absent", () => {
    const shown = withQuery(<PostDetail item={item(1_234)} />);
    expect(countIn(shown.container)?.textContent).toBe("1,234 views");
    cleanup();
    const hidden = withQuery(<PostDetail item={item()} />);
    expect(countIn(hidden.container)).toBeNull();
  });
});

describe("formatCount", () => {
  it("formats with a fixed locale, never the runtime's, so the server render and the browser agree", () => {
    const spy = vi.spyOn(Number.prototype, "toLocaleString");
    try {
      formatCount(9_999);
      expect(spy).toHaveBeenCalledWith("en-US");
      expect(spy.mock.calls.every((args) => args[0] === "en-US")).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
});
