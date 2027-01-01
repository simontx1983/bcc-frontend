/**
 * When a post counts as viewed, and how the beacon is sent.
 *
 *   - viewed = at least 50% on screen for 1 s without a break, tab visible;
 *     none for a quick scroll past;
 *   - each post once per visit, collected and sent together: 30 seconds after
 *     the first, and when the page is left; nothing more after a failure;
 *   - a view goes without a token only when the reader is known to be
 *     signed out. getSession() says null for a failed read too, so in doubt
 *     the views wait, and one of a member who has left is never sent.
 */

import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Client from "@/lib/api/client";
import type { PostViewSource } from "@/lib/api/types";
import type * as Boundary from "@/lib/auth/session-boundary";
import type * as PostViewCounts from "@/lib/legal/post-view-counts";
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
vi.mock("@/lib/legal/post-view-counts", async (importActual) => ({
  ...(await importActual<typeof PostViewCounts>()),
  POST_VIEW_COUNTS_ON: true,
}));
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

const { usePostViewBeacon, resetPostViewObserverForTests, VIEW_DWELL_MS } = await import(
  "@/hooks/usePostViewBeacon"
);
const {
  POST_VIEW_BATCH_MAX,
  POST_VIEW_PAUSE_MS,
  POST_VIEW_SENDER_MS,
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

/** `source={null}` = a surface that does not count (an explicit undefined would take the default). */
function Post({ id = "feed_42", source = "feed" }: { id?: string; source?: PostViewSource | null }) {
  const ref = useRef<HTMLElement>(null);
  const s = source === null ? undefined : source;
  usePostViewBeacon(ref, id, s);
  return <article ref={ref} data-testid={id} />;
}

const io = () => {
  const o = FakeIO.instances[0];
  if (o === undefined) throw new Error("no observer");
  return o;
};
const dwell = (ms = VIEW_DWELL_MS) => act(() => vi.advanceTimersByTime(ms));
/** The reader leaves the page: what was collected goes now. Takes a millisecond. */
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(1);
    window.dispatchEvent(new Event("pagehide"));
    await vi.advanceTimersByTimeAsync(0);
  });
/** Until the next collected views go by themselves. */
const pause = (ms = POST_VIEW_PAUSE_MS) => act(async () => vi.advanceTimersByTimeAsync(ms));

interface ViewCall {
  method?: string;
  token?: string | null;
  keepalive?: boolean;
  body: FormData;
}
const calls = () => fetchMock.mock.calls.map(([path, options]) => ({ path: path as string, ...(options as ViewCall) }));
/** What each request said, as the server reads the fields: place → act_ids. */
const batches = () =>
  calls().map(({ body }) => {
    const views: Record<string, number[]> = {};
    for (const [name, value] of body.entries()) {
      const place = /^views\[([a-z]+)\]\[\]$/.exec(name)?.[1];
      if (place === undefined) throw new Error(`the server doesn't know the field ${name}`);
      (views[place] ??= []).push(Number(value));
    }
    return views;
  });

beforeEach(() => {
  vi.useFakeTimers();
  FakeIO.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIO);
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  fetchMock.mockReset().mockResolvedValue(undefined);
  getSessionMock.mockReset().mockResolvedValue({ user: { id: "7" }, bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 });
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
  it("50% for a full second → one view, with its place and the bare act_id", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 0.5));
    dwell(VIEW_DWELL_MS - 2);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(1);
    await settle();
    expect(batches()).toEqual([{ feed: [42] }]);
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
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(200);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("less than half on screen never counts", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 0.49));
    dwell(5_000);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a post taller than two screens counts once it fills half the screen, though half of it never shows", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    const tall = 4 * SCREEN;
    act(() => io().place(el, tall, 0));
    act(() => io().place(el, tall, 100)); // its top edge: a tenth of the screen
    dwell(5_000);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    act(() => io().place(el, tall, 600)); // 60% of the screen, only 15% of the post
    dwell(VIEW_DWELL_MS);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("a tall post filling less than half the screen never counts", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    act(() => io().place(el, 4 * SCREEN, 0));
    act(() => io().place(el, 4 * SCREEN, 450));
    dwell(5_000);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a hidden tab stops the clock; back to visible, it needs a full second again", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 1));
    dwell(600);
    setVisibility("hidden");
    dwell(5_000);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    setVisibility("visible");
    dwell(VIEW_DWELL_MS - 2);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(1);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("once per post, however long it stays or often it returns", async () => {
    render(<Post />);
    const el = screen.getByTestId("feed_42");
    act(() => io().show(el, 1));
    dwell(3_000);
    act(() => io().show(el, 0));
    act(() => io().show(el, 1));
    dwell(3_000);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no source, a non-post row, or no IntersectionObserver → nothing is ever sent", async () => {
    render(<Post id="feed_1" source={null} />);
    render(<Post id="pull_batch_9" />);
    for (const el of [screen.getByTestId("feed_1"), screen.getByTestId("pull_batch_9")]) {
      act(() => FakeIO.instances[0]?.show(el, 1));
    }
    dwell(5_000);
    await settle();
    cleanup();
    resetPostViewObserverForTests();
    vi.stubGlobal("IntersectionObserver", undefined);
    render(<Post id="feed_7" />);
    dwell(5_000);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

const member = (id: string, token: string, expiresAt = Date.now() + 3_600_000) => ({
  user: { id },
  bccToken: token,
  bccTokenExpiresAt: expiresAt,
});
const seen = (...ids: number[]) => ids.forEach((id) => sendPostView(id, "feed"));
const ids = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe("sending stays cheap", () => {
  it("nothing goes at once; 30 seconds after the first view, all go in one request", async () => {
    seen(1);
    await pause(POST_VIEW_PAUSE_MS - 1_000);
    sendPostView(2, "tag");
    seen(3);
    expect(fetchMock).not.toHaveBeenCalled();
    await pause(1_000);
    expect(batches()).toEqual([{ feed: [1, 3], tag: [2] }]);
    expect(calls()[0]).toMatchObject({ path: "posts/views", method: "POST", token: "tok", keepalive: false });
    // Nothing new was seen, so nothing more is sent.
    await pause(10 * POST_VIEW_PAUSE_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("twenty posts on a page are one request", async () => {
    seen(...ids(1, 20));
    await pause();
    expect(batches()).toEqual([{ feed: ids(1, 20) }]);
  });

  it("five minutes of steady reading stays far under the server's 30 in five minutes", async () => {
    for (const id of ids(1, 300)) {
      seen(id);
      await pause(1_000);
    }
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(10);
  });

  it(`at most ${POST_VIEW_BATCH_MAX} in one request; the rest goes with the next`, async () => {
    expect(POST_VIEW_BATCH_MAX).toBe(50);
    seen(...ids(1, 60));
    await pause();
    expect(batches()).toEqual([{ feed: ids(1, 50) }]);
    await pause();
    expect(batches()).toEqual([{ feed: ids(1, 50) }, { feed: ids(51, 60) }]);
  });

  it.each([
    ["the page is left", () => window.dispatchEvent(new Event("pagehide"))],
    ["the tab is hidden", () => setVisibility("hidden")],
  ])("when %s, what was collected goes at once, in a request that outlives the page", async (_when, leave) => {
    seen(1, 2);
    await pause(5_000);
    leave();
    await pause(0);
    expect(batches()).toEqual([{ feed: [1, 2] }]);
    expect(calls()[0]).toMatchObject({ token: "tok", keepalive: true });
    await pause(2 * POST_VIEW_PAUSE_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("coming back to the tab, or leaving with nothing new, sends nothing", async () => {
    setVisibility("hidden");
    seen(1);
    await pause();
    setVisibility("visible");
    setVisibility("hidden");
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("each post once per visit: not again in another place, or when its card comes back", async () => {
    seen(1);
    sendPostView(1, "direct");
    await pause();
    sendPostView(1, "direct");
    seen(1);
    await settle();
    expect(batches()).toEqual([{ feed: [1] }]);
  });

  it("another reader in the same tab starts a visit of their own", async () => {
    seen(1);
    await pause();
    boundary.epoch += 1;
    seen(1);
    await pause();
    expect(batches()).toEqual([{ feed: [1] }, { feed: [1] }]);
  });

  it.each([
    ["the network", new TypeError("Failed to fetch")],
    ["a refusal", new BccApiError("rest_invalid_param", "x", 400, null)],
    ["the server", new BccApiError("bcc_internal_error", "x", 503, null)],
    ["the token", new BccApiError("bcc_unauthorized", "x", 401, null)],
  ])("one failure (%s) ends it for this visit, and the post stays on screen", async (_what, failure) => {
    fetchMock.mockRejectedValue(failure);
    render(<Post id="feed_1" />);
    act(() => io().show(screen.getByTestId("feed_1"), 1));
    dwell();
    await pause();
    seen(2);
    await pause();
    await settle();
    expect(batches()).toEqual([{ feed: [1] }]);
    expect(screen.getByTestId("feed_1")).toBeInTheDocument();
  });
});

describe("who it is sent as", () => {
  const sentAs = () => calls().map((call, i) => [batches()[i]?.["feed"], call.token]);

  it("the session is read once for a batch, without telling the other tabs", async () => {
    seen(1, 2);
    await pause();
    expect(getSessionMock.mock.calls).toEqual([[{ broadcast: false }]]);
  });

  it("a signed-out reader's views go without a token (no member has been here)", async () => {
    getSessionMock.mockResolvedValue(null);
    seen(1, 2);
    await pause();
    seen(3);
    await settle();
    expect(sentAs()).toEqual([[[1, 2], null], [[3], null]]);
  });

  it("an expired token, or a member without a usable one: the views wait, and go with the next ones", async () => {
    getSessionMock.mockResolvedValue(member("7", "old", Date.now() - 1));
    seen(1);
    await pause();
    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "" });
    seen(2);
    await pause();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();

    getSessionMock.mockResolvedValue(member("7", "new"));
    seen(3);
    await pause();
    expect(sentAs()).toEqual([[[1, 2, 3], "new"]]);
  });

  it("while they wait, nothing keeps asking", async () => {
    getSessionMock.mockResolvedValue(member("7", "old", Date.now() - 1));
    seen(1);
    await pause();
    const reads = getSessionMock.mock.calls.length;
    await pause(10 * POST_VIEW_PAUSE_MS);
    expect(getSessionMock).toHaveBeenCalledTimes(reads);
    expect(reads).toBeLessThanOrEqual(2);
  });

  it("a null session after a member was on screen is doubt, whoever said they were here", async () => {
    getSessionMock.mockResolvedValue(null);
    noteEstablishedViewer("7");
    seen(1);
    await pause();
    __resetSessionIdentityForTests();
    markProvenViewer("7");
    seen(2);
    await pause();
    getSessionMock.mockRejectedValue(new Error("session endpoint down"));
    seen(3);
    await pause();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("once a readable answer proves them signed out, the views go without a token", async () => {
    noteEstablishedViewer("7");
    markProvenAnonymous();
    getSessionMock.mockResolvedValue(null);
    seen(1);
    await pause();
    expect(sentAs()).toEqual([[[1], null]]);
  });

  it.each([
    ["a session teardown is running", ending],
    ["the app can't confirm the session", unknown],
  ])("while %s, nothing is read or sent; afterwards it is", async (_why, flag) => {
    flag.mockReturnValue(true);
    seen(1);
    await pause();
    await settle();
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    flag.mockReturnValue(false);
    seen(2);
    await pause();
    expect(sentAs()).toEqual([[[1, 2], "tok"]]);
  });

  it("another tab signed somebody else in: this tab's views wait, and go as the member it shows", async () => {
    noteEstablishedViewer("7");
    getSessionMock.mockResolvedValue(member("8", "tok-b"));
    seen(1);
    await pause();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    getSessionMock.mockResolvedValue(member("7", "tok"));
    seen(2);
    await pause();
    expect(sentAs()).toEqual([[[1, 2], "tok"]]);
  });

  it("what was read before the tab showed anybody isn't used for another member, or for a member at all if nobody was in it", async () => {
    seen(1);
    await pause(1_000);
    noteEstablishedViewer("8");
    getSessionMock.mockResolvedValue(member("8", "tok-b"));
    await settle(); // leaving: no time to read again, so it stays
    expect(fetchMock).not.toHaveBeenCalled();
    await pause();
    expect(sentAs()).toEqual([[[1], "tok-b"]]);

    resetPostViewBeaconForTests();
    __resetSessionIdentityForTests();
    fetchMock.mockClear();
    getSessionMock.mockResolvedValue(null);
    seen(2);
    await pause(1_000);
    noteEstablishedViewer("7");
    getSessionMock.mockResolvedValue(member("7", "tok"));
    await pause();
    expect(sentAs()).toEqual([[[2], "tok"]]);
  });

  it("a member who leaves takes their waiting views along", async () => {
    seen(1, 2);
    await pause(1_000);
    boundary.epoch += 1;
    markProvenAnonymous();
    getSessionMock.mockResolvedValue(null);
    seen(9);
    await pause();
    expect(sentAs()).toEqual([[[9], null]]);
  });

  it("a member who leaves while the session is read: neither their view nor that token is used", async () => {
    getSessionMock.mockImplementationOnce(async () => {
      boundary.epoch += 1;
      return member("7", "tok-a");
    });
    seen(1);
    await pause(1_000);
    getSessionMock.mockResolvedValue(member("8", "tok-b"));
    seen(9);
    await pause();
    expect(sentAs()).toEqual([[[9], "tok-b"]]);
  });

  it("a failure of a member who has left isn't the next one's", async () => {
    let fail: () => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = () => reject(new Error("gone")))));
    seen(1);
    await pause();
    boundary.epoch += 1;
    fail();
    seen(9);
    await pause();
    expect(batches()).toEqual([{ feed: [1] }, { feed: [9] }]);
  });

  it("the session is read again after a minute, and never used past the token's own end", async () => {
    expect(POST_VIEW_SENDER_MS).toBeGreaterThan(POST_VIEW_PAUSE_MS);
    getSessionMock.mockResolvedValueOnce(member("7", "short", Date.now() + 10_000));
    seen(1);
    await pause();
    expect(sentAs()).toEqual([[[1], "tok"]]);
    const reads = getSessionMock.mock.calls.length;
    await pause(POST_VIEW_SENDER_MS);
    seen(2);
    await pause();
    expect(getSessionMock).toHaveBeenCalledTimes(reads + 1);
  });
});
