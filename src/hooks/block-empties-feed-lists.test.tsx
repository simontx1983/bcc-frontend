/**
 * After a block, Home never shows that member's posts again: not from a
 * kept list, not while the fresh read runs, not when it fails, and not from
 * a read, a refused Stoke or a refused helpful mark that began before the block.
 *
 * The REAL hooks and FeedView against the app's own QueryClient; only the
 * endpoints and the card are mocked. Member 42 is the one blocked.
 */

import { QueryClientProvider, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type FeedResponse } from "@/lib/api/types";

const api = vi.hoisted(() => ({
  getFeed: vi.fn(), blockUser: vi.fn(), unblockUser: vi.fn(), setStoke: vi.fn(), markHelpful: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  getSession: async () => null,
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeed: api.getFeed }));
vi.mock("@/lib/api/stoke-endpoints", () => ({ setStoke: api.setStoke, removeStoke: vi.fn() }));
vi.mock("@/lib/api/helpful-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  markHelpful: api.markHelpful,
}));
vi.mock("@/lib/api/blocks-endpoints", () => ({
  blockUser: api.blockUser,
  unblockUser: api.unblockUser,
  getMyBlocks: vi.fn(),
}));
vi.mock("@/components/feed/HighlightStrip", () => ({ HighlightStrip: () => null }));
vi.mock("@/components/feed/DiscoverPanel", () => ({ DiscoverPanel: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { id: string } }) => <p data-testid="row">{item.id}</p>,
}));

import { createQueryClient } from "@/app/providers";
import { FeedView } from "@/components/feed/FeedView";
import { useBlockUser, useUnblockUser } from "@/hooks/useBlocks";
import { useMarkHelpful } from "@/hooks/useMarkHelpful";
import { useStokeMutation } from "@/hooks/useStoke";

const BLOCKED = 42;
const post = (id: string, userId: number) => ({
  id,
  author: { user_id: userId },
  reactions: { viewer_has_stoked: false, stoke_count: 0 },
  helpful_count: 0,
  viewer_has_marked: false,
  links: { self: `/post/${id}` },
});
const list = (...items: Array<ReturnType<typeof post>>) =>
  ({ items, pagination: { next_cursor: null, has_more: false } }) as unknown as FeedResponse;
const BEFORE = list(post("theirs", BLOCKED), post("other", 7));
const AFTER = list(post("other", 7));
const SCOPES = ["for_you", "following", "groups"] as const;

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

let client: QueryClient;
const Wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const home = () => render(<FeedView isAuthenticated />, { wrapper: Wrapper });
const rows = () => screen.queryAllByTestId("row").map((row) => row.textContent);
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const kept = (scope: string) =>
  client.getQueryData<InfiniteData<FeedResponse>>(["feed", scope])?.pages.flatMap((p) => p.items.map((i) => i.id));
async function block() {
  const { result } = renderHook(() => useBlockUser(), { wrapper: Wrapper });
  await act(async () => { await result.current.mutateAsync(BLOCKED); });
}
/** The two actions that undo themselves in the lists when refused. */
const ACTIONS = [
  { name: "a Stoke", call: api.setStoke, useAct: () => { const m = useStokeMutation(); return () => m.mutate("other"); } },
  {
    name: "a helpful mark",
    call: api.markHelpful,
    useAct: () => { const m = useMarkHelpful(); return () => m.mutate({ feedId: "other", hasMarked: false }); },
  },
];
const failed = () => new BccApiError("bcc_unavailable", "x", 503, null, null);

beforeEach(() => {
  vi.useFakeTimers();
  for (const fn of Object.values(api)) fn.mockReset();
  api.getFeed.mockResolvedValue(BEFORE);
  api.blockUser.mockResolvedValue({ ok: true, user_id: BLOCKED, state: "created" });
  api.unblockUser.mockResolvedValue({ ok: true, user_id: BLOCKED, removed: true });
  client = createQueryClient();
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
});

describe("after a block", () => {
  it.each(["For You", "Watching", "My Groups"])("%s holds none of their kept posts, also before the fresh read is back", async (tab) => {
    for (const scope of SCOPES) client.setQueryData(["feed", scope], { pages: [BEFORE], pageParams: [null] });
    await block();
    for (const scope of SCOPES) expect(kept(scope)).toBeUndefined();

    const read = deferred<FeedResponse>();
    api.getFeed.mockReturnValue(read.promise);
    home();
    fireEvent.click(screen.getByRole("tab", { name: tab }));
    await settle();
    expect(rows()).toEqual([]);

    read.resolve(AFTER);
    await settle();
    expect(rows()).toEqual(["other"]);
  });

  it("no profile keeps a post of theirs either", async () => {
    const key = ["users", "profile-posts", "dana", null];
    client.setQueryData(key, { pages: [BEFORE], pageParams: [null] });
    await block();
    expect(client.getQueryData(key)).toBeUndefined();
  });

  it("the list on screen at that moment is emptied at once and read again, once", async () => {
    home();
    await settle();
    expect(rows()).toEqual(["theirs", "other"]);

    const read = deferred<FeedResponse>();
    api.getFeed.mockReset().mockReturnValue(read.promise);
    await block();
    await settle();
    expect(rows()).toEqual([]);
    expect(api.getFeed).toHaveBeenCalledTimes(1);

    read.resolve(AFTER);
    await settle();
    expect(rows()).toEqual(["other"]);
  });

  it("a failed fresh read shows the load error with Retry, not the old posts", async () => {
    home();
    await settle();
    api.getFeed.mockReset().mockRejectedValue(failed());
    await block();
    await settle(60_000);
    expect(rows()).toEqual([]);
    expect(screen.getByText("The feed is temporarily unavailable. Try again shortly.")).toBeInTheDocument();

    api.getFeed.mockReset().mockResolvedValue(AFTER);
    fireEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    await settle();
    expect(rows()).toEqual(["other"]);
  });

  it("a read that began before the block does not bring them back", async () => {
    const early = deferred<FeedResponse>();
    api.getFeed.mockReturnValueOnce(early.promise).mockResolvedValue(AFTER);
    home();
    await settle();
    await block();
    early.resolve(BEFORE);
    await settle();
    expect(rows()).toEqual(["other"]);
  });

  it.each(ACTIONS)("$name refused after the block does not bring them back", async ({ call, useAct }) => {
    const view = home();
    await settle();
    const answer = deferred<never>();
    call.mockReturnValue(answer.promise);
    const { result } = renderHook(useAct, { wrapper: Wrapper });
    act(() => result.current());
    await settle();
    view.unmount();

    api.getFeed.mockResolvedValue(AFTER);
    await block();
    home();
    await settle();
    expect(rows()).toEqual(["other"]);

    expect(call).toHaveBeenCalledTimes(1);
    answer.reject(failed());
    await settle();
    expect(rows()).toEqual(["other"]);
    for (const scope of SCOPES) expect(kept(scope) ?? []).not.toContain("theirs");
  });

  it.each(ACTIONS)("$name refused before Home is open again leaves no list behind", async ({ call, useAct }) => {
    const view = home();
    await settle();
    const answer = deferred<never>();
    call.mockReturnValue(answer.promise);
    const { result } = renderHook(useAct, { wrapper: Wrapper });
    act(() => result.current());
    await settle();
    view.unmount();
    await block();
    expect(call).toHaveBeenCalledTimes(1);
    answer.reject(failed());
    await settle();
    // Every tab: the one Home opened on is the last one chosen.
    for (const scope of SCOPES) expect(kept(scope)).toBeUndefined();
  });
});

describe("after an unblock", () => {
  it("the kept list stays on screen while it is read again", async () => {
    api.getFeed.mockResolvedValue(AFTER);
    home();
    await settle();
    const read = deferred<FeedResponse>();
    api.getFeed.mockReset().mockReturnValue(read.promise);
    const { result } = renderHook(() => useUnblockUser(), { wrapper: Wrapper });
    await act(async () => { await result.current.mutateAsync(BLOCKED); });
    expect(rows()).toEqual(["other"]);
    read.resolve(BEFORE);
    await settle();
    expect(rows()).toEqual(["theirs", "other"]);
  });
});
