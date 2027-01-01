/**
 * An announcement's card (contract §4.32.8): title, summary and a link to its
 * own page, where the text and the discussion are. The same on the post page,
 * which old links still open.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const push = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/feed/CommentDrawer", () => ({ CommentDrawer: () => null }));

const { FeedItemCard } = await import("@/components/feed/FeedItemCard");
const { PostDetail } = await import("@/components/feed/PostDetail");

const OWN_PAGE = "/v/blacksmith-node/a/4471";
const READ = "READ ANNOUNCEMENT →";

function announcement(body: Record<string, unknown>, self = OWN_PAGE): FeedItem {
  return {
    id: "feed_1",
    post_kind: "announcement",
    external_id: 4471,
    posted_at: "2026-12-01T09:30:00Z",
    scope_tags: [],
    author: { user_id: 7, handle: "anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
    body,
    reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null },
    permissions: {},
    links: { self, author: "/u/anvil" },
    page_context: { id: 77, name: "Blacksmith Node", handle: "blacksmith-node", url: "/v/blacksmith-node", label: "Operator of Blacksmith Node" },
  } as FeedItem;
}

const FULL = { title: "Fees < 5% & \"more\"", summary: "From Monday.\n<b>Read on</b>", published_at: "2026-12-01T09:30:00Z" };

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
beforeEach(() => push.mockClear());
afterEach(cleanup);

describe.each([
  ["the feed card", (item: FeedItem) => <FeedItemCard item={item} />],
  ["the post page", (item: FeedItem) => <PostDetail item={item} />],
])("%s", (_name, view) => {
  const show = (item: FeedItem) =>
    render(<QueryClientProvider client={new QueryClient()}>{view(item)}</QueryClientProvider>);

  it("shows the title and the summary once, as they were typed, and leads to the own page", () => {
    const { container } = show(announcement(FULL));
    expect(screen.getByRole("heading", { name: FULL.title, level: 3 })).toBeInTheDocument();
    expect(container.textContent?.split("<b>Read on</b>")).toHaveLength(2);
    expect(screen.getByRole("link", { name: READ })).toHaveAttribute("href", OWN_PAGE);
    expect(screen.getByText("ANNOUNCEMENT")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Operator of Blacksmith Node" })).toBeInTheDocument();
  });

  it("without a summary: the title alone", () => {
    show(announcement({ ...FULL, summary: "" }));
    expect(screen.getByRole("heading", { name: FULL.title }).nextElementSibling).toHaveTextContent(READ);
  });

  it("offers no link when there is no own page, and nothing empty from a server that sends no body", () => {
    show(announcement(FULL, "/post/feed_1"));
    expect(screen.getByRole("heading", { name: FULL.title })).toBeInTheDocument();
    expect(screen.queryByText(READ)).toBeNull();
    cleanup();
    show(announcement({}, "/post/feed_1"));
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
    expect(screen.queryByText(READ)).toBeNull();
  });
});

it("a tap anywhere on the feed card opens the own page", () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FeedItemCard item={announcement(FULL)} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("heading", { name: FULL.title }));
  expect(push).toHaveBeenCalledWith(OWN_PAGE);
});
