/**
 * What a claimed validator page adds to the feed: the OPERATOR chip beside
 * the author's name, and the claimant's own CLAIMED item.
 *
 * The server sets `author.is_operator` to true for an operator and leaves the
 * key out for everyone else. A `page_claim` item goes to its claimant only
 * (contract §3.3.13) and carries a ready sentence in `body.summary`.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));
vi.mock("@/components/layout/MoreFromAuthor", () => ({ MoreFromAuthor: () => null }));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { PostDetail } = await import("@/components/feed/PostDetail");
const { ArticleCard } = await import("@/components/blog/ArticleCard");
const { PostRightRail } = await import("@/components/layout/PostRightRail");

const AUTHOR = {
  kind: "user",
  id: 7,
  handle: "mara",
  display_name: "Mara Quinn",
  avatar_url: "",
  reputation_tier: "neutral",
  reputation_tier_label: "Neutral",
  trust_score: 50,
  rank_label: "Apprentice",
  member_state: "normal",
  is_in_good_standing: true,
  is_followed_by_viewer: false,
};

function item(operator: boolean, over: Record<string, unknown> = {}): FeedItem {
  return {
    id: "feed_1",
    post_kind: "status",
    external_id: 100,
    posted_at: "2026-12-20T00:00:00Z",
    scope_tags: [],
    author: operator ? { ...AUTHOR, is_operator: true } : AUTHOR,
    body: { text: "hello" },
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
    permissions: {},
    links: { self: "/u/mara/post/aBcDeFgH", author: "/u/mara" },
    ...over,
  } as unknown as FeedItem;
}
const ARTICLE = {
  post_kind: "blog_excerpt",
  body: { title: "How slashing works", excerpt: "Two lines.", category: "guide", chain_tags: [], cover_image_url: null, reading_minutes: 4 },
};

const show = (node: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false, media, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe("the OPERATOR chip", () => {
  it.each([
    ["in the feed", (op: boolean) => <FeedItemCard item={item(op)} />],
    ["on the post's own page", (op: boolean) => <PostDetail item={item(op)} />],
    ["in the list of articles", (op: boolean) => <ArticleCard item={item(op, ARTICLE)} />],
  ])("%s: beside an operator's name, and not beside anyone else's", (_place, node) => {
    show(node(true));
    expect(screen.getByText("OPERATOR")).toBeInTheDocument();
    cleanup();
    show(node(false));
    expect(screen.getAllByText("Mara Quinn").length).toBeGreaterThan(0);
    expect(screen.queryByText("OPERATOR")).toBeNull();
  });

  it("beside a post, the author's card carries the operator mark", () => {
    const rail = (op: boolean) => show(<PostRightRail author={item(op).author} feedId="feed_1" />);
    rail(true);
    expect(screen.getAllByRole("img", { name: /operator/i }).length).toBeGreaterThan(0);
    cleanup();
    rail(false);
    expect(screen.queryByRole("img", { name: /operator/i })).toBeNull();
  });
});

describe("the claimant's own CLAIMED item", () => {
  const claim = item(true, {
    post_kind: "page_claim",
    body: { claim_id: 5, entity_type: "validator", entity_id: 9, role: "operator", summary: "Claimed this page as operator." },
  });

  it.each([
    ["in the feed", <FeedItemCard key="f" item={claim} />],
    ["on its own page", <PostDetail key="p" item={claim} />],
  ])("%s: says CLAIMED and shows the server's sentence once", (_place, node) => {
    show(node);
    expect(screen.getByText("CLAIMED")).toBeInTheDocument();
    expect(screen.getAllByText("Claimed this page as operator.")).toHaveLength(1);
  });
});
