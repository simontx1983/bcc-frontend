/**
 * A further page of Home waits for a refresh that is running.
 *
 * React Query runs one read per list. Asked for a further page while the
 * list is being refreshed, it drops the refresh, and with it the viewer's
 * own new post. So the page waits, but never for good: a refresh that
 * fails, is cancelled or hangs lets it through.
 *
 * The real FeedView on the app's own QueryClient; only the request is fake.
 */

import { onlineManager, QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { writeFeedListKeepingAge } from "@/hooks/writeFeedListKeepingAge";
import type { BccApiError, FeedResponse, FeedScope } from "@/lib/api/types";

const getFeed = vi.hoisted(() => vi.fn());

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://x" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
vi.mock("@/lib/api/feed-endpoints", () => ({ getFeed }));
vi.mock("@/components/feed/HighlightStrip", () => ({ HighlightStrip: () => null }));
vi.mock("@/components/feed/DiscoverPanel", () => ({ DiscoverPanel: () => null }));
vi.mock("@/components/feed/FeedItemCard", () => ({
  FeedItemCard: ({ item }: { item: { id: string } }) => <p data-testid="row">{item.id}</p>,
}));

const MINUTE = 60_000;
/** Longer than the wait's own limit. */
const PAST_THE_LIMIT = 11_000;

/** The server's list, newest first; a page is two posts from the cursor on. */
let server: string[];
/** Posts the server leaves out for this viewer after it has cut the page. */
let hidden: Set<string>;
/** Set by a test to answer the first page itself: the refresh's read. */
let refreshAnswer: ((page: FeedResponse) => Promise<FeedResponse>) | null;
/** Set by a test: the server refuses every further page. */
let refusePages: boolean;

function pageFrom(cursor: string | null | undefined): FeedResponse {
  const from = typeof cursor === "string" ? server.indexOf(cursor) + 1 : 0;
  const items = server.slice(from, from + 2);
  const more = from + 2 < server.length;
  return {
    items: items.filter((id) => !hidden.has(id)).map((id) => ({ id })),
    pagination: { next_cursor: more ? items[items.length - 1] : null, has_more: more },
  } as unknown as FeedResponse;
}

/** What the sentinel at the end of the list is watched with. */
let watching: Set<() => void>;
const reachTheEnd = () => act(() => [...watching].forEach((seen) => seen()));

let queryClient: QueryClient;
let Home: () => React.ReactElement;
let ApiError: typeof BccApiError;

const rows = () => screen.queryAllByTestId("row").map((row) => row.textContent);
/** Some milliseconds: a refresh and the page after it are two answers in a row. */
const settle = (ms = 50) => act(() => vi.advanceTimersByTimeAsync(ms));
const loadMore = () => screen.queryByRole("button", { name: "Load more" });
const furtherReads = () => getFeed.mock.calls.filter(([, params]) => typeof params.cursor === "string").length;

/** As useCreatePost does after the viewer's own post. */
async function publishOwnPost() {
  server = ["mine", ...server];
  getFeed.mockClear();
  act(() => void queryClient.invalidateQueries({ queryKey: ["feed"] }));
  await settle();
}

/** A refresh whose answer the test lets through, refuses, or never gives. */
function holdTheRefresh() {
  let answer!: () => void;
  let refuse!: (code: string, status: number) => void;
  refreshAnswer = (page) =>
    new Promise((resolve, reject) => {
      answer = () => resolve(page);
      refuse = (code, status) => reject(new ApiError(code, "no", status, null));
    });
  return {
    answer: () => act(async () => answer()),
    refuse: (code = "bcc_invalid_request", status = 400) => act(async () => refuse(code, status)),
  };
}

beforeEach(async () => {
  vi.useFakeTimers();
  server = ["a", "b", "c", "d", "e", "f"];
  hidden = new Set();
  refreshAnswer = null;
  refusePages = false;
  watching = new Set();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      private readonly seen: () => void;
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        this.seen = () => callback([{ isIntersecting: true }]);
      }
      observe() {
        watching.add(this.seen);
      }
      disconnect() {
        watching.delete(this.seen);
      }
    },
  );
  getFeed.mockReset();
  getFeed.mockImplementation((_scope: FeedScope, params: { cursor?: string | null }) => {
    const page = pageFrom(params.cursor);
    if (refusePages && typeof params.cursor === "string") {
      return Promise.reject(new ApiError("bcc_invalid_request", "no", 400, null));
    }
    return typeof params.cursor !== "string" && refreshAnswer ? refreshAnswer(page) : Promise.resolve(page);
  });
  // The chosen tab lives as long as the page load, so each case gets its own.
  vi.resetModules();
  const { FeedView } = await import("@/components/feed/FeedView");
  const { createQueryClient } = await import("@/app/providers");
  ApiError = (await import("@/lib/api/types")).BccApiError;
  queryClient = createQueryClient();
  Home = function Home() {
    return (
      <QueryClientProvider client={queryClient}>
        <FeedView isAuthenticated />
      </QueryClientProvider>
    );
  };
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function openHome() {
  const home = render(<Home />);
  await settle();
  expect(rows()).toEqual(["a", "b"]);
  return home;
}

/** Opens a post for some minutes and comes back. */
async function leaveAndComeBack(home: { unmount: () => void }) {
  refreshAnswer = null;
  home.unmount();
  await settle(5 * MINUTE);
  render(<Home />);
  await settle();
}

const ways: [string, () => void][] = [
  ["reaching the end", () => void reachTheEnd()],
  ["pressing Load more", () => void fireEvent.click(loadMore()!)],
];

describe("the viewer's own new post, with a further page asked for during the refresh", () => {
  it.each(ways)("%s: the post is on top at once, the further page follows, and both are there on return", async (_name, ask) => {
    const home = await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    ask();
    await settle();
    expect(furtherReads()).toBe(0);

    await refresh.answer();
    await settle();
    expect(rows()).toEqual(["mine", "a", "b", "c"]);
    expect(furtherReads()).toBe(1);

    await leaveAndComeBack(home);
    expect(rows()).toEqual(["mine", "a", "b", "c"]);
  });
});

describe("while the further page waits", () => {
  it.each(ways)("%s: the reader sees the loading state, and no button", async (_name, ask) => {
    await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    // The refresh alone changes nothing at the end of the list.
    expect(loadMore()).not.toBeNull();
    expect(screen.queryByRole("status")).toBeNull();

    ask();
    await settle();
    expect(loadMore()).toBeNull();
    expect(screen.getByRole("status")).toBeInTheDocument();
    // The posts stay.
    expect(rows()).toEqual(["a", "b"]);

    await refresh.answer();
    await settle();
    expect(loadMore()).not.toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("one request, however often it is asked for", () => {
  it("the end reached and Load more pressed during a refresh", async () => {
    await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    act(() => {
      [...watching].forEach((seen) => seen());
      fireEvent.click(loadMore()!);
    });
    reachTheEnd();
    // A new watcher reports at once when the end is still in view.
    const watcher = vi.spyOn(watching, "add").mockImplementation((seen) => {
      seen();
      return Set.prototype.add.call(watching, seen) as Set<() => void>;
    });
    await refresh.answer();
    await settle();
    watcher.mockRestore();
    expect(getFeed.mock.calls.filter(([, params]) => params.cursor === "a")).toHaveLength(1);
  });

  it("the end reached and Load more pressed in the same moment, with no refresh", async () => {
    await openHome();
    getFeed.mockClear();
    act(() => {
      [...watching].forEach((seen) => seen());
      fireEvent.click(loadMore()!);
    });
    await settle();
    expect(getFeed).toHaveBeenCalledTimes(1);
    expect(rows()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("a refresh that doesn't arrive never blocks the further page", () => {
  const ends: [string, (refresh: ReturnType<typeof holdTheRefresh>) => Promise<unknown>][] = [
    ["fails", (refresh) => refresh.refuse()],
    ["is cancelled", () => act(() => queryClient.cancelQueries({ queryKey: ["feed"] }))],
    ["hangs", () => settle(PAST_THE_LIMIT)],
  ];

  it.each(ends)("the refresh %s: the page loads, Load more works again, and the new post is there on return", async (_name, end) => {
    const home = await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    reachTheEnd();
    await settle();
    expect(furtherReads()).toBe(0);

    await end(refresh);
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    expect(furtherReads()).toBe(1);

    fireEvent.click(loadMore()!);
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d", "e", "f"]);

    // The refresh never came, so the list is still due for one.
    await leaveAndComeBack(home);
    expect(rows()[0]).toBe("mine");
  });

  it("a comment lands first, then the refresh is cancelled: the new post is still there on return", async () => {
    const home = await openHome();
    holdTheRefresh();
    await publishOwnPost();
    // The comment's write. A cancelled read goes back to this state, which
    // holds the mark as age 0 only.
    act(() => {
      const query = queryClient.getQueryCache().find({ queryKey: ["feed", "for_you"] })!;
      writeFeedListKeepingAge(queryClient, query, { ...(query.state.data as object) });
    });
    reachTheEnd();
    await settle();
    await act(() => queryClient.cancelQueries({ queryKey: ["feed"] }));
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    await leaveAndComeBack(home);
    expect(rows()[0]).toBe("mine");
  });

  it("a refresh the server refuses for good: no further page is asked for", async () => {
    await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    reachTheEnd();
    await settle();
    await refresh.refuse("bcc_permission_denied", 403);
    await settle();
    expect(furtherReads()).toBe(0);
    expect(rows()).toEqual([]);
    expect(screen.getByText("You can’t read this feed.")).toBeInTheDocument();
  });

  it("a slow refresh gets its time: nothing is dropped after some seconds", async () => {
    await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    reachTheEnd();
    await settle(8_000);
    expect(furtherReads()).toBe(0);
    await refresh.answer();
    await settle();
    expect(rows()).toEqual(["mine", "a", "b", "c"]);
  });
});

describe("a list whose posts are all left out for this viewer", () => {
  beforeEach(() => {
    server = Array.from({ length: 20 }, (_, n) => `hidden-${n}`);
    hidden = new Set(server);
  });

  it("the page it asks for by itself waits, so the viewer's first own post arrives", async () => {
    // The first further page is still on its way when the post is published.
    getFeed.mockImplementation((_scope: FeedScope, params: { cursor?: string | null }) =>
      typeof params.cursor === "string" ? new Promise(() => {}) : Promise.resolve(pageFrom(null)),
    );
    render(<Home />);
    await settle();
    expect(furtherReads()).toBe(1);
    getFeed.mockImplementation((_scope: FeedScope, params: { cursor?: string | null }) =>
      typeof params.cursor === "string" ? new Promise(() => {}) : refreshAnswer!(pageFrom(null)),
    );
    const refresh = holdTheRefresh();
    await publishOwnPost();
    expect(furtherReads()).toBe(0);
    await refresh.answer();
    await settle();
    expect(rows()).toEqual(["mine"]);
  });

  it("past its bound, Load more stays in place and says it is busy while it waits", async () => {
    render(<Home />);
    await settle(200);
    const button = loadMore()!;
    expect(button).toHaveAttribute("aria-busy", "false");
    const refresh = holdTheRefresh();
    await publishOwnPost();
    fireEvent.click(button);
    await settle();
    expect(loadMore()).toBe(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(furtherReads()).toBe(0);
    await refresh.answer();
    await settle(200);
    expect(rows()).toEqual(["mine"]);
  });
});

it("a page that waits on one tab is not loaded on another", async () => {
  await openHome();
  fireEvent.click(screen.getByRole("tab", { name: "Watching" }));
  await settle();
  fireEvent.click(screen.getByRole("tab", { name: "For You" }));
  await settle();
  const refresh = holdTheRefresh();
  await publishOwnPost();
  fireEvent.click(loadMore()!);
  await settle();
  // Watching isn't on screen, so it wasn't refreshed; it holds its first page.
  refreshAnswer = null;
  getFeed.mockClear();
  fireEvent.click(screen.getByRole("tab", { name: "Watching" }));
  await settle();
  await refresh.answer();
  await settle();
  expect(furtherReads()).toBe(0);
  expect(loadMore()).not.toBeNull();

  fireEvent.click(screen.getByRole("tab", { name: "For You" }));
  await settle();
  expect(furtherReads()).toBe(0);
  expect(rows()).toEqual(["mine", "a"]);
});

describe("a further page that fails, and then loads on Retry", () => {
  const failThenRetry = async () => {
    refusePages = true;
    fireEvent.click(loadMore()!);
    await settle();
    refusePages = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await settle();
  };

  it("does not make the list due for a refresh", async () => {
    const home = await openHome();
    await failThenRetry();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    getFeed.mockClear();
    await leaveAndComeBack(home);
    expect(getFeed).not.toHaveBeenCalled();
  });

  it("does not hide that a refresh was due before it", async () => {
    const home = await openHome();
    const refresh = holdTheRefresh();
    await publishOwnPost();
    await refresh.refuse();
    await settle();
    await failThenRetry();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    await leaveAndComeBack(home);
    expect(rows()[0]).toBe("mine");
  });

  it("nor that a refresh begun after the failure was cancelled before Retry", async () => {
    const home = await openHome();
    refusePages = true;
    fireEvent.click(loadMore()!);
    await settle();
    refusePages = false;
    holdTheRefresh();
    await publishOwnPost();
    // What a Stoke does. The list goes back to its state before the refresh,
    // the failed page included.
    await act(() => queryClient.cancelQueries({ queryKey: ["feed"] }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d"]);
    await leaveAndComeBack(home);
    expect(rows()[0]).toBe("mine");
  });

  it("nor that one became due after it", async () => {
    const home = await openHome();
    await failThenRetry();
    refusePages = true;
    fireEvent.click(loadMore()!);
    await settle();
    refusePages = false;
    const refresh = holdTheRefresh();
    await publishOwnPost();
    await refresh.refuse();
    await settle();
    fireEvent.click(loadMore()!);
    await settle();
    expect(rows()).toEqual(["a", "b", "c", "d", "e", "f"]);
    await leaveAndComeBack(home);
    expect(rows()[0]).toBe("mine");
  });
});

it("Load more pressed offline: the held refresh arrives, and the list is not read once more on return", async () => {
  const home = await openHome();
  try {
    onlineManager.setOnline(false);
    await publishOwnPost();
    fireEvent.click(loadMore()!);
    await settle();
    expect(getFeed).not.toHaveBeenCalled();
    act(() => onlineManager.setOnline(true));
    await settle();
  } finally {
    onlineManager.setOnline(true);
  }
  expect(rows()[0]).toBe("mine");
  getFeed.mockClear();
  await leaveAndComeBack(home);
  expect(getFeed).not.toHaveBeenCalled();
});

it("a list that isn't due for a refresh is not read again on return", async () => {
  const home = await openHome();
  fireEvent.click(loadMore()!);
  await settle();
  getFeed.mockClear();
  await leaveAndComeBack(home);
  expect(getFeed).not.toHaveBeenCalled();
});
