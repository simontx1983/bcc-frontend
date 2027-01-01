/**
 * When a post counts as viewed, and how the beacon is sent.
 *
 *   - viewed = at least 50% on screen for 1 s without a break, tab visible;
 *     none for a quick scroll past;
 *   - a click on the author's own profile link is a `profile_visit`;
 *   - each post once per visit, one request at a time with a pause between
 *     two, and nothing more after a failure;
 *   - a view goes without a token only when the reader is known to be
 *     signed out. getSession() says null for a failed read too, so in doubt
 *     the views wait, and one of a member who has left is never sent.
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
  POST_VIEW_PAUSE_MS,
  POST_VIEW_QUEUE_MAX,
  POST_VIEW_TOKEN_REUSE_MS,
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
/** Lets the next beacon go, if it may go now. Takes a millisecond. */
const settle = () => act(async () => vi.advanceTimersByTimeAsync(1));
/** Time for every waiting beacon to go, one after the other. */
const drain = () => act(async () => vi.advanceTimersByTimeAsync((POST_VIEW_QUEUE_MAX + 10) * POST_VIEW_PAUSE_MS));
interface ViewCall {
  path: string;
  method?: string;
  token?: string | null;
  body?: unknown;
}
const viewCalls = (): ViewCall[] =>
  fetchMock.mock.calls.map(([path, opts]) => {
    const { body, ...rest } = opts as Omit<ViewCall, "path">;
    return { path: path as string, ...rest, body: Object.fromEntries((body as FormData).entries()) };
  });
const paths = () => viewCalls().map((call) => call.path);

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
  it("50% for a full second → one view beacon, with its source and the bare act_id", async () => {
    render(<Post />);
    act(() => io().show(screen.getByTestId("feed_42"), 0.5));
    dwell(VIEW_DWELL_MS - 2);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    dwell(1);
    await settle();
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

describe("profile visits from a post", () => {
  it("a click on the author's own profile link sends profile_visit, with the card's source", async () => {
    render(<Post source="tag" />);
    fireEvent.click(screen.getByRole("link", { name: "Alice" }));
    await settle();
    expect(viewCalls()).toEqual([
      { path: "posts/42/view", method: "POST", token: "tok", body: { source: "tag", kind: "profile_visit" } },
    ]);
  });

  it("a mention or any other click is not a profile visit", async () => {
    render(<Post />);
    fireEvent.click(screen.getByRole("link", { name: "@bob" }));
    fireEvent.click(screen.getByText("plain text"));
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("sending stays cheap", () => {
  it("the first view goes at once; the next ones one at a time, with the pause after each answer", async () => {
    let answer: () => void = () => {};
    fetchMock.mockImplementation(() => new Promise<void>((resolve) => (answer = resolve)));
    for (let id = 1; id <= 3; id++) sendPostView(id, "feed");
    await settle();
    expect(paths()).toEqual(["posts/1/view"]);

    // However long the server takes, no second one starts.
    await vi.advanceTimersByTimeAsync(10 * POST_VIEW_PAUSE_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    answer();
    await vi.advanceTimersByTimeAsync(POST_VIEW_PAUSE_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(paths()).toEqual(["posts/1/view", "posts/2/view"]);
  });

  it("a view seen during the pause waits for its end", async () => {
    sendPostView(1, "feed");
    await settle();
    sendPostView(2, "feed");
    await vi.advanceTimersByTimeAsync(POST_VIEW_PAUSE_MS - 2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("a reader of 50 posts sends 50 requests, never more than 150 in five minutes", async () => {
    for (let id = 1; id <= 50; id++) {
      sendPostView(id, "feed");
      await vi.advanceTimersByTimeAsync(VIEW_DWELL_MS);
    }
    await drain();
    expect(fetchMock).toHaveBeenCalledTimes(50);
    expect((5 * 60_000) / POST_VIEW_PAUSE_MS).toBeLessThanOrEqual(150);
  });

  it("each post once per visit: not again on another surface, or when its card comes back", async () => {
    sendPostView(1, "feed");
    await drain();
    sendPostView(1, "direct");
    sendPostView(1, "feed");
    await drain();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // The visit to its author is another thing to count, once as well.
    sendPostView(1, "feed", "profile_visit");
    sendPostView(1, "feed", "profile_visit");
    await drain();
    expect(viewCalls().map((call) => call.body)).toEqual([{ source: "feed" }, { source: "feed", kind: "profile_visit" }]);
  });

  it("another reader in the same tab starts a visit of their own", async () => {
    sendPostView(1, "feed");
    await drain();
    boundary.epoch += 1;
    sendPostView(1, "feed");
    await drain();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["the network", new TypeError("Failed to fetch")],
    ["a limit", new BccApiError("bcc_rate_limited", "x", 429, null)],
    ["the server", new BccApiError("bcc_internal_error", "x", 503, null)],
    ["the token", new BccApiError("bcc_unauthorized", "x", 401, null)],
  ])("one failure (%s) ends it for this visit, and the post stays on screen", async (_what, failure) => {
    fetchMock.mockRejectedValue(failure);
    render(<Post id="feed_1" />);
    act(() => io().show(screen.getByTestId("feed_1"), 1));
    dwell();
    sendPostView(2, "feed");
    await drain();
    sendPostView(3, "feed");
    await drain();
    expect(paths()).toEqual(["posts/1/view"]);
    expect(screen.getByTestId("feed_1")).toBeInTheDocument();
  });

  it(`at most ${POST_VIEW_QUEUE_MAX} wait; what comes on top isn't counted, and may be later`, async () => {
    for (let id = 1; id <= POST_VIEW_QUEUE_MAX + 10; id++) sendPostView(id, "feed");
    await drain();
    expect(fetchMock).toHaveBeenCalledTimes(POST_VIEW_QUEUE_MAX);
    sendPostView(POST_VIEW_QUEUE_MAX + 1, "feed");
    await drain();
    expect(fetchMock).toHaveBeenCalledTimes(POST_VIEW_QUEUE_MAX + 1);
  });

  it("hiding the tab sends nothing faster", async () => {
    for (let id = 1; id <= 5; id++) sendPostView(id, "feed");
    await settle();
    setVisibility("hidden");
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("who it is sent as", () => {
  const seen = (...ids: number[]) => ids.forEach((id) => sendPostView(id, "feed"));
  const sentAs = () => viewCalls().map((call) => [call.path, call.token]);

  it("the session is read without telling the other tabs", async () => {
    seen(1);
    await drain();
    expect(getSessionMock).toHaveBeenCalledWith({ broadcast: false });
  });

  it("a signed-out reader's view goes without a token (no member has been here)", async () => {
    getSessionMock.mockResolvedValue(null);
    seen(1, 2);
    await drain();
    expect(sentAs()).toEqual([["posts/1/view", null], ["posts/2/view", null]]);
  });

  it("an expired token, or a member without a usable one: the views wait, and go with the next one", async () => {
    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "old", bccTokenExpiresAt: Date.now() - 1 });
    seen(1);
    await drain();
    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "" });
    seen(2);
    await drain();
    expect(fetchMock).not.toHaveBeenCalled();

    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "new", bccTokenExpiresAt: Date.now() + 3_600_000 });
    seen(3);
    await drain();
    expect(sentAs()).toEqual([["posts/1/view", "new"], ["posts/2/view", "new"], ["posts/3/view", "new"]]);
  });

  it("while they wait, nothing keeps asking", async () => {
    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "old", bccTokenExpiresAt: Date.now() - 1 });
    seen(1);
    await drain();
    await drain();
    expect(getSessionMock).toHaveBeenCalledTimes(1);
  });

  it("a null session after a member was on screen is doubt, whoever said they were here", async () => {
    getSessionMock.mockResolvedValue(null);
    noteEstablishedViewer("7");
    seen(1);
    await drain();
    __resetSessionIdentityForTests();
    markProvenViewer("7");
    seen(2);
    await drain();
    getSessionMock.mockRejectedValue(new Error("session endpoint down"));
    seen(3);
    await drain();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("once a readable answer proves them signed out, the views go without a token", async () => {
    noteEstablishedViewer("7");
    markProvenAnonymous();
    getSessionMock.mockResolvedValue(null);
    seen(1);
    await drain();
    expect(sentAs()).toEqual([["posts/1/view", null]]);
  });

  it.each([
    ["a session teardown is running", ending],
    ["the app can't confirm the session", unknown],
  ])("while %s, nothing is read or sent; afterwards it is", async (_why, flag) => {
    flag.mockReturnValue(true);
    seen(1);
    await drain();
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    flag.mockReturnValue(false);
    seen(2);
    await drain();
    expect(sentAs()).toEqual([["posts/1/view", "tok"], ["posts/2/view", "tok"]]);
  });

  it("another tab signed somebody else in: this tab's views wait, and go as the member it shows", async () => {
    noteEstablishedViewer("7");
    getSessionMock.mockResolvedValue({ user: { id: "8" }, bccToken: "tok-b", bccTokenExpiresAt: Date.now() + 3_600_000 });
    seen(1);
    await drain();
    expect(fetchMock).not.toHaveBeenCalled();
    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 });
    seen(2);
    await drain();
    expect(sentAs()).toEqual([["posts/1/view", "tok"], ["posts/2/view", "tok"]]);
  });

  it("a token read before the tab showed anybody isn't used again for another member", async () => {
    seen(1);
    await drain();
    noteEstablishedViewer("8");
    getSessionMock.mockResolvedValue({ user: { id: "8" }, bccToken: "tok-b", bccTokenExpiresAt: Date.now() + 3_600_000 });
    seen(2);
    await drain();
    expect(sentAs()).toEqual([["posts/1/view", "tok"], ["posts/2/view", "tok-b"]]);
  });

  it("a member who leaves takes their waiting views along", async () => {
    unknown.mockReturnValue(true);
    seen(1, 2);
    await drain();
    boundary.epoch += 1;
    unknown.mockReturnValue(false);
    markProvenAnonymous();
    getSessionMock.mockResolvedValue(null);
    seen(9);
    await drain();
    expect(sentAs()).toEqual([["posts/9/view", null]]);
  });

  it("a member who leaves while the session is read: neither their view nor that token is used", async () => {
    getSessionMock.mockImplementationOnce(async () => {
      boundary.epoch += 1;
      return { user: { id: "7" }, bccToken: "tok-a", bccTokenExpiresAt: Date.now() + 3_600_000 };
    });
    seen(1);
    await drain();
    getSessionMock.mockResolvedValue({ user: { id: "8" }, bccToken: "tok-b", bccTokenExpiresAt: Date.now() + 3_600_000 });
    seen(9);
    await drain();
    expect(sentAs()).toEqual([["posts/9/view", "tok-b"]]);
  });

  it("a member who leaves between two: the rest isn't sent, and a failure of theirs isn't the next one's", async () => {
    let fail: () => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = () => reject(new Error("gone")))));
    seen(1, 2);
    await settle();
    boundary.epoch += 1;
    fail();
    await drain();
    expect(paths()).toEqual(["posts/1/view"]);
    seen(9);
    await drain();
    expect(paths()).toEqual(["posts/1/view", "posts/9/view"]);
  });
});

describe("a member's token is used again for a minute", () => {
  const tokens = () => viewCalls().map((call) => call.token);

  it("one session read, then a fresh one", async () => {
    sendPostView(1, "feed");
    await settle();
    sendPostView(2, "feed");
    await vi.advanceTimersByTimeAsync(POST_VIEW_PAUSE_MS);
    expect(tokens()).toEqual(["tok", "tok"]);
    expect(getSessionMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(POST_VIEW_TOKEN_REUSE_MS);
    sendPostView(3, "feed");
    await settle();
    expect(getSessionMock).toHaveBeenCalledTimes(2);
  });

  it("not past the token's own end", async () => {
    getSessionMock.mockResolvedValueOnce({ user: { id: "7" }, bccToken: "short", bccTokenExpiresAt: Date.now() + POST_VIEW_PAUSE_MS - 1 });
    sendPostView(1, "feed");
    sendPostView(2, "feed");
    await drain();
    expect(tokens()).toEqual(["short", "tok"]);
  });

  it("\"signed out\" is never used again, so who signs in is counted as themselves at once", async () => {
    getSessionMock.mockResolvedValue(null);
    sendPostView(1, "feed");
    await drain();
    getSessionMock.mockResolvedValue({ user: { id: "7" }, bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 });
    sendPostView(2, "feed");
    await drain();
    expect(tokens()).toEqual([null, "tok"]);
  });
});
