/**
 * F-674: the post permalink had no <h1> (the deleted state's heading was an
 * h2, the blog title an h3). PostDetail's author line is the page's one
 * h1 now, through AuthorBadge's `nameAs`, and only the element changed:
 * the name keeps its byline classes and still links to the profile. The
 * default AuthorBadge adds no heading, so feed cards and comments are as
 * they were.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/u/anvil/post/ABCDEFGH",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));

const { PostDetail } = await import("@/components/feed/PostDetail");
const { AuthorBadge } = await import("@/components/identity/AuthorBadge");

const ITEM = {
  id: "feed_1",
  post_kind: "status",
  external_id: 100,
  posted_at: "2026-11-05T00:00:00Z",
  scope_tags: [],
  author: {
    user_id: 7,
    handle: "anvil",
    display_name: "Anvil",
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
  },
  body: { text: "hello" },
  reactions: {
    kind_grammar: "social",
    counts: {},
    viewer_reaction: null,
    viewer_has_stoked: false,
    stoke_count: 0,
  },
  comment_count: 0,
  permissions: {},
  links: { self: "/u/anvil/post/ABCDEFGH", author: "/u/anvil" },
} as unknown as FeedItem;

function mount(node: ReactNode) {
  return render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

describe("the post permalink's heading", () => {
  it("PostDetail has exactly one <h1>: the author line, still a link to the profile", () => {
    mount(<PostDetail item={ITEM} />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    const h1 = headings[0] as HTMLElement;
    expect(h1).toHaveTextContent("Anvil");
    const link = within(h1).getByRole("link", { name: "Anvil" });
    expect(link).toHaveAttribute("href", "/u/anvil");
    // Only the element changed: the byline's own type classes stay on the name.
    expect(link.className).toContain("bcc-stencil");
    expect(link.className).toContain("text-[16px]");
  });

  it("the default AuthorBadge adds no heading", () => {
    mount(<AuthorBadge author={ITEM.author} hovercard={false} />);
    expect(screen.queryByRole("heading")).toBeNull();
    // The name link (the avatar is a second link to the same profile).
    expect(screen.getByText("Anvil", { selector: "a" })).toHaveAttribute("href", "/u/anvil");
  });
});
