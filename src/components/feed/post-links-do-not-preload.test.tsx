/**
 * A link to a post doesn't load the post ahead.
 *
 * Next loads the visible links of a page ahead. For most pages that costs
 * WordPress nothing; the two post pages have a `loading.tsx`, so their title
 * read runs, once per link on screen. A click shows that loading page a
 * moment later instead.
 *
 * Every place outside the feed that links to a post is here. Two of them,
 * the photos and "More from", show posts whose loading page is the post
 * itself, so they load ahead once the pointer rests, as the feed's own cards
 * do (`feed-card-hover-prefetch.test.tsx`). A tap on a phone waits for the
 * server in all of these, as on a feed card.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as FeedHooks from "@/hooks/useFeed";
import type { FeedItem } from "@/lib/api/types";

function post(id: number): FeedItem {
  return {
    id: `feed_${id}`,
    post_kind: "photo",
    posted_at: "2026-12-20T12:00:00Z",
    author: { id: 7, handle: "ada", display_name: "Ada", avatar_url: "", rank_label: null },
    links: { self: `/u/ada/post/p${id}` },
    body: { title: `Post ${id}`, text: `Post ${id}`, caption: `Post ${id}`, photo_url: "https://pictures.example/a.jpg" },
    reactions: { stoke_count: 0 },
    comment_count: 0,
  } as unknown as FeedItem;
}

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }));

const list = {
  data: { items: [post(1), post(2)], pages: [{ items: [post(1), post(2)] }] },
  isSuccess: true, isPending: false, isLoading: false, isError: false, isLoadingError: false,
  isFetchNextPageError: false, isFetchingNextPage: false, hasNextPage: false, error: null,
  refetch: vi.fn(), fetchNextPage: vi.fn(),
};

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "4242" } }, status: "authenticated" }) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => router, useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: { prefetch?: boolean; href: string }) => <a {...props} data-prefetch={String(prefetch)} />,
}));
vi.mock("@/components/identity/AuthorBadge", () => ({ AuthorBadge: () => null }));
vi.mock("@/hooks/useUserActivity", () => ({
  USER_ACTIVITY_QUERY_KEY_ROOT: ["a"], USER_ALBUMS_QUERY_KEY_ROOT: ["b"], ALBUM_PHOTOS_QUERY_KEY_ROOT: ["c"],
  useUserActivity: () => list, useUserAlbums: () => list, useAlbumPhotos: () => list,
}));
vi.mock("@/hooks/useUserBlog", () => ({ useUserBlog: () => list }));
vi.mock("@/hooks/useFeed", async (importOriginal) => ({ ...(await importOriginal<typeof FeedHooks>()), useHotFeedPeek: () => list }));

const { MoreFromAuthor } = await import("@/components/layout/MoreFromAuthor");
const { LandingFloorPeek } = await import("@/components/landing/LandingFloorPeek");
const { AboutBlogsCard } = await import("@/components/profile/about/AboutBlogsCard");
const { PhotosPanel } = await import("@/components/profile/panels/PhotosPanel");
const { HOVER_PREFETCH_DWELL_MS } = await import("@/hooks/useHoverPrefetch");
const { PostedNotice } = await import("@/components/composer/PostedNotice");
const { UnsentCommentNotice } = await import("@/components/feed/UnsentComments");

const show = (ui: ReactElement, client = new QueryClient()) => render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);

const linksToPosts = () => screen.getAllByRole("link").filter((a) => /\/post\//.test(a.getAttribute("href") ?? ""));
/** What each link to a post on screen tells Next about loading ahead. */
const postLinks = () => linksToPosts().map((a) => a.dataset["prefetch"]);

const posted = { seq: 1, actId: 9 };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  router.prefetch.mockReset();
});

describe("links to posts are not loaded ahead", () => {
  it.each<[string, number, ReactElement]>([
    ["More from this author, beside a post", 2, <MoreFromAuthor key="a" handle="ada" authorName="Ada" excludeFeedId="feed_9" />],
    ["the posts on the welcome page", 2, <LandingFloorPeek key="b" count={3} />],
    ["the articles on a member's About", 2, <AboutBlogsCard key="c" handle="ada" total={2} />],
    ["the photos on a profile", 2, <PhotosPanel key="d" handle="ada" />],
    ["“Posted — View post”, inline", 1, <PostedNotice key="e" posted={posted} />],
    ["“Posted — View post”, floating", 1, <PostedNotice key="f" posted={posted} variant="floating" />],
  ])("%s", (_name, count, ui) => {
    show(ui);
    expect(postLinks()).toEqual(Array.from({ length: count }, () => "false"));
  });

  it("“View post” on a comment that wasn't sent", () => {
    const client = new QueryClient();
    client.setQueryData(["unsent-comments", "4242"], [{ id: "u1", feedId: "feed_9", reason: "It didn't go through.", postGone: false, dismissed: false }]);
    show(<UnsentCommentNotice />, client);
    expect(postLinks()).toEqual(["false"]);
  });
});

describe("where the post opens at once, it loads ahead when the pointer rests", () => {
  it.each<[string, ReactElement]>([
    ["More from this author", <MoreFromAuthor key="a" handle="ada" authorName="Ada" excludeFeedId="feed_9" />],
    ["the photos on a profile", <PhotosPanel key="d" handle="ada" />],
  ])("%s: only that post, only once the pointer rests", (_name, ui) => {
    vi.useFakeTimers();
    show(ui);
    const [first, second] = linksToPosts() as [HTMLElement, HTMLElement];
    const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

    fireEvent.mouseEnter(first);
    wait(HOVER_PREFETCH_DWELL_MS - 1);
    fireEvent.mouseLeave(first);
    wait(1_000);
    expect(router.prefetch).not.toHaveBeenCalled();

    fireEvent.mouseEnter(second);
    wait(HOVER_PREFETCH_DWELL_MS);
    expect(router.prefetch.mock.calls).toEqual([["/u/ada/post/p2", { kind: PrefetchKind.AUTO }]]);
  });
});
