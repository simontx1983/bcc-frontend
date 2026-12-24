/**
 * A Stoke, a helpful mark or a comment changes one post in the kept lists,
 * and a watch changes the card attached to one. It is not a read of the list, so it must not make the list look
 * freshly read: the ten minutes keep running, and a list that is marked for
 * a fresh read (after watching somebody, or your own new post) stays marked.
 * A list that doesn't hold the post is not written at all.
 *
 * The REAL hooks against the app's own QueryClient; only endpoints are mocked.
 */

import { QueryClientProvider, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedResponse } from "@/lib/api/types";

const api = vi.hoisted(() => ({
  getFeed: vi.fn(), setStoke: vi.fn(), markHelpful: vi.fn(), createComment: vi.fn(), createPost: vi.fn(), watchCard: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
}));
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeed: api.getFeed }));
vi.mock("@/lib/api/stoke-endpoints", () => ({ setStoke: api.setStoke, removeStoke: vi.fn() }));
vi.mock("@/lib/api/helpful-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  markHelpful: api.markHelpful,
}));
vi.mock("@/lib/api/comment-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createComment: api.createComment,
}));
vi.mock("@/lib/api/posts-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createPost: api.createPost,
}));
vi.mock("@/lib/api/watching-endpoints", () => ({ watchCard: api.watchCard, unwatchCard: vi.fn() }));

import { createQueryClient } from "@/app/providers";
import { useFeed } from "@/hooks/useFeed";
import { useCreateCommentMutation } from "@/hooks/useComments";
import { useCreatePostMutation } from "@/hooks/useCreatePost";
import { removeFeedItem } from "@/hooks/useFeedCache";
import { useMarkHelpful } from "@/hooks/useMarkHelpful";
import { useStokeMutation } from "@/hooks/useStoke";
import { useWatchMutation } from "@/hooks/useWatch";

const MINUTE = 60_000;
const WATCHING = ["feed", "following"];
const STOKED = { viewer_has_stoked: true, stoke_count: 1 };
const LIST = {
  items: [{ id: "in-list", reactions: { viewer_has_stoked: false, stoke_count: 0 }, helpful_count: 0, viewer_has_marked: false, comment_count: 0,
    attached_card: { card_kind: "validator", id: 501, viewer_is_watching: false, viewer_watch: null } }],
  pagination: { next_cursor: null, has_more: false },
} as unknown as FeedResponse;

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const openWatching = () => renderHook(() => useFeed("following"), { wrapper });
const kept = () => client.getQueryData<InfiniteData<FeedResponse>>(WATCHING)?.pages[0]?.items[0];

/** Run one mutation of `useHook` to its end. */
async function run<V>(useHook: () => { mutateAsync: (vars: V) => Promise<unknown> }, vars: V): Promise<void> {
  const { result, unmount } = renderHook(useHook, { wrapper });
  await act(async () => { await result.current.mutateAsync(vars).catch(() => {}); });
  unmount();
}
const watch = (kind: "member" | "validator", id: number) => run(() => useWatchMutation(), { target_kind: kind, target_id: id });

/** The changes to one post, each through its own hook. */
const PATCHES: ReadonlyArray<[string, (id: string) => Promise<void>]> = [
  ["a Stoke", (id) => run(() => useStokeMutation(), id)],
  ["a refused Stoke", (id) => {
    api.setStoke.mockRejectedValue(new Error("refused"));
    return run(() => useStokeMutation(), id);
  }],
  ["a helpful mark", (id) => run(() => useMarkHelpful(), { feedId: id, hasMarked: false })],
  ["a comment", (id) => run(() => useCreateCommentMutation(), { feed_id: id, body: "hi" })],
];
const MARKS: ReadonlyArray<[string, () => Promise<void>]> = [
  ["watching somebody", () => watch("member", 42)],
  ["your own new post", () => run(() => useCreatePostMutation(), { content: "mine" })],
];

beforeEach(() => {
  vi.useFakeTimers();
  api.getFeed.mockReset().mockResolvedValue(LIST);
  api.setStoke.mockReset().mockResolvedValue(STOKED);
  api.markHelpful.mockReset().mockResolvedValue({ helpful_count: 1, viewer_has_marked: true });
  api.createComment.mockReset().mockResolvedValue({ comment: { id: "comment_1" } });
  api.createPost.mockReset().mockResolvedValue({ id: 1 });
  api.watchCard.mockReset().mockResolvedValue({ status: "watched", item: { follow_id: 7, follow_source: "peepso" } });
  client = createQueryClient();
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
});

describe.each(PATCHES)("%s", (_name, patch) => {
  it.each(
    MARKS.flatMap(([after, mark]) => [
      { after, mark, id: "in-list", where: "in the list" },
      { after, mark, id: "elsewhere", where: "not in the list" },
    ]),
  )("on a post $where, after $after: the tab is still read again", async ({ mark, id }) => {
    const tab = openWatching();
    await settle();
    tab.unmount();
    await mark();
    api.getFeed.mockClear();

    await patch(id);
    expect(api.getFeed).not.toHaveBeenCalled();
    openWatching();
    await settle();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
  });

  it("every few minutes: the list is still read again at ten minutes", async () => {
    openWatching().unmount();
    await settle();
    const tab = openWatching();
    await settle();
    api.getFeed.mockClear();
    for (const minute of [3, 6, 9]) {
      await settle(3 * MINUTE);
      await patch("in-list");
      expect(api.getFeed, `at ${minute} minutes`).not.toHaveBeenCalled();
    }
    tab.unmount();
    openWatching().unmount();
    await settle();
    expect(api.getFeed).not.toHaveBeenCalled();
    await settle(2 * MINUTE);
    openWatching();
    await settle();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
  });

  it("does not write a list that doesn't hold the post", async () => {
    openWatching();
    await settle();
    const before = client.getQueryState(WATCHING);
    await patch("elsewhere");
    expect(client.getQueryState(WATCHING)?.dataUpdateCount).toBe(before?.dataUpdateCount);
    expect(client.getQueryData(WATCHING)).toBe(before?.data);
  });
});

describe("the changed post itself", () => {
  it("shows its new counts at once, also in a list that is marked", async () => {
    const tab = openWatching();
    await settle();
    tab.unmount();
    await watch("member", 42);
    for (const [name, patch] of PATCHES) if (name !== "a refused Stoke") await patch("in-list");
    expect(kept()).toMatchObject({ reactions: STOKED, helpful_count: 1, viewer_has_marked: true, comment_count: 1 });
    expect(client.getQueryState(WATCHING)?.isInvalidated).toBe(true);
  });

  it("is put back as it was when the Stoke is refused", async () => {
    openWatching();
    await settle();
    let refuse!: (reason: Error) => void;
    api.setStoke.mockReturnValue(new Promise((_yes, no) => { refuse = no; }));
    const { result } = renderHook(() => useStokeMutation(), { wrapper });
    act(() => result.current.mutate("in-list"));
    await settle();
    expect(kept()?.reactions.stoke_count).toBe(1);
    refuse(new Error("refused"));
    await settle();
    expect(kept()).toEqual(LIST.items[0]);
  });

  it("leaves the list when it is deleted, and the list keeps its age", async () => {
    openWatching();
    await settle(MINUTE);
    const age = client.getQueryState(WATCHING)?.dataUpdatedAt;
    act(() => removeFeedItem(client, "in-list"));
    expect(kept()).toBeUndefined();
    expect(client.getQueryState(WATCHING)?.dataUpdatedAt).toBe(age);
  });
});

it("a watch changes the card attached to a post and keeps the age and mark of the other tabs", async () => {
  const FOR_YOU = ["feed", "for_you"];
  const tab = renderHook(() => useFeed("for_you"), { wrapper });
  await settle(MINUTE);
  tab.unmount();
  const age = client.getQueryState(FOR_YOU)?.dataUpdatedAt;
  await run(() => useCreatePostMutation(), { content: "mine" });
  await watch("validator", 501);
  const after = client.getQueryState<InfiniteData<FeedResponse>>(FOR_YOU);
  expect(after?.data?.pages[0]?.items[0]?.attached_card?.viewer_is_watching).toBe(true);
  expect(after?.dataUpdatedAt).toBe(age);
  expect(after?.isInvalidated).toBe(true);
});
