/**
 * F-324 — when a post counts as viewed, and how the beacon is sent.
 *
 *   - viewed = at least 50% on screen for 1 s without a break, tab visible;
 *   - one beacon per mounted post, none for a quick scroll past;
 *   - a click on the author's own profile link is a `profile_visit`;
 *   - views are sent in batches through bccFetch (never a token refresh or
 *     a sign-out), at most two at a time, one flush at a time, with a
 *     signed-in reader's token reused between flushes; a failure is
 *     swallowed: a lost view never breaks a render;
 *   - a view goes without a token only when the reader is known to be
 *     signed out. getSession() resolves null for a failed read too, so a
 *     null after a viewer was on screen, a teardown, or a session the app
 *     can't confirm HOLDS the batch for the next flush, and a view from a
 *     viewer who has since left is never sent.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Client from "@/lib/api/client";
import type { PostViewSource } from "@/lib/api/types";
import type * as Boundary from "@/lib/auth/session-boundary";
import {
  __resetSessionIdentityForTests,
  markProvenAnonymous,
  markProvenViewer,
  noteEstablishedViewer,
} from "@/lib/auth/session-identity";

const fetchMock = vi.hoisted(() => vi.fn());
const getSessionMock = vi.hoisted(() => vi.fn());
const ending = vi.hoisted(() => vi.fn(() => false));
const unknown = vi.hoisted(() => vi.fn(() => false));
/** The viewer epoch; a departure (sign-out, account switch) moves it. */
const boundary = vi.hoisted(() => ({ epoch: 0 }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ getSession: getSessionMock }));
vi.mock("@/lib/api/client", async (importActual) => ({
  ...(await importActual<typeof Client>()),
  bccFetch: fetchMock,
}));
vi.mock("@/lib/auth/session-boundary", async (importActual) => ({
  ...(await importActual<typeof Boundary>()),
  isEndingSession: ending,
  isSessionUnknown: unknown,
  currentViewerEpoch: () => boundary.epoch,
  isStaleEpoch: (epoch: number) => epoch !== boundary.epoch,
}));

const { usePostProfileVisit, usePostViewBeacon, resetPostViewObserverForTests, VIEW_DWELL_MS } = await import(
  "@/hooks/usePostViewBeacon"
);
const {
  POST_VIEW_FLUSH_MS,
  POST_VIEW_QUEUE_MAX,
  POST_VIEW_SEND_CONCURRENCY,
  POST_VIEW_TOKEN_REUSE_MS,
  flushPostViews,
  resetPostViewBeaconForTests,
  sendPostView,
} = await import("@/lib/api/post-view-endpoints");
const { BccApiError } = await import("@/lib/api/types");

/** The fake screen's height, in px. */
const SCREEN = 1000;

/**
 * Behaves as a real IntersectionObserver does where it matters here: it
 * reports an element only when its visible share crosses one of the
 * observer's own thresholds, and an entry carries the visible part's
 * height and the screen's, so a post taller than the screen is modelled.
 */
class FakeIO {
  static instances: FakeIO[] = [];
  readonly observed = new Set<Element>();
  readonly thresholds: number[];
  /** Per element, how many thresholds it was last reported past. */
  private readonly reported = new Map<Element, number>();
  constructor(
    private readonly cb: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    const t = options?.threshold ?? 0;
    this.thresholds = typeof t === "number" ? [t] : [...t];
    FakeIO.instances.push(this);
  }
  observe(el: Element) {
    this.observed.add(el);
  }
  unobserve(el: Element) {
    this.observed.delete(el);
    this.reported.delete(el);
  }
  disconnect() {
    this.observed.clear();
    this.reported.clear();
  }
  /** `visible` px of an element `height` px tall are on screen. */
  place(el: Element, height: number, visible: number) {
    if (!this.observed.has(el)) return;
    const isIntersecting = visible > 0;
    const ratio = height > 0 ? visible / height : 0;
    const past = this.thresholds.filter((t) => (t === 0 ? isIntersecting : ratio >= t)).length;
    if (this.reported.get(el) === past) return;
    this.reported.set(el, past);
    this.cb(
      [
        {
          target: el,
          isIntersecting,
          intersectionRatio: ratio,
          intersectionRect: { height: visible },
          rootBounds: { height: SCREEN },
        } as unknown as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
  /** A post shorter than the screen, with this share of it showing (0 = off screen). */
  show(el: Element, ratio: number) {
    this.place(el, 200, 200 * ratio);
  }
}

let visibility: DocumentVisibilityState = "visible";
function setVisibility(v: DocumentVisibilityState) {
  visibility = v;
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

/** A mention of someone else, inside the same header. */
const OTHER_PROFILE = "/u/bob";

/** `source={null}` = a surface that does not count (an explicit undefined would take the default). */
function Post({ id = "feed_42", source = "feed", handle = "alice" }: { id?: string; source?: PostViewSource | null; handle?: string }) {
  const ref = useRef<HTMLElement>(null);
  const s = source === null ? undefined : source;
  usePostViewBeacon(ref, id, s);
  const onHeaderClick = usePostProfileVisit(id, handle, s);
  const stay = (e: React.MouseEvent) => e.preventDefault(); // jsdom does not navigate
  return (
    <article ref={ref} data-testid={id}>
      <header onClick={onHeaderClick}>
        <a href={`/u/${handle}`} onClick={stay}>
          Alice
        </a>
        <a href={OTHER_PROFILE} onClick={stay}>
          @bob
        </a>
        <span>plain text</span>
      </header>
    </article>
  );
}

const io = () => {
  const o = FakeIO.instances[0];
  if (o === undefined) throw new Error("no observer");
  return o;
};
const dwell = (ms = VIEW_DWELL_MS) => act(() => vi.advanceTimersByTime(ms));
const flush = () => act(async () => vi.advanceTimersByTimeAsync(POST_VIEW_FLUSH_MS));
interface ViewCall {
  path: string;
  method?: string;
  token?: string | null;
  body?: unknown;
}
const viewCalls = (): ViewCall[] =>
  fetchMock.mock.calls.map(([path, opts]) => ({ path: path as string, ...(opts as Omit<ViewCall, "path">) }));

beforeEach(() => {
  vi.useFakeTimers();
  FakeIO.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIO);
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  fetchMock.mockReset().mockResolvedValue(undefined);
  getSessionMock.mockReset().mockResolvedValue({ bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 });
  ending.mockReset().mockReturnValue(false);
  unknown.mockReset().mockReturnValue(false);
  boundary.epoch = 0;
});

afterEach(() => {
  cleanup();
  resetPostViewObserverForTests();
  resetPostViewBeaconForTests();
  __resetSessionIdentityForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("a post counts as viewed after 1 s at 50%, tab visible", () => {
  it("50% for a full second → one view beacon, with its source and the bare act_id", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 0.5));
    dwell(VIEW_DWELL_MS - 1);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(1);
    await flush();
    expect(viewCalls()).toEqual([{ path: "posts/42/view", method: "POST", token: "tok", body: { source: "feed" } }]);
  });

  it("scrolled past in under a second → nothing; the second has to be continuous", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    act(() => io().show(el, 1));
    dwell(800);
    act(() => io().show(el, 0));
    dwell(800);
    act(() => io().show(el, 1));
    dwell(800);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(200);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("less than half on screen never counts", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 0.49));
    dwell(5_000);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a post taller than two screens counts once it fills half the screen, though half of it never shows", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    const tall = 4 * SCREEN;
    act(() => io().place(el, tall, 0));
    act(() => io().place(el, tall, 100)); // its top edge: a tenth of the screen
    dwell(5_000);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    act(() => io().place(el, tall, 600)); // 60% of the screen, only 15% of the post
    dwell(VIEW_DWELL_MS);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("a tall post filling less than half the screen never counts", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    act(() => io().place(el, 4 * SCREEN, 0));
    act(() => io().place(el, 4 * SCREEN, 450));
    dwell(5_000);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a hidden tab stops the clock; back to visible, it needs a full second again", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 1));
    dwell(600);
    setVisibility("hidden");
    dwell(5_000);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    setVisibility("visible");
    dwell(VIEW_DWELL_MS - 1);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(1);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("once per mounted post, however long it stays or often it returns", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    act(() => io().show(el, 1));
    dwell(3_000);
    act(() => io().show(el, 0));
    act(() => io().show(el, 1));
    dwell(3_000);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no source, a non-post row, or no IntersectionObserver → nothing is ever sent", async () => {
    render(<Post id="feed_1" source={null} />);
    render(<Post id="pull_batch_9" />);
    for (const el of [screen.getByTestId("feed_1"), screen.getByTestId("pull_batch_9")]) {
      act(() => FakeIO.instances[0]?.show(el, 1));
    }
    dwell(5_000);
    await flush();
    cleanup();
    resetPostViewObserverForTests();
    vi.stubGlobal("IntersectionObserver", undefined);
    render(<Post id="feed_7" />);
    dwell(5_000);
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("profile visits from a post", () => {
  it("a click on the author's own profile link sends profile_visit at once, with the card's source", async () => {
    render(<Post source="tag" />);
    fireEvent.click(screen.getByRole("link", { name: "Alice" }));
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(viewCalls()).toEqual([
      { path: "posts/42/view", method: "POST", token: "tok", body: { source: "tag", kind: "profile_visit" } },
    ]);
  });

  it("a mention or any other click is not a profile visit", async () => {
    render(<Post />);
    fireEvent.click(screen.getByRole("link", { name: "@bob" }));
    fireEvent.click(screen.getByText("plain text"));
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("sending", () => {
  function seeThree() {
    render(
      <>
        <Post id="feed_1" />
        <Post id="feed_2" source="hot" />
        <Post id="feed_3" source="profile" />
      </>,
    );
    for (const id of ["feed_1", "feed_2", "feed_3"]) act(() => io().show(screen.getByTestId(id), 1));
    dwell();
  }

  it("one session read per batch, without a cross-tab broadcast; one request per view", async () => {
    seeThree();
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(1);
    expect(getSessionMock).toHaveBeenCalledWith({ broadcast: false });
    expect(viewCalls().map((c) => [c.path, c.body])).toEqual([
      ["posts/1/view", { source: "feed" }],
      ["posts/2/view", { source: "hot" }],
      ["posts/3/view", { source: "profile" }],
    ]);
  });

  it("a signed-out reader's views go without a token (no viewer has been here)", async () => {
    getSessionMock.mockResolvedValue(null);
    seeThree();
    await flush();
    expect(viewCalls().every((c) => c.token === null)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("an expired token, or a viewer with no usable token, holds the batch; it rides with the next flush", async () => {
    getSessionMock.mockResolvedValue({ bccToken: "old", bccTokenExpiresAt: Date.now() - 1 });
    seeThree();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "" });
    sendPostView(4, "feed");
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    getSessionMock.mockResolvedValue({ bccToken: "new", bccTokenExpiresAt: Date.now() + 3_600_000 });
    sendPostView(5, "feed");
    await flush();
    expect(viewCalls().map((c) => [c.path, c.token])).toEqual([
      ["posts/1/view", "new"],
      ["posts/2/view", "new"],
      ["posts/3/view", "new"],
      ["posts/4/view", "new"],
      ["posts/5/view", "new"],
    ]);
  });

  it("a failed session read is null, as next-auth resolves it: after a viewer was on screen it holds the batch", async () => {
    noteEstablishedViewer("7");
    getSessionMock.mockResolvedValue(null);
    seeThree();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    // A readable answer that named a viewer makes a later null doubt too, even
    // when the session object never reported them (useSession() can stay at
    // null after a recovery, so nothing was established).
    __resetSessionIdentityForTests();
    markProvenViewer("7");
    cleanup();
    seeThree();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    // Even a read that throws can't make the flush reject or send.
    getSessionMock.mockRejectedValue(new Error("session endpoint down"));
    cleanup();
    seeThree();
    await act(async () => {
      await expect(flushPostViews()).resolves.toBeUndefined();
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("once a readable answer proves the viewer signed out, their views go without a token", async () => {
    noteEstablishedViewer("7");
    markProvenAnonymous();
    getSessionMock.mockResolvedValue(null);
    seeThree();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(viewCalls().every((c) => c.token === null)).toBe(true);
  });

  it.each([
    ["a session teardown is running", ending],
    ["the app can't confirm the session", unknown],
  ])("while %s, nothing is read or sent, token or not", async (_why, flag) => {
    flag.mockReturnValue(true);
    seeThree();
    await flush();
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("views held while the session was unconfirmed go with the next flush once it is confirmed", async () => {
    unknown.mockReturnValue(true);
    seeThree();
    await flush();
    unknown.mockReturnValue(false);
    sendPostView(4, "feed");
    await flush();
    expect(viewCalls().map((c) => [c.path, c.token])).toEqual([
      ["posts/1/view", "tok"],
      ["posts/2/view", "tok"],
      ["posts/3/view", "tok"],
      ["posts/4/view", "tok"],
    ]);
  });

  it("views held through a teardown are never sent, not even once the next reader is known", async () => {
    ending.mockReturnValue(true);
    seeThree();
    await flush();
    // The teardown moved the viewer boundary and finished; the tab is now
    // proven signed out.
    boundary.epoch += 1;
    ending.mockReturnValue(false);
    markProvenAnonymous();
    getSessionMock.mockResolvedValue(null);
    // Nothing left but the departed reader's views: no session read at all.
    await act(async () => {
      await flushPostViews();
    });
    expect(getSessionMock).not.toHaveBeenCalled();

    sendPostView(9, "feed");
    await flush();
    expect(viewCalls().map((c) => [c.path, c.token])).toEqual([["posts/9/view", null]]);
  });

  it("a session that becomes unconfirmed during the read holds the batch", async () => {
    getSessionMock.mockImplementationOnce(async () => {
      unknown.mockReturnValue(true);
      return { bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 };
    });
    seeThree();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    unknown.mockReturnValue(false);
    sendPostView(4, "feed");
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("a teardown that finishes during the read: that read's token is never reused for the next reader", async () => {
    getSessionMock.mockImplementationOnce(async () => {
      // Sign-out and a second account's sign-in, all while the read was out.
      boundary.epoch += 1;
      return { bccToken: "tok-a", bccTokenExpiresAt: Date.now() + 3_600_000 };
    });
    seeThree();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    getSessionMock.mockResolvedValue({ bccToken: "tok-b", bccTokenExpiresAt: Date.now() + 3_600_000 });
    sendPostView(9, "feed");
    await flush();
    expect(viewCalls().map((c) => [c.path, c.token])).toEqual([["posts/9/view", "tok-b"]]);
  });

  it("a teardown that starts during the session read holds the batch, and the departure drops it", async () => {
    getSessionMock.mockImplementationOnce(async () => {
      ending.mockReturnValue(true);
      boundary.epoch += 1;
      return { bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 };
    });
    seeThree();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    // Another account signs in: the departed reader's views never go with
    // its token, and the token read during the teardown is never reused.
    ending.mockReturnValue(false);
    getSessionMock.mockResolvedValue({ bccToken: "tok-b", bccTokenExpiresAt: Date.now() + 3_600_000 });
    sendPostView(9, "feed");
    await flush();
    expect(viewCalls().map((c) => [c.path, c.token])).toEqual([["posts/9/view", "tok-b"]]);
  });

  it("a failed send is swallowed: the flush still resolves, and the post stays rendered", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    seeThree();
    await act(async () => {
      await expect(flushPostViews()).resolves.toBeUndefined();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(screen.getByTestId("feed_1")).toBeInTheDocument();
  });

  it("hiding the tab sends what is queued without waiting for the timer", async () => {
    seeThree();
    setVisibility("hidden");
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("sending is bounded (the server takes 240 beacons per reader per 5 minutes)", () => {
  /** Each send stays in flight until the test lets it go. */
  function holdSends() {
    const waiting: Array<() => void> = [];
    let inFlight = 0;
    let peak = 0;
    fetchMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          inFlight += 1;
          peak = Math.max(peak, inFlight);
          waiting.push(() => {
            inFlight -= 1;
            resolve();
          });
        }),
    );
    return {
      peak: () => peak,
      inFlight: () => inFlight,
      /** Let every send go, as each one frees a slot for the next. */
      async releaseAll() {
        for (let i = 0; i < 200 && (waiting.length > 0 || i < 5); i++) {
          waiting.shift()?.();
          await vi.advanceTimersByTimeAsync(0);
        }
      },
    };
  }

  it(`at most ${POST_VIEW_SEND_CONCURRENCY} beacons are in flight at once, even across two flushes`, async () => {
    const sends = holdSends();
    for (let id = 1; id <= 6; id++) sendPostView(id, "feed");
    const first = flushPostViews();
    for (let id = 7; id <= 9; id++) sendPostView(id, "feed");
    const second = flushPostViews();
    await vi.advanceTimersByTimeAsync(0);
    expect(sends.inFlight()).toBe(POST_VIEW_SEND_CONCURRENCY);

    await sends.releaseAll();
    await first;
    await second;
    expect(fetchMock).toHaveBeenCalledTimes(9);
    expect(sends.peak()).toBe(POST_VIEW_SEND_CONCURRENCY);
  });

  it(`the queue holds at most ${POST_VIEW_QUEUE_MAX} views; more are dropped`, async () => {
    for (let id = 1; id <= POST_VIEW_QUEUE_MAX + 10; id++) sendPostView(id, "feed");
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(POST_VIEW_QUEUE_MAX);
  });

  it("a held backlog stays within the cap, with views that arrived during the read", async () => {
    for (let id = 1; id <= POST_VIEW_QUEUE_MAX; id++) sendPostView(id, "feed");
    getSessionMock.mockImplementationOnce(async () => {
      for (let id = 101; id <= 110; id++) sendPostView(id, "feed");
      return { bccToken: "old", bccTokenExpiresAt: Date.now() - 1 };
    });
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();

    await flushPostViews();
    expect(fetchMock).toHaveBeenCalledTimes(POST_VIEW_QUEUE_MAX);
    expect(viewCalls().map((c) => c.path)).not.toContain("posts/101/view");
  });

  it("a departure mid-batch: what is left of the batch is not sent", async () => {
    const sends = holdSends();
    for (let id = 1; id <= 5; id++) sendPostView(id, "feed");
    const done = flushPostViews();
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(POST_VIEW_SEND_CONCURRENCY);

    boundary.epoch += 1;
    await sends.releaseAll();
    await done;
    expect(fetchMock).toHaveBeenCalledTimes(POST_VIEW_SEND_CONCURRENCY);
  });
});

describe("a signed-in reader's token is reused between flushes", () => {
  const tokens = () => viewCalls().map((c) => c.token);

  it("for up to a minute: one session read, then a fresh one", async () => {
    sendPostView(1, "feed");
    await flush();
    sendPostView(2, "feed");
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(1);
    expect(tokens()).toEqual(["tok", "tok"]);

    await vi.advanceTimersByTimeAsync(POST_VIEW_TOKEN_REUSE_MS);
    sendPostView(3, "feed");
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(2);
  });

  it("not past the token's own expiry", async () => {
    getSessionMock.mockResolvedValueOnce({ bccToken: "short", bccTokenExpiresAt: Date.now() + POST_VIEW_FLUSH_MS + 500 });
    sendPostView(1, "feed");
    await flush();
    sendPostView(2, "feed");
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(2);
    expect(tokens()).toEqual(["short", "tok"]);
  });

  it("not after a departure: the next reader's views carry the next reader's token", async () => {
    sendPostView(1, "feed");
    await flush();
    boundary.epoch += 1;
    getSessionMock.mockResolvedValue({ bccToken: "tok-b", bccTokenExpiresAt: Date.now() + 3_600_000 });
    sendPostView(2, "feed");
    await flush();
    expect(tokens()).toEqual(["tok", "tok-b"]);
  });

  it("not after a 401; a send that fails any other way keeps it", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    sendPostView(1, "feed");
    await flush();
    sendPostView(2, "feed");
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(1);

    fetchMock.mockRejectedValueOnce(new BccApiError("bcc_unauthorized", "rejected", 401, null));
    sendPostView(3, "feed");
    await flush();
    sendPostView(4, "feed");
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(2);
  });

  it("a signed-out answer is never reused, so a reader who signs in is sent with their token at once", async () => {
    getSessionMock.mockResolvedValue(null);
    sendPostView(1, "feed");
    await flush();
    sendPostView(2, "feed");
    await flush();
    expect(getSessionMock).toHaveBeenCalledTimes(2);

    getSessionMock.mockResolvedValue({ bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 });
    sendPostView(3, "feed");
    await flush();
    expect(tokens()).toEqual([null, null, "tok"]);
  });
});
