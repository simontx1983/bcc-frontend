/**
 * An article on its own page: the whole text under the title, a summary only
 * when the server sends no text, and never a feed's summary left on screen
 * in place of the text the page was given.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const SELF = "/u/ada/post/abcdefgh";
const client = vi.hoisted(() => ({ read: vi.fn() }));
const posts = vi.hoisted(() => ({ updateBlog: vi.fn(async () => ({ id: 9 })), refresh: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn(), refresh: posts.refresh }),
  usePathname: () => SELF,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));
vi.mock("@/components/feed/PostRailRegistrar", () => ({ PostRailRegistrar: () => null }));
vi.mock("@/lib/api/posts-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  updateBlog: posts.updateBlog,
}));
vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock("@/lib/api/feed-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getFeedItemByIdAsClient: client.read,
}));

const { BlogComposer } = await import("@/components/blog/BlogComposer");
const { PostDetail } = await import("@/components/feed/PostDetail");
const { BlogExcerptBody } = await import("@/components/feed/FeedPostBody");
const { FEED_ITEM_QUERY_KEY, FEED_QUERY_KEY_ROOT } = await import("@/hooks/useFeed");
const { default: ShortcodeLoading } = await import("@/app/(main)/(detail)/u/[handle]/post/[shortcode]/loading");
const { default: IdLoading } = await import("@/app/(main)/(detail)/post/[id]/loading");

const TEXT = "## What changes\n\nThe whole text of the article.";
const SUMMARY = "The set is becoming concentrated.";

function article(body: Record<string, unknown> = {}, over: Partial<FeedItem> = {}): FeedItem {
  return {
    id: "feed_9",
    post_kind: "blog_excerpt",
    external_id: 9,
    posted_at: "2026-12-01T10:00:00Z",
    scope_tags: [],
    author: { user_id: 7, handle: "ada", display_name: "Ada", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: {
      title: "How slashing works",
      excerpt: SUMMARY,
      full_text: TEXT,
      category: "guide",
      chain_tags: [{ id: 3, slug: "cosmos", name: "Cosmos Hub", color: null }],
      tags: ["staking", "slashing"],
      sources: ["https://example.com/paper"],
      disclosure: { tickers: ["ATOM"], note: "I hold some." },
      cover_image_url: "https://wp.example/wp-content/uploads/cover.jpg",
      ...body,
    },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    comment_count: 0,
    permissions: {},
    links: { self: SELF, author: "/u/ada" },
    ...over,
  } as unknown as FeedItem;
}
const summaryOnly = () => article({ full_text: "" });

let qc: QueryClient;
const wrap = (node: ReactNode) => <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
const mount = (node: ReactNode) => render(wrap(node));

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.read.mockReset();
});
afterEach(cleanup);

describe("an article the reader may have in full", () => {
  it("shows the title as the page's one main heading, and everything the author added", () => {
    const { container } = mount(<PostDetail item={article()} />);
    const main = screen.getAllByRole("heading", { level: 1 });
    expect(main.map((h) => h.textContent)).toEqual(["How slashing works"]);
    expect(screen.getByRole("heading", { level: 2, name: "What changes" })).toBeInTheDocument();
    for (const shown of [
      "The whole text of the article.", SUMMARY, "HOW-TO", "COSMOS HUB", "Tags: staking, slashing", "ATOM", "I hold some.", "https://example.com/paper",
    ]) {
      expect(screen.getByText(shown)).toBeInTheDocument();
    }
    expect(container.querySelector('img[src*="cover.jpg"]')).not.toBeNull();
    expect(container.querySelector('time[datetime="2026-12-01T10:00:00Z"]')).not.toBeNull();
    expect(screen.getByRole("link", { name: /More articles from this author/ })).toHaveAttribute("href", "/u/ada/articles");
    expect(container.textContent).not.toMatch(/Only the summary|READ ARTICLE|PUBLISHED/);
  });

  it("has the text and the heading in the server's own HTML", () => {
    const html = renderToString(wrap(<PostDetail item={article()} />));
    expect(html).toContain("The whole text of the article.");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("says when it was updated, only if that was a day or more after it was posted", () => {
    const { container, unmount } = mount(<PostDetail item={article({ updated_at: "2026-12-05T10:00:00Z" })} />);
    expect(container.querySelector('time[datetime="2026-12-05T10:00:00Z"]')?.parentElement?.textContent).toMatch(/^Updated /);
    unmount();
    for (const updated_at of [undefined, "2026-12-01T10:00:00Z", "2026-12-02T09:59:59Z", "2026-11-30T10:00:00Z", "soon", 5]) {
      qc.clear();
      const view = mount(<PostDetail item={article({ updated_at })} />);
      expect(view.container.textContent).not.toContain("Updated");
      view.unmount();
    }
  });

  it("keeps the author's line as the heading when an old article has no title", () => {
    mount(<PostDetail item={article({ title: null })} />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Ada"]);
  });
});

it.each([[""], [null], [undefined]])("shows the title and summary only when the text is %j", (full_text) => {
  const { container } = mount(<PostDetail item={article({ full_text })} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("How slashing works");
  expect(screen.getByText(SUMMARY)).toBeInTheDocument();
  expect(screen.getByText("Only the summary of this article is shown here.")).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/Tags:|DISCLOSURE|SOURCES|More articles/);
  expect(container.querySelector('img[src*="cover.jpg"]')).toBeNull();
});

it("shows the new text to an author who has just read the article and then edited it", async () => {
  qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_9"), article());
  const editor = mount(
    <BlogComposer
      editingPostId={9}
      initialValues={{ title: "How slashing works", excerpt: "x".repeat(120), content: TEXT, category: "guide" }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "UPDATE ARTICLE" }));
  await waitFor(() => expect(posts.refresh).toHaveBeenCalled());
  editor.unmount();

  mount(<PostDetail item={article({ full_text: "The corrected text." })} />);
  expect(screen.getByText("The corrected text.")).toBeInTheDocument();
});

describe("coming from a feed, which holds the summary only", () => {
  it("replaces a held summary with the text the page was given, and keeps what the reader did", async () => {
    const stoked = { ...summaryOnly(), comment_count: 4 };
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_9"), stoked, { updatedAt: Date.now() - 5_000 });
    const age = qc.getQueryState(FEED_ITEM_QUERY_KEY("feed_9"))!.dataUpdatedAt;

    mount(<PostDetail item={article()} />);

    await waitFor(() => expect(screen.getByText("The whole text of the article.")).toBeInTheDocument());
    const held = qc.getQueryState<FeedItem>(FEED_ITEM_QUERY_KEY("feed_9"))!;
    expect(held.data?.comment_count).toBe(4);
    expect(held.dataUpdatedAt).toBe(age);
    expect(client.read).not.toHaveBeenCalled();
  });

  it("doesn't put a summary over a text already held", async () => {
    qc.setQueryData(FEED_ITEM_QUERY_KEY("feed_9"), article());
    mount(<PostDetail item={summaryOnly()} />);
    await act(async () => undefined);
    expect(screen.getByText("The whole text of the article.")).toBeInTheDocument();
  });

  it.each([["the shortcode address", ShortcodeLoading], ["the id address", IdLoading]])(
    "shows loading, not the summary, on %s",
    (_name, Loading) => {
      const feed = (item: FeedItem) =>
        qc.setQueryData([...FEED_QUERY_KEY_ROOT, "all"], { pages: [{ items: [item], pagination: { next_cursor: null, has_more: false } }], pageParams: [null] });

      feed(summaryOnly());
      const first = mount(<Loading />);
      expect(screen.getByLabelText("Loading post")).toBeInTheDocument();
      expect(first.container.textContent).not.toContain(SUMMARY);
      // Nothing was put in the slot the page reads next.
      expect(qc.getQueryData(FEED_ITEM_QUERY_KEY("feed_9"))).toBeUndefined();
      first.unmount();

      // Any other post still opens at once from what the feed holds.
      feed(article({ text: "A status." }, { post_kind: "status" }));
      mount(<Loading />);
      expect(screen.queryByLabelText("Loading post")).toBeNull();
      expect(screen.getByText("A status.")).toBeInTheDocument();
    },
  );

  it("opens the article itself from the feed's link", () => {
    mount(<BlogExcerptBody item={summaryOnly()} />);
    expect(screen.getByRole("link", { name: /READ ARTICLE/ })).toHaveAttribute("href", SELF);
    cleanup();
    mount(<BlogExcerptBody item={article({}, { links: { self: "", author: "/u/ada" } })} />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
