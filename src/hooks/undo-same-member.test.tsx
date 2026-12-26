import { readdirSync, readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Some buttons change a list before the server answers, and put it back when
 * the server refuses. The answer can come after the member signed out, or
 * after somebody else signed in. Then nothing is put back: the lists on the
 * device are not that member's any more. The real hooks and the real API
 * client; only `fetch` and the session are stand-ins.
 */

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://bcc.test", NEXT_PUBLIC_BCC_API_URL: "https://bcc.test" },
}));
vi.mock("next-auth/react", () => {
  const session = { user: { id: "7" }, bccToken: "token", bccTokenExpiresAt: Date.now() + 10_000_000 };
  return {
    useSession: () => ({ status: "authenticated", data: session }),
    getSession: async () => session,
  };
});

import { useCreateCommentMutation, useDeleteCommentMutation, commentsListQueryKey } from "@/hooks/useComments";
import { useCommentStoke } from "@/hooks/useCommentStoke";
import { FEED_ITEM_QUERY_KEY, HOT_FEED_QUERY_KEY } from "@/hooks/useFeed";
import { HIGHLIGHTS_QUERY_KEY, useDismissHighlightMutation } from "@/hooks/useHighlights";
import { HOLDER_GROUPS_PREFS_QUERY_KEY, useUpdateHolderGroupPreferences } from "@/hooks/useHolderGroups";
import { useMarkHelpful, useMarkHelpfulComment } from "@/hooks/useMarkHelpful";
import { NFT_SELECTIONS_QUERY_KEY_ROOT, useReorderNftSelections } from "@/hooks/useNftSelections";
import { NOTIFICATIONS_QUERY_KEY, useMarkReadMutation } from "@/hooks/useNotifications";
import { useStokeMutation, useUnstokeMutation } from "@/hooks/useStoke";
import {
  __resetSessionBoundaryForTests,
  purgeViewerState,
  registerSessionTeardown,
} from "@/lib/auth/session-boundary";

const FEED = "feed_1";

let client: QueryClient;
let answer: ((response: Response) => void) | null;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const refused = () =>
  json({ error: { code: "bcc_permission_denied", message: "For the log.", status: 403 }, _meta: {} }, 403);
const accepted = () => json({ data: {}, _meta: {} }, 200);

beforeEach(() => {
  client = new QueryClient();
  answer = null;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) =>
    (init.method ?? "GET") === "GET"
      ? json({ data: { items: [], next_cursor: null }, _meta: {} }, 200)
      : new Promise<Response>((resolve) => {
          answer = resolve;
        }),
  );
  registerSessionTeardown({
    purgeQueryCache: () => client.clear(),
    purgeViewerStorage: () => "cleared",
  } as unknown as Parameters<typeof registerSessionTeardown>[0]);
});

afterEach(() => {
  __resetSessionBoundaryForTests();
  vi.unstubAllGlobals();
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

/** One member's lists. Two members see the same post, with their own marks on it. */
function fill(member: { name: string; count: number; marked: boolean }) {
  const { name, count, marked } = member;
  const post = {
    id: FEED,
    seenBy: name,
    comment_count: count,
    helpful_count: count,
    viewer_has_marked: marked,
    reactions: { stoke_count: count, viewer_has_stoked: marked },
  };
  const row = (id: string) => ({ id, seenBy: name, stoke_count: count, viewer_has_stoked: marked, helpful_count: count, viewer_has_marked: marked });
  const pages = (items: unknown[]) => ({ pages: [{ items, next_cursor: null }], pageParams: [null] });
  client.setQueryData(commentsListQueryKey(FEED, "new"), pages([row("c1"), row("c2")]));
  client.setQueryData(HOT_FEED_QUERY_KEY, pages([post]));
  client.setQueryData(FEED_ITEM_QUERY_KEY(FEED), post);
  client.setQueryData(HIGHLIGHTS_QUERY_KEY, { items: [{ id: "h1", seenBy: name }] });
  client.setQueryData(HOLDER_GROUPS_PREFS_QUERY_KEY, { auto_join: marked });
  client.setQueryData(NFT_SELECTIONS_QUERY_KEY_ROOT, { items: [{ id: 1, seenBy: name }, { id: 2, seenBy: name }] });
  client.setQueryData(NOTIFICATIONS_QUERY_KEY, pages([{ id: 1, read: false, seenBy: name }]));
}
const FIRST = { name: "first", count: 5, marked: false };
const FIRST_MARKED = { ...FIRST, marked: true };
const NEXT = { name: "next", count: 9, marked: true };

const lists = () => structuredClone(client.getQueriesData({}));

type Member = typeof FIRST;
const BUTTONS: [string, () => (() => Promise<unknown>), Member][] = [
  ["a comment", () => { const m = useCreateCommentMutation(); return () => m.mutateAsync({ feed_id: FEED, body: "Mine" }); }, FIRST],
  ["deleting a comment", () => { const m = useDeleteCommentMutation(); return () => m.mutateAsync({ feedId: FEED, commentId: "c1" }); }, FIRST],
  ["a stoke on a comment", () => { const m = useCommentStoke(FEED); return () => m.mutateAsync({ commentId: "c1", hasStoked: false }); }, FIRST],
  ["helpful on a comment", () => { const m = useMarkHelpfulComment(FEED); return () => m.mutateAsync({ commentId: "c1", hasMarked: false }); }, FIRST],
  ["helpful on a post", () => { const m = useMarkHelpful(); return () => m.mutateAsync({ feedId: FEED, hasMarked: false }); }, FIRST],
  ["a stoke", () => { const m = useStokeMutation(); return () => m.mutateAsync(FEED); }, FIRST],
  ["taking a stoke back", () => { const m = useUnstokeMutation(); return () => m.mutateAsync(FEED); }, FIRST_MARKED],
  ["closing a highlight", () => { const m = useDismissHighlightMutation(); return () => m.mutateAsync("h1"); }, FIRST],
  ["joining communities by itself", () => { const m = useUpdateHolderGroupPreferences(); return () => m.mutateAsync({ auto_join: true }); }, FIRST],
  ["the order of the NFTs", () => { const m = useReorderNftSelections(); return () => m.mutateAsync([2, 1]); }, FIRST],
  ["reading a notification", () => { const m = useMarkReadMutation(); return () => m.mutateAsync(1); }, FIRST],
];

describe.each(BUTTONS)("%s", (_name, useButton, member) => {
  /** Presses it, and stops while the server is being asked. */
  async function press() {
    fill(member);
    const before = lists();
    const { result } = renderHook(useButton, { wrapper });
    let ended = false;
    act(() => {
      result.current().then(
        () => (ended = true),
        () => (ended = true),
      );
    });
    await waitFor(() => expect(answer).not.toBeNull());
    return {
      before,
      end: async (response: Response) => {
        act(() => answer?.(response));
        await waitFor(() => expect(ended).toBe(true));
      },
    };
  }

  it("refused, for the same member: the list is as it was", async () => {
    const { before, end } = await press();
    expect(lists()).not.toEqual(before);
    await end(refused());
    expect(lists()).toEqual(before);
  });

  it.each([
    ["refused", refused],
    ["answered", accepted],
  ])("%s after the member signed out: nothing comes back", async (_how, response) => {
    const { end } = await press();
    act(() => void purgeViewerState());
    await end(response());
    expect(lists()).toEqual([]);
  });

  it("refused after somebody else signed in: their lists stay as they are", async () => {
    const { end } = await press();
    act(() => void purgeViewerState());
    fill(NEXT);
    const theirs = lists();
    await end(refused());
    expect(lists()).toEqual(theirs);
  });
});

it("every hook that changes a list first steps back through undoForThisViewer", () => {
  const files = readdirSync("src", { recursive: true })
    .map((file) => `src/${String(file).replaceAll("\\", "/")}`)
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file));
  const count = (text: string, what: RegExp) => text.match(what)?.length ?? 0;
  const found = files.flatMap((file) => {
    const text = readFileSync(file, "utf8");
    const early = count(text, /\bonMutate(: |\()/g);
    return early === 0 ? [] : [{ file, early, undone: count(text, /\bundoForThisViewer\(/g) }];
  });
  expect(found.map((entry) => entry.file)).toContain("src/hooks/useStoke.ts");
  expect(found.filter((entry) => entry.early !== entry.undone)).toEqual([]);
  // It reads all of src, which takes longer than the usual limit on a cold disk.
}, 60_000);
