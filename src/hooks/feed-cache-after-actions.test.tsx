/**
 * What the feed caches do after a member acts on a post. Fixtures only:
 * mocked API calls and a real QueryClient.
 *
 *   1. A comment counts once in the Hot feed. A query key matches by
 *      prefix, so `["feed"]` already takes in `["feed","hot"]`; naming
 *      both counted the comment twice there.
 *   2. The guest landing page's peek (`["feed","hot","peek", n]`) is a
 *      plain FeedResponse, not a list in pages, and it can still be cached
 *      after its visitor signs in. A stoke, a comment, a helpful mark and
 *      a delete still reach the server and patch the lists, and the peek
 *      is left exactly as it is.
 *   3. The Discover panel's cold-start entry (`["feed","cold-start"]`) is
 *      the other entry under `["feed"]` that is not a list in pages. Its
 *      `hot_posts` render as full post cards. A stoke, a comment, a
 *      helpful mark and a delete from one of them are sent, and the card
 *      changes with the lists; the rest of the entry is kept as it is.
 *   4. One refresh per action. Each action that refreshes the feeds asks
 *      the on-screen Hot feed for its pages once. A second call for
 *      `["feed","hot"]` right after `["feed"]` cancelled that refresh and
 *      started another.
 */

import {
  QueryClient,
  QueryClientProvider,
  type InfiniteData,
} from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getHotFeed: vi.fn(),
  getUserActivity: vi.fn(),
  deleteFeedItem: vi.fn(),
  setStoke: vi.fn(),
  removeStoke: vi.fn(),
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  markHelpful: vi.fn(),
  createPost: vi.fn(),
  createGifPost: vi.fn(),
  createPhotoPost: vi.fn(),
  setPhotoAlt: vi.fn(),
  createReview: vi.fn(),
  blockUser: vi.fn(),
  unblockUser: vi.fn(),
  resolveAdminReport: vi.fn(),
  undoAdminReport: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "4242", handle: "alice" } }, status: "authenticated" }),
  getSession: async () => null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

vi.mock("@/lib/api/feed-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getHotFeed: api.getHotFeed,
  deleteFeedItem: api.deleteFeedItem,
}));
vi.mock("@/lib/api/user-activity-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getUserActivity: api.getUserActivity,
}));
vi.mock("@/lib/api/stoke-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  setStoke: api.setStoke,
  removeStoke: api.removeStoke,
}));
vi.mock("@/lib/api/comment-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createComment: api.createComment,
  deleteComment: api.deleteComment,
}));
vi.mock("@/lib/api/helpful-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  markHelpful: api.markHelpful,
}));
vi.mock("@/lib/api/posts-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createPost: api.createPost,
  createGifPost: api.createGifPost,
  createPhotoPost: api.createPhotoPost,
  setPhotoAlt: api.setPhotoAlt,
  createReview: api.createReview,
}));
vi.mock("@/lib/api/blocks-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  blockUser: api.blockUser,
  unblockUser: api.unblockUser,
}));
vi.mock("@/lib/api/admin-reports-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  resolveAdminReport: api.resolveAdminReport,
  undoAdminReport: api.undoAdminReport,
}));

import { Composer } from "@/components/composer/Composer";
import { MoreFromAuthor } from "@/components/layout/MoreFromAuthor";
import { useResolveAdminReport, useUndoAdminReport } from "@/hooks/useAdminReports";
import { useBlockUser, useUnblockUser } from "@/hooks/useBlocks";
import { COLD_START_QUERY_KEY } from "@/hooks/useColdStart";
import { useCreateCommentMutation, useDeleteCommentMutation } from "@/hooks/useComments";
import {
  useCreateGifPostMutation,
  useCreatePhotoPostMutation,
  useCreatePostMutation,
} from "@/hooks/useCreatePost";
import { useDeletePostMutation } from "@/hooks/useDeletePost";
import {
  FEED_ITEM_QUERY_KEY,
  FEED_QUERY_KEY_ROOT,
  HOT_FEED_PEEK_QUERY_KEY,
  HOT_FEED_QUERY_KEY,
  useHotFeed,
} from "@/hooks/useFeed";
import { GROUP_FEED_QUERY_KEY_ROOT } from "@/hooks/useGroupFeed";
import { useMarkHelpful } from "@/hooks/useMarkHelpful";
import { useSetPhotoAltMutation } from "@/hooks/useSetPhotoAlt";
import { useStokeMutation, useUnstokeMutation } from "@/hooks/useStoke";
import { USER_ACTIVITY_QUERY_KEY_ROOT } from "@/hooks/useUserActivity";
import type {
  ColdStartResponse,
  FeedItem,
  FeedReactions,
  FeedResponse,
} from "@/lib/api/types";

// ─────────────────────────────────────────────────────────────────────
// Fixtures
// ─────────────────────────────────────────────────────────────────────

const FOR_YOU_KEY = [...FEED_QUERY_KEY_ROOT, "for_you"];
const PEEK_KEY = [...HOT_FEED_PEEK_QUERY_KEY, 3];
const WALL_KEY = [...USER_ACTIVITY_QUERY_KEY_ROOT, "alice"];
const GROUP_STREAM_KEY = [...GROUP_FEED_QUERY_KEY_ROOT, 42, "new"];

const reactions = (stoked: boolean): FeedReactions => ({
  kind_grammar: "social",
  counts: {},
  viewer_reaction: null,
  viewer_has_stoked: stoked,
  stoke_count: stoked ? 4 : 3,
});

function makeItem(id: string): FeedItem {
  return {
    id,
    post_kind: "status",
    external_id: 100,
    posted_at: "2026-12-18T00:00:00Z",
    scope_tags: [],
    author: {
      user_id: 7,
      handle: "anvil",
      reputation_tier: "neutral",
      reputation_tier_label: "Neutral",
    },
    body: { text: "hello" },
    reactions: reactions(false),
    comment_count: 2,
    helpful_count: 0,
    viewer_has_marked: false,
    permissions: {},
    links: { self: `/post/${id}`, author: "/u/anvil" },
  };
}

function feedPage(ids: string[]): FeedResponse {
  return {
    items: ids.map(makeItem),
    pagination: { next_cursor: null, has_more: false },
  };
}

function feedPages(ids: string[]): InfiniteData<FeedResponse> {
  return { pages: [feedPage(ids)], pageParams: [null] };
}

function itemIn(qc: QueryClient, key: readonly unknown[], id: string): FeedItem | undefined {
  return qc
    .getQueryData<InfiniteData<FeedResponse>>(key)
    ?.pages.flatMap((page) => page.items)
    .find((item) => item.id === id);
}

function newClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function wrapperFor(qc: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };
}

/** Mount `useHook` and run one mutation to the end. */
async function runMutation<TVars>(
  qc: QueryClient,
  useHook: () => { mutateAsync: (vars: TVars) => Promise<unknown> },
  vars: TVars,
): Promise<void> {
  const { result, unmount } = renderHook(useHook, { wrapper: wrapperFor(qc) });
  await act(async () => {
    await result.current.mutateAsync(vars);
  });
  unmount();
}

beforeAll(() => {
  // jsdom has no matchMedia (the composer's Dialog probes it).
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

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.setStoke.mockResolvedValue(reactions(true));
  api.removeStoke.mockResolvedValue(reactions(false));
  api.createComment.mockResolvedValue({ comment: { id: "comment_1" } });
  api.deleteComment.mockResolvedValue({ ok: true });
  api.markHelpful.mockResolvedValue({ helpful_count: 1, viewer_has_marked: true });
  api.deleteFeedItem.mockResolvedValue({ ok: true, feed_id: "f1" });
  api.createPost.mockResolvedValue({ id: 1 });
  api.createGifPost.mockResolvedValue({ id: 1 });
  api.createPhotoPost.mockResolvedValue({ id: 1 });
  api.setPhotoAlt.mockResolvedValue({ ok: true });
  api.createReview.mockResolvedValue({ id: 1 });
  api.blockUser.mockResolvedValue({ ok: true });
  api.unblockUser.mockResolvedValue({ ok: true });
  api.resolveAdminReport.mockResolvedValue({ ok: true });
  api.undoAdminReport.mockResolvedValue({ ok: true });
});

afterEach(cleanup);

// ─────────────────────────────────────────────────────────────────────
// 1. The comment count
// ─────────────────────────────────────────────────────────────────────

describe("a comment's count in the feed lists", () => {
  it("counts a new comment once in the Hot feed, the Floor and the wall", async () => {
    const qc = newClient();
    qc.setQueryData(HOT_FEED_QUERY_KEY, feedPages(["f1"]));
    qc.setQueryData(FOR_YOU_KEY, feedPages(["f1"]));
    qc.setQueryData(WALL_KEY, feedPages(["f1"]));

    await runMutation(qc, () => useCreateCommentMutation(), { feed_id: "f1", body: "hi" });

    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.comment_count).toBe(3);
    expect(itemIn(qc, FOR_YOU_KEY, "f1")?.comment_count).toBe(3);
    expect(itemIn(qc, WALL_KEY, "f1")?.comment_count).toBe(3);
  });

  it("takes a deleted comment off once in the Hot feed", async () => {
    const qc = newClient();
    qc.setQueryData(HOT_FEED_QUERY_KEY, feedPages(["f1"]));

    await runMutation(qc, () => useDeleteCommentMutation(), {
      feedId: "f1",
      commentId: "comment_1",
    });

    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.comment_count).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────────────
// Every list a post can be in
// ─────────────────────────────────────────────────────────────────────

describe.each([
  ["a profile's Activity tab", WALL_KEY],
  ["a community", GROUP_STREAM_KEY],
  ["the Floor", FOR_YOU_KEY],
])("a post in %s", (_where, key) => {
  const withList = () => {
    const qc = newClient();
    qc.setQueryData(key, feedPages(["f1", "f2"]));
    return qc;
  };

  it("shows a Stoke at once, and takes it back when the server refuses", async () => {
    const qc = withList();
    let refuse!: (err: Error) => void;
    api.setStoke.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    const { result } = renderHook(() => useStokeMutation(), { wrapper: wrapperFor(qc) });
    act(() => result.current.mutate("f1"));
    await waitFor(() => expect(itemIn(qc, key, "f1")?.reactions).toEqual(reactions(true)));
    expect(itemIn(qc, key, "f2")?.reactions).toEqual(reactions(false));

    await act(async () => refuse(new Error("no")));
    await waitFor(() => expect(itemIn(qc, key, "f1")?.reactions).toEqual(reactions(false)));
  });

  it("shows a Helpful mark at once, and takes it back when the server refuses", async () => {
    const qc = withList();
    let refuse!: (err: Error) => void;
    api.markHelpful.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    const { result } = renderHook(() => useMarkHelpful(), { wrapper: wrapperFor(qc) });
    act(() => result.current.mutate({ feedId: "f1", hasMarked: false }));
    await waitFor(() => expect(itemIn(qc, key, "f1")).toMatchObject({ helpful_count: 1, viewer_has_marked: true }));

    await act(async () => refuse(new Error("no")));
    await waitFor(() => expect(itemIn(qc, key, "f1")).toMatchObject({ helpful_count: 0, viewer_has_marked: false }));
  });

  it("counts a new comment", async () => {
    const qc = withList();
    await runMutation(qc, () => useCreateCommentMutation(), { feed_id: "f1", body: "hi" });
    expect(itemIn(qc, key, "f1")?.comment_count).toBe(3);
  });

  it.each([
    ["a Stoke", () => useStokeMutation(), "f1"],
    ["taking a Stoke back", () => useUnstokeMutation(), "f1"],
    ["a Helpful mark", () => useMarkHelpful(), { feedId: "f1", hasMarked: false }],
  ] as const)("%s isn't undone by an older read that answers later", async (_name, useHook, vars) => {
    const qc = withList();
    let answer!: (page: InfiniteData<FeedResponse>) => void;
    void qc.prefetchQuery({
      queryKey: key,
      queryFn: () => new Promise<InfiniteData<FeedResponse>>((resolve) => (answer = resolve)),
    });
    await waitFor(() => expect(answer).toBeTypeOf("function"));
    await runMutation(qc, useHook as () => { mutateAsync: (v: unknown) => Promise<unknown> }, vars);
    const shown = itemIn(qc, key, "f1");
    await act(async () => answer({ pages: [{ ...feedPage(["f1"]), items: [{ ...makeItem("f1"), comment_count: 99 }] }], pageParams: [null] }));
    expect(itemIn(qc, key, "f1")).toEqual(shown);
  });
});

it.each([
  ["a Stoke", () => useStokeMutation(), "f1"],
  ["a Helpful mark", () => useMarkHelpful(), { feedId: "f1", hasMarked: false }],
] as const)("%s doesn't stop a list that is still loading for the first time", async (_name, useHook, vars) => {
  const qc = newClient();
  let answer!: (page: FeedResponse) => void;
  api.getUserActivity.mockReturnValue(new Promise<FeedResponse>((resolve) => (answer = resolve)));
  const Wrapper = wrapperFor(qc);
  render(<MoreFromAuthor handle="anvil" authorName="Anvil" excludeFeedId="f1" />, { wrapper: Wrapper });
  expect(screen.getByText("More from Anvil")).toBeInTheDocument();

  await runMutation(qc, useHook as () => { mutateAsync: (v: unknown) => Promise<unknown> }, vars);
  await act(async () => answer(feedPage(["f1", "f2"])));
  expect(await screen.findByRole("link", { name: /View more/ })).toBeInTheDocument();
  expect(screen.getByText("hello")).toBeInTheDocument();
  expect(api.getUserActivity).toHaveBeenCalledTimes(1);
});

it("a Stoke on the post's own page isn't undone by an older read that answers later", async () => {
  const qc = newClient();
  const key = FEED_ITEM_QUERY_KEY("f1");
  qc.setQueryData(key, makeItem("f1"));
  let answer!: (item: FeedItem) => void;
  void qc.prefetchQuery({
    queryKey: key,
    queryFn: () => new Promise<FeedItem>((resolve) => (answer = resolve)),
  });
  await waitFor(() => expect(answer).toBeTypeOf("function"));
  await runMutation(qc, () => useStokeMutation(), "f1");
  await act(async () => answer(makeItem("f1")));
  expect(qc.getQueryData<FeedItem>(key)?.reactions).toEqual(reactions(true));
});

// ─────────────────────────────────────────────────────────────────────
// 2. The cached landing peek
// ─────────────────────────────────────────────────────────────────────

describe("with the landing peek still cached", () => {
  function clientWithPeek(): { qc: QueryClient; peek: FeedResponse } {
    const qc = newClient();
    const peek = feedPage(["f1"]);
    qc.setQueryData(PEEK_KEY, peek);
    qc.setQueryData(HOT_FEED_QUERY_KEY, feedPages(["f1", "f2"]));
    qc.setQueryData(WALL_KEY, feedPages(["f1"]));
    qc.setQueryData(GROUP_STREAM_KEY, feedPages(["f1"]));
    return { qc, peek };
  }

  it("a stoke is sent and patches the lists; the peek is left as it is", async () => {
    const { qc, peek } = clientWithPeek();

    await runMutation(qc, () => useStokeMutation(), "f1");

    expect(api.setStoke).toHaveBeenCalledTimes(1);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.reactions.viewer_has_stoked).toBe(true);
    expect(itemIn(qc, GROUP_STREAM_KEY, "f1")?.reactions.viewer_has_stoked).toBe(true);
    expect(qc.getQueryData(PEEK_KEY)).toBe(peek);
  });

  it("a comment is sent and counted; the peek is left as it is", async () => {
    const { qc, peek } = clientWithPeek();

    await runMutation(qc, () => useCreateCommentMutation(), { feed_id: "f1", body: "hi" });

    expect(api.createComment).toHaveBeenCalledTimes(1);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.comment_count).toBe(3);
    expect(itemIn(qc, WALL_KEY, "f1")?.comment_count).toBe(3);
    expect(qc.getQueryData(PEEK_KEY)).toBe(peek);
  });

  it("a helpful mark is sent and shown; the peek is left as it is", async () => {
    const { qc, peek } = clientWithPeek();

    await runMutation(qc, () => useMarkHelpful(), { feedId: "f1", hasMarked: false });

    expect(api.markHelpful).toHaveBeenCalledTimes(1);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.viewer_has_marked).toBe(true);
    expect(itemIn(qc, GROUP_STREAM_KEY, "f1")?.helpful_count).toBe(1);
    expect(qc.getQueryData(PEEK_KEY)).toBe(peek);
  });

  it("a deleted post leaves the lists; the peek is left as it is", async () => {
    const { qc, peek } = clientWithPeek();

    await runMutation(qc, () => useDeletePostMutation(), { feedId: "f1" });

    expect(api.deleteFeedItem).toHaveBeenCalledTimes(1);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")).toBeUndefined();
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f2")).toBeDefined();
    expect(itemIn(qc, WALL_KEY, "f1")).toBeUndefined();
    expect(itemIn(qc, GROUP_STREAM_KEY, "f1")).toBeUndefined();
    expect(qc.getQueryData(PEEK_KEY)).toBe(peek);
  });
});

// ─────────────────────────────────────────────────────────────────────
// 3. The Discover panel's cold-start cards
// ─────────────────────────────────────────────────────────────────────

describe("with the Discover panel's cold-start entry cached", () => {
  function clientWithColdStart(): { qc: QueryClient; entry: ColdStartResponse } {
    const qc = newClient();
    const entry: ColdStartResponse = {
      halls: [{ slug: "general", name: "General", chain_slug: null, member_count: 3 }],
      recent_operators: [],
      hot_posts: [makeItem("f1"), makeItem("f2")],
    };
    qc.setQueryData(COLD_START_QUERY_KEY, entry);
    qc.setQueryData(HOT_FEED_QUERY_KEY, feedPages(["f1", "f2"]));
    return { qc, entry };
  }

  function card(qc: QueryClient, id: string): FeedItem | undefined {
    return qc
      .getQueryData<ColdStartResponse>(COLD_START_QUERY_KEY)
      ?.hot_posts.find((item) => item.id === id);
  }

  it("a stoke from a card is sent; the card and the lists show it, the rest is kept", async () => {
    const { qc, entry } = clientWithColdStart();

    await runMutation(qc, () => useStokeMutation(), "f1");

    expect(api.setStoke).toHaveBeenCalledTimes(1);
    expect(card(qc, "f1")?.reactions.viewer_has_stoked).toBe(true);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.reactions.viewer_has_stoked).toBe(true);
    const after = qc.getQueryData<ColdStartResponse>(COLD_START_QUERY_KEY);
    expect(after?.hot_posts[1]).toBe(entry.hot_posts[1]);
    expect(after?.halls).toBe(entry.halls);
    expect(after?.recent_operators).toBe(entry.recent_operators);
    expect(Object.keys(after ?? {}).sort()).toEqual(["halls", "hot_posts", "recent_operators"]);
  });

  it("a refused stoke shows on the card at once, then puts the card back", async () => {
    const { qc, entry } = clientWithColdStart();
    let refuse: (error: Error) => void = () => {};
    api.setStoke.mockImplementation(
      () => new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );
    const { result, unmount } = renderHook(() => useStokeMutation(), { wrapper: wrapperFor(qc) });

    let settled: Promise<unknown> = Promise.resolve();
    act(() => {
      settled = result.current.mutateAsync("f1").catch(() => undefined);
    });
    await waitFor(() => expect(card(qc, "f1")?.reactions.viewer_has_stoked).toBe(true));
    await waitFor(() => expect(api.setStoke).toHaveBeenCalledTimes(1));

    await act(async () => {
      refuse(new Error("refused"));
      await settled;
    });
    expect(qc.getQueryData(COLD_START_QUERY_KEY)).toEqual(entry);
    unmount();
  });

  it("a comment from a card is sent and counted on it", async () => {
    const { qc } = clientWithColdStart();

    await runMutation(qc, () => useCreateCommentMutation(), { feed_id: "f1", body: "hi" });

    expect(api.createComment).toHaveBeenCalledTimes(1);
    expect(card(qc, "f1")?.comment_count).toBe(3);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")?.comment_count).toBe(3);
  });

  it("a helpful mark from a card is sent and shown on it", async () => {
    const { qc } = clientWithColdStart();

    await runMutation(qc, () => useMarkHelpful(), { feedId: "f1", hasMarked: false });

    expect(api.markHelpful).toHaveBeenCalledTimes(1);
    expect(card(qc, "f1")?.viewer_has_marked).toBe(true);
    expect(card(qc, "f1")?.helpful_count).toBe(1);
  });

  it("deleting your own post removes its card; a post not on the panel leaves it as it is", async () => {
    const { qc, entry } = clientWithColdStart();

    await runMutation(qc, () => useDeletePostMutation(), { feedId: "f9" });
    expect(qc.getQueryData(COLD_START_QUERY_KEY)).toBe(entry);

    await runMutation(qc, () => useDeletePostMutation(), { feedId: "f1" });
    expect(api.deleteFeedItem).toHaveBeenCalledTimes(2);
    expect(card(qc, "f1")).toBeUndefined();
    expect(card(qc, "f2")).toEqual(entry.hot_posts[1]);
    expect(itemIn(qc, HOT_FEED_QUERY_KEY, "f1")).toBeUndefined();
    expect(qc.getQueryData<ColdStartResponse>(COLD_START_QUERY_KEY)?.halls).toBe(entry.halls);
  });
});

// ─────────────────────────────────────────────────────────────────────
// 4. One refresh of the on-screen Hot feed per action
// ─────────────────────────────────────────────────────────────────────

/**
 * Mount the real Hot feed, wait for its first page, then hand back the
 * abort signal of every later request it makes.
 */
async function mountHotFeed(qc: QueryClient): Promise<{ signals: AbortSignal[]; unmount: () => void }> {
  const signals: AbortSignal[] = [];
  api.getHotFeed.mockImplementation((_params: unknown, signal: AbortSignal) => {
    signals.push(signal);
    return Promise.resolve(feedPage(["f1"]));
  });
  const { result, unmount } = renderHook(() => useHotFeed(), { wrapper: wrapperFor(qc) });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  signals.length = 0;
  return { signals, unmount };
}

async function postReview(qc: QueryClient): Promise<void> {
  render(
    <QueryClientProvider client={qc}>
      <Composer
        variant="modal"
        onClose={vi.fn()}
        defaultMode="review"
        reviewTargetId={35}
        reviewTargetName="Fixture Validator"
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /^TRUST/ }));
  fireEvent.change(document.getElementById("composer-review-body") as HTMLTextAreaElement, {
    target: { value: "Signed every block this week." },
  });
  fireEvent.click(screen.getByRole("button", { name: "POST REVIEW" }));
  await waitFor(() => expect(api.createReview).toHaveBeenCalledTimes(1));
}

const photo = new File(["x"], "photo.png", { type: "image/png" });

const ACTIONS: ReadonlyArray<{ name: string; run: (qc: QueryClient) => Promise<void> }> = [
  {
    name: "a status post",
    run: (qc) => runMutation(qc, () => useCreatePostMutation(), { content: "hello" }),
  },
  {
    name: "a GIF post",
    run: (qc) =>
      runMutation(qc, () => useCreateGifPostMutation(), {
        url: "https://media.example/g1.gif",
      }),
  },
  {
    name: "a photo post",
    run: (qc) => runMutation(qc, () => useCreatePhotoPostMutation(), { file: photo }),
  },
  {
    name: "a photo's alt text",
    run: (qc) => runMutation(qc, () => useSetPhotoAltMutation(), { pho_id: "9", alt: "a rig" }),
  },
  { name: "blocking a member", run: (qc) => runMutation(qc, () => useBlockUser(), 7) },
  { name: "unblocking a member", run: (qc) => runMutation(qc, () => useUnblockUser(), 7) },
  {
    name: "a moderation decision",
    run: (qc) => runMutation(qc, () => useResolveAdminReport(5), "hide"),
  },
  {
    name: "undoing a moderation decision",
    run: (qc) => runMutation(qc, () => useUndoAdminReport(), "undo-token"),
  },
  { name: "a review from the composer", run: postReview },
];

describe("the on-screen Hot feed refreshes once per action", () => {
  it.each(ACTIONS)("$name: one request, not cancelled", async ({ run }) => {
    const qc = newClient();
    const hot = await mountHotFeed(qc);

    await run(qc);
    await waitFor(() => expect(hot.signals.length).toBeGreaterThan(0));
    await waitFor(() => expect(qc.isFetching({ queryKey: HOT_FEED_QUERY_KEY })).toBe(0));

    expect(hot.signals).toHaveLength(1);
    expect(hot.signals[0]?.aborted).toBe(false);
    hot.unmount();
  });
});
