/**
 * The small previews of a post read as the feed does: a mention is "@" and the
 * member's name. They showed the stored token, code and number included.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as UserActivity from "@/hooks/useUserActivity";
import type { FeedItem, Mention } from "@/lib/api/types";

const wire = vi.hoisted(() => ({ items: [] as unknown[] }));
vi.mock("@/hooks/useFeed", () => ({
  useHotFeedPeek: () => ({ data: { items: wire.items }, isLoading: false }),
}));
vi.mock("@/hooks/useUserActivity", async (original) => ({
  ...(await original<typeof UserActivity>()),
  useUserActivity: () => ({
    data: { pages: [{ items: wire.items }] },
    isLoading: false,
    isPending: false,
    isError: false,
    hasNextPage: false,
  }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/identity/AuthorBadge", () => ({ AuthorBadge: () => null }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

import { postPreviewText } from "@/components/feed/postBody";
import { LandingFloorPeek } from "@/components/landing/LandingFloorPeek";
import { MoreFromAuthor } from "@/components/layout/MoreFromAuthor";
import { PhotosPanel } from "@/components/profile/panels/PhotosPanel";
import { renderTextWithMentions } from "@/lib/format/mentions";

const TOKEN = "@peepso_user_42(Old Name)";
const STORED = `Built with ${TOKEN} &amp; friends`;
const READS = "Built with @Mara Quinn & friends";
const mentions = [
  {
    user_id: 42,
    handle: "mara",
    display_name: "Mara Quinn",
    avatar_url: "",
    range: [STORED.indexOf(TOKEN), STORED.indexOf(TOKEN) + TOKEN.length],
  },
];

function post(kind: string, body: Record<string, unknown>): FeedItem {
  return {
    id: "feed_1",
    post_kind: kind,
    posted_at: "2026-12-01T00:00:00Z",
    author: { handle: "anvil", display_name: "Anvil" },
    body,
    reactions: {},
    permissions: {},
    comment_count: 0,
    links: { self: "/u/anvil/post/abc" },
  } as unknown as FeedItem;
}
const photo = (over: Record<string, unknown> = {}) =>
  post("photo", { caption: STORED, mentions, alt: null, photo_url: "https://wp.example/p.jpg", ...over });

const openPhotos = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PhotosPanel handle="anvil" />
    </QueryClientProvider>,
  );

afterEach(cleanup);

describe("postPreviewText", () => {
  it.each([
    ["a status post", post("status", { text: STORED, mentions })],
    ["a photo", photo()],
    ["a GIF", post("gif", { caption: STORED, mentions, gif_url: "https://media.example/g.gif" })],
  ])("%s reads with the member's name", (_kind, item) => {
    expect(postPreviewText(item)).toBe(READS);
  });

  it("a member without a public name, whose shown name is the handle, has one @", () => {
    const hidden = [{ ...mentions[0], display_name: "@mara" }] as Mention[];
    const reads = "Built with @mara & friends";
    expect(postPreviewText(post("status", { text: STORED, mentions: hidden }))).toBe(reads);
    const { container } = render(<>{renderTextWithMentions(STORED, hidden)}</>);
    expect(container).toHaveTextContent(reads);
    expect(screen.getByRole("link", { name: "@mara" })).toHaveAttribute("href", "/u/mara");
  });

  it("an article shows its excerpt, a photo without a caption nothing", () => {
    expect(postPreviewText(post("blog_excerpt", { title: "T", excerpt: "How slashing works" }))).toBe("How slashing works");
    expect(postPreviewText(photo({ caption: null, mentions: [] }))).toBe("");
  });

  it("an announcement shows its title, as it was typed", () => {
    expect(postPreviewText(post("announcement", { title: "Fees < 5%", summary: "From Monday" }))).toBe("Fees < 5%");
    expect(postPreviewText(post("announcement", {}))).toBe("");
  });

  it("our own line for an automatic post stays", () => {
    expect(postPreviewText(post("watch_batch", { card_count: 2 }))).toBe("Started watching 2 cards.");
  });
});

describe("where it shows", () => {
  it("the landing page", () => {
    wire.items = [photo()];
    render(<LandingFloorPeek count={3} />);
    expect(screen.getByText(READS)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain("peepso_user");
  });

  it("More from this author", () => {
    wire.items = [photo()];
    render(<MoreFromAuthor handle="anvil" authorName="Anvil" excludeFeedId="feed_9" />);
    expect(screen.getByText(READS)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain("peepso_user");
  });

  it("the Photos tab: the link's name, the picture's text and the line on hover", () => {
    wire.items = [photo()];
    openPhotos();
    expect(screen.getByRole("link", { name: READS })).toBeInTheDocument();
    expect(screen.getByAltText(READS)).toBeInTheDocument();
    expect(screen.getByText(READS)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain("peepso_user");
  });

  it("the Photos tab: the author's own picture text comes first, and an empty one doesn't count", () => {
    wire.items = [photo({ alt: "A welded gate" })];
    openPhotos();
    expect(screen.getByRole("link", { name: "A welded gate" })).toBeInTheDocument();
    cleanup();
    wire.items = [photo({ alt: "", caption: null, mentions: [] })];
    openPhotos();
    expect(screen.getByRole("link", { name: "Photo" })).toBeInTheDocument();
  });
});
