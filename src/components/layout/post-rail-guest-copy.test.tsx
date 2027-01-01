/**
 * The post page's right column with a guest copy (`guest-rail-seed`), browser
 * half. The hooks and the query cache are real; the browser's own reads are
 * mocked at the endpoint wrappers.
 *
 *   - A guest with fresh copies asks nothing.
 *   - A signed-in viewer never sees a copy, also when they sign in with the
 *     page open.
 *   - Missing, failed or old copies: the browser asks as before.
 *   - Nothing of a copy reaches the query cache, where the profile page would
 *     take it for the whole.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { toAnonSeed } from "@/lib/api/anon-seed";
import type * as ActivityModule from "@/lib/api/user-activity-endpoints";
import type * as UserModule from "@/lib/api/user-endpoints";
import type { FeedAuthor, FeedItem } from "@/lib/api/types";
import type { AuthorCardProfile, GuestRailSeed } from "@/lib/post/guest-rail-seed";

const session = vi.hoisted(() => ({ status: "unauthenticated" as "authenticated" | "unauthenticated" | "loading" }));
const api = vi.hoisted(() => ({ getUserAsClient: vi.fn(), getUserActivity: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: session.status === "authenticated" ? { user: { id: "9", handle: "reader" } } : null,
    status: session.status,
  }),
}));
vi.mock("@/lib/api/user-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof UserModule>()),
  getUserAsClient: api.getUserAsClient,
}));
vi.mock("@/lib/api/user-activity-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof ActivityModule>()),
  getUserActivity: api.getUserActivity,
}));
vi.mock("@/components/identity/MemberFollowButton", () => ({ MemberFollowButton: () => null }));
vi.mock("@/components/identity/AuthorVouchButton", () => ({ AuthorVouchButton: () => null }));

const { RightRailOutlet } = await import("@/components/layout/RightRailOutlet");
const { RightRailProvider } = await import("@/components/layout/RightRailContext");
const { PostRailRegistrar } = await import("@/components/feed/PostRailRegistrar");
vi.mock("@/components/layout/RightSidebar", () => ({ RightSidebar: () => null }));

const AUTHOR = {
  user_id: 7,
  handle: "anvil",
  display_name: "Anvil",
  reputation_tier: "neutral",
  reputation_tier_label: "Neutral",
} as FeedAuthor;

const profile = (bio: string) =>
  ({
    display_name: "Anvil",
    avatar_url: "",
    bio,
    cover_photo_url: null,
    cover_photo_position: { x: 50, y: 50 },
    counts: { following: 3, followers: 9 },
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
    rank_label: null,
    is_self: false,
  }) as unknown as AuthorCardProfile;

const post = (id: string, text: string) =>
  ({ id, post_kind: "status", author: AUTHOR, body: { text }, links: { self: `/post/${id}` } }) as unknown as FeedItem;

const seedOf = (at = Date.now()): GuestRailSeed => ({
  card: Promise.resolve(toAnonSeed(profile("Bio from the copy"), at, 60, at)),
  posts: Promise.resolve(toAnonSeed([post("feed_2", "Post from the copy")], at, 60, at)),
});

let client: QueryClient;
function rail(guestSeed?: GuestRailSeed, feedId = "feed_1") {
  return (
    <QueryClientProvider client={client}>
      <RightRailProvider>
        <PostRailRegistrar author={AUTHOR} feedId={feedId} guestSeed={guestSeed} />
        <RightRailOutlet />
      </RightRailProvider>
    </QueryClientProvider>
  );
}
async function show(guestSeed?: GuestRailSeed) {
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(rail(guestSeed));
  });
  return view;
}

beforeEach(() => {
  client = new QueryClient();
  session.status = "unauthenticated";
  api.getUserAsClient.mockResolvedValue({ ...profile("Bio the browser read"), handle: "anvil" });
  api.getUserActivity.mockResolvedValue({
    items: [post("feed_3", "Post the browser read")],
    pagination: { has_more: false, next_cursor: null },
  });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function expectBrowserRead() {
  await waitFor(() => expect(screen.getByText("Bio the browser read")).toBeInTheDocument());
  await waitFor(() => expect(screen.getByText("Post the browser read")).toBeInTheDocument());
  expect(api.getUserAsClient).toHaveBeenCalledTimes(1);
  expect(api.getUserActivity).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Bio from the copy")).toBeNull();
  expect(screen.queryByText("Post from the copy")).toBeNull();
}

describe("the author's plain repost", () => {
  it("is left out: it has no words of theirs", async () => {
    session.status = "authenticated";
    const repost = { ...post("feed_4", ""), repost_of: post("feed_5", "Somebody else's post") };
    api.getUserActivity.mockResolvedValue({
      items: [repost, post("feed_3", "Their own post")],
      pagination: { has_more: false, next_cursor: null },
    });
    await show();
    await waitFor(() => expect(screen.getByText("Their own post")).toBeInTheDocument());
    expect(screen.queryByText("Somebody else's post")).toBeNull();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).not.toContain("/post/feed_4");
  });
});

describe("a guest", () => {
  it("sees both copies and asks nothing", async () => {
    await show(seedOf());
    expect(screen.getByText("Bio from the copy")).toBeInTheDocument();
    expect(screen.getByText("Post from the copy")).toBeInTheDocument();
    expect(screen.getByText("9")).toBeInTheDocument();
    expect(api.getUserAsClient).not.toHaveBeenCalled();
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("keeps the copies out of the query cache", async () => {
    await show(seedOf());
    const stored = client.getQueryCache().getAll().filter((query) => query.state.data !== undefined);
    expect(stored).toEqual([]);
  });

  it("sees the loading look, not a guess, while the copies are on their way, and asks nothing", async () => {
    let send!: (value: Awaited<GuestRailSeed["card"]>) => void;
    const view = await show({ card: new Promise((resolve) => { send = resolve; }), posts: new Promise(() => {}) });
    expect(screen.queryByText(/No bio yet/)).toBeNull();
    expect(screen.queryByText("Watching")).toBeNull();
    expect(screen.getByText("More from Anvil")).toBeInTheDocument();
    // Two lines of bio, two counts, two posts.
    expect(view.container.getElementsByClassName(SKELETON_CLASS)).toHaveLength(6);
    expect(api.getUserAsClient).not.toHaveBeenCalled();
    expect(api.getUserActivity).not.toHaveBeenCalled();
    await act(async () => send(toAnonSeed(profile("Bio from the copy"), Date.now(), 60)));
    expect(screen.getByText("Bio from the copy")).toBeInTheDocument();
  });

  it("asks nothing when the author has no other post", async () => {
    await show({ ...seedOf(), posts: Promise.resolve(toAnonSeed<FeedItem[]>([], Date.now(), 60)) });
    expect(screen.queryByText("More from Anvil")).toBeNull();
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("asks as before without copies", async () => {
    await show();
    await expectBrowserRead();
  });

  it("asks as before when the copies resolved to nothing", async () => {
    await show({ card: Promise.resolve(undefined), posts: Promise.resolve(undefined) });
    await expectBrowserRead();
  });

  it("asks as before when the page's stream broke off", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = () => {
      const promise = Promise.reject(new Error("stream ended"));
      promise.catch(() => {});
      return promise;
    };
    await show({ card: broken(), posts: broken() });
    await expectBrowserRead();
    quiet.mockRestore();
  });

  it("asks again when Back brings up a page from more than a minute ago", async () => {
    await show(seedOf(Date.now() - 61_000));
    await expectBrowserRead();
  });

  it("only one part missing: only that one is asked", async () => {
    await show({ ...seedOf(), card: Promise.resolve(undefined) });
    await waitFor(() => expect(screen.getByText("Bio the browser read")).toBeInTheDocument());
    expect(screen.getByText("Post from the copy")).toBeInTheDocument();
    expect(api.getUserActivity).not.toHaveBeenCalled();
  });

  it("the next post's copies replace this one's", async () => {
    const view = await show(seedOf());
    const next: GuestRailSeed = {
      card: Promise.resolve(toAnonSeed(profile("Second copy"), Date.now(), 60)),
      posts: Promise.resolve(undefined),
    };
    await act(async () => view.rerender(rail(next, "feed_9")));
    expect(screen.getByText("Second copy")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Post the browser read")).toBeInTheDocument());
    expect(screen.queryByText("Post from the copy")).toBeNull();
  });

  it("an old copy of the next post is not used because this one's was fresh", async () => {
    const view = await show(seedOf());
    await act(async () => view.rerender(rail(seedOf(Date.now() - 61_000), "feed_9")));
    await expectBrowserRead();
  });
});

describe("a signed-in viewer", () => {
  it.each(["authenticated", "loading"] as const)("status %s: ignores the copies and asks for themselves", async (status) => {
    session.status = status;
    await show(seedOf());
    await expectBrowserRead();
  });

  it("signing in with the page open: the copies go and the browser asks", async () => {
    const seed = seedOf();
    const view = await show(seed);
    expect(screen.getByText("Bio from the copy")).toBeInTheDocument();
    session.status = "authenticated";
    // The session hook re-renders its readers; the mock needs a new tree.
    await act(async () => view.rerender(rail(seed)));
    await expectBrowserRead();
  });
});
