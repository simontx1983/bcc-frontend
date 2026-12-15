/**
 * F-324 wiring, across the surfaces:
 *
 *   1. every surface that renders posts names its view source (the
 *      contract's set, and no cold-start value: cold-start counts as feed);
 *   2. the post page shows its stats disclosure only when the SERVER says
 *      so (`permissions.can_view_analytics`), and asks for nothing until
 *      it is opened;
 *   3. the privacy policy carries the approved "Post view counts"
 *      paragraph verbatim, in §2 "Information we collect", followed by
 *      the public view count's line (Phillip, 12-03).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import type { FeedItem, FeedItemPermission, PostViewSource } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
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
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => <div data-testid="comment-thread" /> }));
const getMyPostAnalytics = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/post-analytics-endpoints", () => ({ getMyPostAnalytics }));
const postView = vi.hoisted(() => ({ sendPostView: vi.fn(), flushPostViews: vi.fn(async () => undefined) }));
vi.mock("@/lib/api/post-view-endpoints", () => postView);

const { PostDetail } = await import("@/components/feed/PostDetail");
const { POST_VIEW_COUNTS_BODY, POST_VIEW_COUNTS_LEAD, POST_VIEW_COUNTS_PUBLIC_LINE } = await import(
  "@/lib/legal/post-view-counts"
);
const { resetPostViewObserverForTests } = await import("@/hooks/usePostViewBeacon");

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");
/** Code only, so prose in a comment can neither satisfy nor trip a check. */
const code = (p: string) => stripComments(read(p), p);

describe("1. every post surface names its view source", () => {
  const EXPECTED: [string, string][] = [
    ["src/components/feed/FeedView.tsx", '<FeedBody {...query} viewSource="feed" />'],
    ["src/components/feed/FeedView.tsx", '<FeedBody {...query} viewSource="hot" />'],
    ["src/components/feed/TagFeedView.tsx", 'viewSource="tag"'],
    ["src/components/feed/DiscoverPanel.tsx", 'viewSource="feed"'], // cold-start counts as feed (Q6)
    ["src/components/groups/GroupFeedSection.tsx", 'viewSource="group"'],
    ["src/components/profile/panels/ActivityPanel.tsx", 'viewSource="profile"'],
    ["src/components/entity/panels/PageStreamPanel.tsx", 'viewSource="profile"'], // main agent, 12-02
    ["src/components/feed/PostDetail.tsx", 'viewSource = "direct"'],
  ];

  it.each(EXPECTED)("%s: %s", (file, needle) => {
    expect(code(file)).toContain(needle);
  });

  it("every production <FeedItemCard> passes a viewSource (a new surface must choose one)", () => {
    for (const file of [
      "src/components/feed/FeedView.tsx",
      "src/components/feed/DiscoverPanel.tsx",
      "src/components/groups/GroupFeedSection.tsx",
      "src/components/profile/panels/ActivityPanel.tsx",
      "src/components/entity/panels/PageStreamPanel.tsx",
    ]) {
      const tags = code(file).match(/<FeedItemCard\b[^>]*>/g) ?? [];
      expect(tags.length, `${file} renders no FeedItemCard: the scan is broken`).toBeGreaterThan(0);
      for (const tag of tags) {
        expect(tag, file).toContain("viewSource=");
      }
    }
  });

  it("a post page counts one view: its loading preview counts nothing, the page itself is direct", () => {
    const tag = /<PostDetail\b[^>]*>/g;
    for (const dir of ["src/app/(main)/(detail)/post/[id]", "src/app/(main)/(detail)/u/[handle]/post/[shortcode]"]) {
      const preview = code(`${dir}/loading.tsx`).match(tag) ?? [];
      expect(preview, `${dir}/loading.tsx`).toHaveLength(1);
      expect(preview[0]).toContain("viewSource={null}");
      const page = code(`${dir}/page.tsx`).match(tag) ?? [];
      expect(page, `${dir}/page.tsx`).toHaveLength(1);
      expect(page[0]).not.toContain("viewSource");
    }
  });

  it("there is no cold-start source", () => {
    expect(read("src/lib/api/types.ts")).toContain(
      'export type PostViewSource = "feed" | "hot" | "tag" | "profile" | "group" | "direct";',
    );
  });
});

describe("2. the post page's stats disclosure is the server's call", () => {
  const BASE = {
    id: "feed_1",
    post_kind: "status",
    external_id: 100,
    posted_at: "2026-11-05T00:00:00Z",
    scope_tags: [],
    author: { user_id: 7, handle: "anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body: { text: "my own words" },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    permissions: {},
    links: { self: "/post/feed_1", author: "/u/anvil" },
  };
  const item = (permissions: Record<string, FeedItemPermission>) => ({ ...BASE, permissions }) as unknown as FeedItem;

  beforeAll(() => {
    window.matchMedia = ((q: string) => ({
      matches: false, media: q, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {},
      addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  });
  beforeEach(() => {
    getMyPostAnalytics.mockReset();
  });
  afterEach(cleanup);

  // Typed as the server's real entry, so a fixture it would never send fails tsc.
  function show(permissions: Record<string, FeedItemPermission>, viewSource?: PostViewSource | null) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    render(
      <QueryClientProvider client={qc}>
        {viewSource === undefined ? (
          <PostDetail item={item(permissions)} />
        ) : (
          <PostDetail item={item(permissions)} viewSource={viewSource} />
        )}
      </QueryClientProvider>,
    );
  }

  /** Run `check` with a stub IntersectionObserver; it gets every element the beacon watches. */
  function withObserver(check: (observed: Element[]) => void) {
    const observed: Element[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe(el: Element) {
          observed.push(el);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      check(observed);
    } finally {
      cleanup();
      resetPostViewObserverForTests();
      vi.unstubAllGlobals();
    }
  }
  const disclosure = () => screen.queryByRole("button", { name: /STATS FOR THIS POST/ });

  it("no can_view_analytics (a backend before it) → no disclosure", () => {
    show({ can_delete: { allowed: true, unlock_hint: null } });
    expect(disclosure()).toBeNull();
  });

  it("not the author → no disclosure, and nothing is requested to find out", () => {
    show({ can_view_analytics: { allowed: false, unlock_hint: null } });
    expect(disclosure()).toBeNull();
    expect(getMyPostAnalytics).not.toHaveBeenCalled();
  });

  it("the author → the disclosure, collapsed; the request goes out only when it opens", async () => {
    show({ can_view_analytics: { allowed: true, unlock_hint: null } });
    const button = disclosure();
    expect(button).not.toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(getMyPostAnalytics).not.toHaveBeenCalled();
    getMyPostAnalytics.mockReturnValue(new Promise(() => {}));
    fireEvent.click(button as HTMLElement);
    expect(getMyPostAnalytics).toHaveBeenCalledTimes(1);
    expect(getMyPostAnalytics.mock.calls[0]?.[0]).toBe(1);
  });

  it("the view beacon watches the post itself, not the comment thread or the stats panel below it", () => {
    withObserver((observed) => {
      show({ can_view_analytics: { allowed: true, unlock_hint: null } });
      expect(observed).toHaveLength(1);
      const post = observed[0] as Element;
      expect(post.querySelector("header")).not.toBeNull();
      expect(post.contains(screen.getByText("my own words"))).toBe(true);
      expect(post.contains(screen.getByTestId("comment-thread"))).toBe(false);
      const stats = disclosure();
      expect(stats).not.toBeNull();
      expect(post.contains(stats)).toBe(false);
    });
  });

  it("a click on the author's own profile link in the byline is one profile visit; any other link is not", () => {
    postView.sendPostView.mockClear();
    postView.flushPostViews.mockClear();
    show({});
    const authorLink = document.querySelector('header a[href="/u/anvil"]') as HTMLAnchorElement;
    expect(authorLink).not.toBeNull();
    authorLink.addEventListener("click", (e) => e.preventDefault()); // jsdom does not navigate
    fireEvent.click(authorLink);
    expect(postView.sendPostView).toHaveBeenCalledTimes(1);
    expect(postView.sendPostView).toHaveBeenCalledWith(expect.anything(), "direct", "profile_visit");
    expect(postView.flushPostViews).toHaveBeenCalledTimes(1);
    // Not a profile link: nothing is sent.
    postView.sendPostView.mockClear();
    const other = document.createElement("a");
    other.setAttribute("href", "/u/someone-else");
    other.addEventListener("click", (e) => e.preventDefault());
    (document.querySelector("header") as HTMLElement).appendChild(other);
    fireEvent.click(other);
    expect(postView.sendPostView).not.toHaveBeenCalled();
  });

  it("a preview render (viewSource null) sends no profile visit either", () => {
    postView.sendPostView.mockClear();
    show({}, null);
    const authorLink = document.querySelector('header a[href="/u/anvil"]') as HTMLAnchorElement;
    authorLink.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(authorLink);
    expect(postView.sendPostView).not.toHaveBeenCalled();
  });

  it("a preview render (viewSource null) shows the post but watches nothing, so it sends nothing", () => {
    withObserver((observed) => {
      show({}, null);
      expect(screen.getByText("my own words")).toBeInTheDocument();
      expect(observed).toHaveLength(0);
    });
  });
});

describe("3. the privacy policy's Post view counts paragraph", () => {
  // The wording Phillip approved on 2026-11-12, copied here so that any edit
  // to the shipped text fails this test and goes back to him first.
  const APPROVED =
    "Post view counts. When you read a post, BCC counts the view on our own servers. So we don't count you twice in one day, we create a short-lived code from your account — or, if you're signed out, from your IP address and browser — mixed with a secret that changes every day. The code is one-way: it is never stored as your identity, and it deletes itself automatically within 48 hours, so there is nothing left to delete on request. Authors see totals and a breakdown by where views came from, with small counts hidden: how many views, how many daily unique viewers, and how many people opened their profile from a post. No author, and nobody else, is ever shown who viewed a post.";

  it("ships verbatim", () => {
    expect(`${POST_VIEW_COUNTS_LEAD} ${POST_VIEW_COUNTS_BODY}`).toBe(APPROVED);
  });

  it("is never upgraded to an absolute claim", () => {
    expect(POST_VIEW_COUNTS_BODY.toLowerCase()).not.toContain("tied back");
  });

  it("sits in §2 'Information we collect', not §14 (product analytics is opt-in; this is not)", () => {
    const page = read("src/app/(legal)/privacy/page.tsx");
    const s2 = page.slice(page.indexOf('heading="Information we collect"'), page.indexOf("<LegalSection n={3}"));
    expect(s2).toContain("<strong>{POST_VIEW_COUNTS_LEAD}</strong> {POST_VIEW_COUNTS_BODY}");
    const s14 = page.slice(page.indexOf('heading="Product analytics"'));
    expect(s14).not.toContain("POST_VIEW_COUNTS");
  });

  // The public view count's line (Phillip, 12-03: public on every post, only
  // from 10 views, total only). Pinned like the body: an edit fails here and
  // goes back to him first.
  const PUBLIC_LINE =
    "Once a post has 10 or more views, its total view count may be shown publicly with the post: one number, never who viewed it or how they found it. Below 10 views, no count is shown publicly.";

  it("the public view count's line ships as written", () => {
    expect(POST_VIEW_COUNTS_PUBLIC_LINE).toBe(PUBLIC_LINE);
  });

  it("the public line claims no absolute: 'may be shown', never 'everyone' or 'anyone'", () => {
    const line = POST_VIEW_COUNTS_PUBLIC_LINE.toLowerCase();
    expect(line).toContain("may be shown");
    for (const absolute of ["everyone", "anyone", "always", "tied back"]) {
      expect(line).not.toContain(absolute);
    }
  });

  it("the public line follows the approved body in §2, in the same paragraph", () => {
    const page = read("src/app/(legal)/privacy/page.tsx");
    const s2 = page.slice(page.indexOf('heading="Information we collect"'), page.indexOf("<LegalSection n={3}"));
    expect(s2).toContain("<strong>{POST_VIEW_COUNTS_LEAD}</strong> {POST_VIEW_COUNTS_BODY} {POST_VIEW_COUNTS_PUBLIC_LINE}");
  });
});
