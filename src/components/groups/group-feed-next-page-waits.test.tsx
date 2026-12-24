/**
 * E-280: "Load more" on a group's wall waits for a refresh that is running,
 * as on Home (feed-next-page-waits). Before, the further page dropped the
 * refresh that follows the viewer's own post, and the post stayed away.
 *
 * The rule is the shared useNextPageAfterRefresh; its rarer cases are pinned
 * with the home feed. The real wall on the app's own QueryClient; only the
 * request is fake.
 */

import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryClient } from "@/app/providers";
import { BccApiError } from "@/lib/api/types";

const request = vi.hoisted(() => vi.fn());
const nav = vi.hoisted(() => ({ ranked: false }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.ranked ? "feed=ranked" : ""),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/halls/welders",
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  bccFetchAsClient: request,
}));
vi.mock("@/components/composer/Composer", () => ({ Composer: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { id: string } }) => <p data-testid="row">{item.id}</p>,
}));

import { GroupFeedSection } from "@/components/groups/GroupFeedSection";

/** Longer than the wait's own limit. */
const PAST_THE_LIMIT = 11_000;

/** The server's list, newest first; a page is two posts from the cursor on. */
let server: string[];
/** Posts the server leaves out for this viewer after it has cut the page. */
let hidden: Set<string>;
/** Set by a test: a further page's answer never comes. */
let pagesHang: boolean;
/** Set by a test: the first page's answer waits for this. */
let held: Promise<void> | null;
let queryClient: QueryClient;

const group = {
  id: 7, name: "Welders", type: "hall", feed_visible: true,
  viewer_membership: { is_member: true }, can_use_public_all: false, permissions: {},
} as never;
const wall = () => (
  <QueryClientProvider client={queryClient}>
    <GroupFeedSection group={group} />
  </QueryClientProvider>
);

const rows = () => screen.queryAllByTestId("row").map((row) => row.textContent);
/** Some milliseconds: a refresh and the page after it are two answers in a row. */
const settle = (ms = 50) => act(() => vi.advanceTimersByTimeAsync(ms));
const loadMore = () => screen.getByRole("button", { name: "Load more" });
const furtherReads = () => request.mock.calls.filter(([path]) => String(path).includes("cursor=")).length;

/** As useCreatePost does after a post in a group. */
async function publishOwnPost() {
  let release!: () => void;
  let refuse!: (code: string, status: number) => void;
  held = new Promise((resolve, reject) => {
    release = resolve;
    refuse = (code, status) => reject(new BccApiError(code, "no", status, null));
  });
  server = ["mine", ...server];
  request.mockClear();
  act(() => void queryClient.invalidateQueries({ queryKey: ["groups", "feed", 7] }));
  await settle();
  return {
    release: () => act(async () => release()),
    refuse: (code = "bcc_invalid_request", status = 400) => act(async () => refuse(code, status)),
  };
}

beforeEach(async () => {
  vi.useFakeTimers();
  nav.ranked = false;
  server = ["a", "b", "c", "d", "e", "f"];
  hidden = new Set();
  pagesHang = false;
  held = null;
  queryClient = createQueryClient();
  request.mockReset();
  request.mockImplementation(async (path: string) => {
    const cursor = new URLSearchParams(path.split("?")[1]).get("cursor");
    const from = cursor === null ? 0 : server.indexOf(cursor) + 1;
    const items = server.slice(from, from + 2);
    const more = from + 2 < server.length;
    if (cursor === null && held !== null) await held;
    if (cursor !== null && pagesHang) await new Promise(() => {});
    return {
      items: items.filter((id) => !hidden.has(id)).map((id) => ({ id })),
      pagination: { next_cursor: more ? items[1] : null, has_more: more },
    };
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.useRealTimers();
});

describe("Load more on a group's wall while the wall is being refreshed", () => {
  it("the viewer's own new post is on top, and the further page follows it", async () => {
    render(wall());
    await settle();
    expect(rows()).toEqual(["a", "b"]);
    const refresh = await publishOwnPost();
    fireEvent.click(loadMore());
    await settle();
    expect(furtherReads()).toBe(0);

    await refresh.release();
    await settle();
    expect(rows()).toEqual(["mine", "a", "b", "c"]);
    expect(furtherReads()).toBe(1);
  });

  it("the button stays in place and says it is busy while the page waits; more presses add nothing", async () => {
    render(wall());
    await settle();
    const refresh = await publishOwnPost();
    const button = loadMore();
    button.focus();
    expect(button).toHaveAttribute("aria-busy", "false");
    fireEvent.click(button);
    fireEvent.click(button);
    await settle();
    fireEvent.click(button);
    expect(loadMore()).toBe(button);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();

    await refresh.release();
    await settle();
    expect(furtherReads()).toBe(1);
    expect(button).toHaveAttribute("aria-busy", "false");
  });

  it.each([
    ["fails", (refresh: Awaited<ReturnType<typeof publishOwnPost>>) => refresh.refuse()],
    ["hangs", () => settle(PAST_THE_LIMIT)],
  ])("the refresh %s: the further page loads, and Load more works again", async (_name, end) => {
    render(wall());
    await settle();
    const refresh = await publishOwnPost();
    fireEvent.click(loadMore());
    await end(refresh);
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    fireEvent.click(loadMore());
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("two presses in the same moment send one request, with no refresh too", async () => {
    render(wall());
    await settle();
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

it("a refresh the server refuses for good: no further page is asked for", async () => {
  render(wall());
  await settle();
  const refresh = await publishOwnPost();
  fireEvent.click(loadMore());
  await settle();
  await refresh.refuse("bcc_permission_denied", 403);
  await settle();
  expect(furtherReads()).toBe(0);
  expect(screen.getByText("You can’t read this group’s feed.")).toBeInTheDocument();
});

it("a wall whose posts are all left out: the page it asks for by itself waits, so the first own post arrives", async () => {
  server = Array.from({ length: 20 }, (_, n) => `hidden-${n}`);
  hidden = new Set(server);
  pagesHang = true;
  render(wall());
  await settle();
  expect(furtherReads()).toBe(1);
  const refresh = await publishOwnPost();
  expect(furtherReads()).toBe(0);
  await refresh.release();
  await settle();
  expect(rows()).toEqual(["mine"]);
});

it("a page that waits on MAIN is not loaded on RANKED", async () => {
  nav.ranked = true;
  const { rerender } = render(wall());
  await settle();
  nav.ranked = false;
  rerender(wall());
  await settle();
  const refresh = await publishOwnPost();
  fireEvent.click(loadMore());
  await settle();

  held = null;
  nav.ranked = true;
  rerender(wall());
  await settle();
  await refresh.release();
  await settle();
  expect(furtherReads()).toBe(0);
  expect(loadMore()).toHaveAttribute("aria-busy", "false");
});
