/**
 * E-280: "Load more" waits for a refresh that is running on the two other
 * lists with a composer above them: a validator page's posts and a member's
 * own profile. Same rule as Home (feed-next-page-waits) and a group's wall
 * (group-feed-next-page-waits); its rarer cases are pinned with those two.
 *
 * The real panels on the app's own QueryClient; only the request is fake.
 */

import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryClient } from "@/app/providers";
import { BccApiError } from "@/lib/api/types";

const request = vi.hoisted(() => vi.fn());
const viewer = vi.hoisted(() => ({ handle: null as string | null }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({
  useSession: () =>
    viewer.handle === null
      ? { data: null, status: "unauthenticated" }
      : { data: { user: { handle: viewer.handle } }, status: "authenticated" },
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  bccFetchAsClient: request,
}));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { id: string } }) => <p data-testid="row">{item.id}</p>,
}));

import { PageStreamPanel } from "@/components/entity/panels/PageStreamPanel";
import { ActivityPanel } from "@/components/profile/panels/ActivityPanel";

/** Longer than the wait's own limit. */
const PAST_THE_LIMIT = 11_000;

/** The server's list, newest first; a page is two posts from the cursor on. */
let server: string[];
/** Set by a test: the first page's answer waits for this. */
let held: Promise<void> | null;
let queryClient: QueryClient;

const rows = () => screen.queryAllByTestId("row").map((row) => row.textContent);
/** Some milliseconds: a refresh and the page after it are two answers in a row. */
const settle = (ms = 50) => act(() => vi.advanceTimersByTimeAsync(ms));
const loadMore = () => screen.getByRole("button", { name: "Load more" });
const furtherReads = () => request.mock.calls.filter(([path]) => String(path).includes("cursor=")).length;

/** As useCreatePost does after every post. */
async function publishOwnPost() {
  let release!: () => void;
  let refuse!: (code: string, status: number) => void;
  held = new Promise((resolve, reject) => {
    release = resolve;
    refuse = (code, status) => reject(new BccApiError(code, "no", status, null));
  });
  server = ["mine", ...server];
  request.mockClear();
  act(() => {
    void queryClient.invalidateQueries({ queryKey: ["feed"] });
    void queryClient.invalidateQueries({ queryKey: ["users", "activity"] });
  });
  await settle();
  return {
    release: () => act(async () => release()),
    refuse: (code = "bcc_invalid_request", status = 400) => act(async () => refuse(code, status)),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  viewer.handle = "member-1";
  server = ["a", "b", "c", "d", "e", "f"];
  held = null;
  queryClient = createQueryClient();
  request.mockReset();
  request.mockImplementation(async (path: string) => {
    const cursor = new URLSearchParams(path.split("?")[1]).get("cursor");
    const from = cursor === null ? 0 : server.indexOf(cursor) + 1;
    const items = server.slice(from, from + 2);
    const more = from + 2 < server.length;
    if (cursor === null && held !== null) await held;
    return {
      items: items.map((id) => ({ id })),
      pagination: { next_cursor: more ? items[1] : null, has_more: more },
    };
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.useRealTimers();
});

describe.each([
  [
    "a validator page",
    (n: number) => (
      <PageStreamPanel
        pageId={n}
        pageName="Sample"
        canPost
        unclaimed={false}
        emptyState={{ title: "Nothing yet", body: "" }}
      />
    ),
  ],
  ["the member's own profile", (n: number) => <ActivityPanel handle={`member-${n}`} isOwner />],
])("Load more on %s while the posts are being refreshed", (_name, panel) => {
  const list = (n: number) => <QueryClientProvider client={queryClient}>{panel(n)}</QueryClientProvider>;
  const show = async () => {
    const view = render(list(1));
    await settle();
    expect(rows()).toEqual(["a", "b"]);
    return view;
  };

  it("the viewer's own new post is on top, and the further page follows it", async () => {
    await show();
    const refresh = await publishOwnPost();
    fireEvent.click(loadMore());
    await settle();
    expect(screen.getByRole("button", { name: "Loading…" })).toBeDisabled();
    await refresh.release();
    await settle();
    expect(rows()).toEqual(["mine", "a", "b", "c"]);
    expect(furtherReads()).toBe(1);
  });

  it.each([
    ["fails", (refresh: Awaited<ReturnType<typeof publishOwnPost>>) => refresh.refuse()],
    ["hangs", () => settle(PAST_THE_LIMIT)],
  ])("the refresh %s: the further page loads, and Load more works again", async (_end, end) => {
    await show();
    const refresh = await publishOwnPost();
    fireEvent.click(loadMore());
    await end(refresh);
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    fireEvent.click(loadMore());
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("a refresh the server refuses for good: no further page is asked for", async () => {
    await show();
    const refresh = await publishOwnPost();
    fireEvent.click(loadMore());
    await settle();
    await refresh.refuse("bcc_permission_denied", 403);
    await settle();
    expect(furtherReads()).toBe(0);
  });

  it("a page that waits on one list is not loaded on the next", async () => {
    const { rerender } = await show();
    rerender(list(2));
    await settle();
    rerender(list(1));
    await settle();
    const refresh = await publishOwnPost();
    fireEvent.click(loadMore());
    await settle();
    held = null;
    rerender(list(2));
    await settle();
    await refresh.release();
    await settle();
    expect(furtherReads()).toBe(0);
    expect(loadMore()).toBeEnabled();
  });

  it("two presses in the same moment send one request, with no refresh too", async () => {
    await show();
    request.mockClear();
    act(() => {
      loadMore().click();
      loadMore().click();
    });
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
    expect(rows()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("a member's posts and the copy the browser may keep for 15 seconds", () => {
  it.each([
    ["the viewer's own", "member-1", { cache: "no-store" }],
    ["somebody else's", "member-2", {}],
    ["read by a signed-out visitor", null, {}],
  ])("%s", async (_name, signedInAs, expected) => {
    // The profile on screen is member-1's.
    viewer.handle = signedInAs;
    render(
      <QueryClientProvider client={queryClient}>
        <ActivityPanel handle="member-1" />
      </QueryClientProvider>,
    );
    await settle();
    expect(request.mock.calls).toEqual([
      [expect.any(String), { method: "GET", signal: expect.anything(), ...expected }],
    ]);
  });
});
