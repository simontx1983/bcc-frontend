/**
 * Comments on a slow or broken connection, with the real hooks and cache.
 *
 *  - A list that is still loading keeps loading while the member comments,
 *    replies or deletes, and is read once more afterwards. Before, it was
 *    stopped and stayed empty.
 *  - A comment that fails after its box was closed is kept: a notice says
 *    so, and the text is in the box when the post is opened again. Before,
 *    it was gone without a word.
 *  - A send without an answer may have arrived. The list is asked first.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type Comment, type CommentSort } from "@/lib/api/types";
import { __resetSessionBoundaryForTests, purgeViewerState, registerSessionTeardown } from "@/lib/auth/session-boundary";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const viewer = vi.hoisted(() => ({ id: "7" }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: viewer.id } } }),
  getSession: async () => ({ user: { id: viewer.id } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));

const api = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), end: vi.fn(), del: vi.fn(), upload: vi.fn() }));
vi.mock("@/lib/api/comment-endpoints", () => ({
  listComments: (...a: unknown[]) => api.list(...a),
  createComment: (...a: unknown[]) => api.create(...a),
  endCommentSend: (...a: unknown[]) => api.end(...a),
  deleteComment: (...a: unknown[]) => api.del(...a),
  setCommentStoke: vi.fn(),
  removeCommentStoke: vi.fn(),
}));
vi.mock("@/components/identity/AuthorBadge", () => ({
  AuthorBadge: ({ trailing }: { trailing?: ReactNode }) => <>{trailing}</>,
}));
vi.mock("@/components/feed/HelpfulButton", () => ({ CommentHelpfulButton: () => null }));
vi.mock("@/hooks/useCommentStoke", () => ({ useCommentStoke: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock("@/hooks/useGiphyIntegration", () => ({ useGiphyIntegration: () => ({ data: { enabled: true } }) }));
const GIF = { id: "g1", url: "https://media.giphy.example/g1.gif", preview_url: "https://media.giphy.example/s.gif", width: 1, height: 1, title: "" };
vi.mock("@/components/feed/CommentGifPicker", () => ({
  CommentGifPicker: ({ onSelect, onClose }: { onSelect: (g: unknown) => void; onClose: () => void }) => (
    <>
      <button type="button" onClick={() => onSelect(GIF)}>pick test gif</button>
      <button type="button" onClick={onClose}>close picker</button>
    </>
  ),
}));
vi.mock("@/lib/api/blog-endpoints", () => ({ uploadBlogCoverImage: api.upload }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));

const { CommentDrawer } = await import("@/components/feed/CommentDrawer");
const { UnsentCommentNotice } = await import("@/components/feed/UnsentComments");

configure({ asyncUtilTimeout: 4000 });

/* A small server: what it has, and how it answers. */
let stored: Comment[];
let nextId: number;
const by = (id: number, handle: string) =>
  ({ id, handle, display_name: handle.toUpperCase(), avatar_url: "" }) as unknown as Comment["author"];
function make(body: string, extra: Partial<Comment> = {}): Comment {
  const id = `comment_${nextId++}`;
  return {
    id, comment_id: id, feed_id: "feed_1", author: by(9, "anvil"), body, mentions: [],
    posted_at: new Date().toISOString(),
    permissions: { can_delete: { allowed: true, unlock_hint: null } },
    ...extra,
  };
}
type Sent = { feed_id: string; body: string; parent_id?: string; media?: Comment["media"] };
const store = (req: Sent) => {
  const comment = make(req.body, {
    feed_id: req.feed_id, author: by(Number(viewer.id), "me"), parent_id: req.parent_id ?? null,
    ...(req.media !== undefined ? { media: req.media } : {}),
  });
  stored = [comment, ...stored];
  return { comment };
};
const page = (feedId: string) => ({ items: stored.filter((c) => c.feed_id === feedId), next_cursor: null });

/** Something the test lets go when it wants. An aborted request fails, as in a browser. */
function held<T>() {
  let release!: (value: T) => void;
  let refuse!: (err: unknown) => void;
  const promise = new Promise<T>((yes, no) => { release = yes; refuse = no; });
  return { promise, release, refuse };
}
const abortable = <T,>(promise: Promise<T>, signal?: AbortSignal) =>
  new Promise<T>((yes, no) => {
    signal?.addEventListener("abort", () => no(new DOMException("aborted", "AbortError")));
    promise.then(yes, no);
  });

const refused = (code: string, status: number) => new BccApiError(code, "RAW SERVER TEXT", status, null);
const lost = () => new TypeError("Failed to fetch");

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  viewer.id = "7";
  nextId = 1;
  stored = [];
  stored = [make("first words"), make("other words", { author: by(10, "rivet") }), make("elsewhere", { feed_id: "feed_2" })];
  api.list.mockImplementation(async ({ feedId }: { feedId: string }) => page(feedId));
  api.create.mockImplementation(async (req: Sent) => store(req));
  api.del.mockImplementation(async ({ commentId }: { commentId: string }) => {
    stored = stored.filter((c) => c.id !== commentId);
    return { comment_id: commentId };
  });
  (Element.prototype as unknown as Record<string, unknown>)["scrollIntoView"] = vi.fn();
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
  __resetSessionBoundaryForTests();
});

/** The app with the comments of these posts on screen; `go()` changes the page. */
function open(...posts: string[]) {
  const ui = (ids: string[]) => (
    <QueryClientProvider client={client}>
      <main id="main" tabIndex={-1}>
        {ids.map((id, i) => (
          <section key={`${id}-${i}`} aria-label={`${id}-${i}`}><CommentDrawer feedId={id} isOpen /></section>
        ))}
      </main>
      <UnsentCommentNotice />
    </QueryClientProvider>
  );
  const view = render(ui(posts));
  return { go: (...ids: string[]) => view.rerender(ui(ids)) };
}
const box = (root: HTMLElement = document.body) => within(root).getByRole<HTMLTextAreaElement>("textbox");
const type = (text: string, root?: HTMLElement) => fireEvent.change(box(root), { target: { value: text } });
const send = (root?: HTMLElement) => fireEvent.submit(box(root).closest("form")!);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const notice = () => document.getElementById("bcc-bottom-slot");
const FAILED = "Couldn't post the comment. Try again.";

/** Sends `text` under the post, leaves for `to`, and only then it fails. */
async function failAfterLeaving(app: ReturnType<typeof open>, text: string, err: unknown, ...to: string[]) {
  const answer = held<never>();
  api.create.mockImplementationOnce(() => answer.promise);
  type(text);
  send();
  await waitFor(() => expect(api.create).toHaveBeenCalled());
  app.go(...to);
  await act(async () => answer.refuse(err));
  await settle();
}

describe("a list that is still loading", () => {
  const reads = (sort: CommentSort) => api.list.mock.calls.filter(([p]) => p.sort === sort).length;
  const holdList = (sort: CommentSort) => {
    const first = held<void>();
    let once = true;
    api.list.mockImplementation(async (p: { feedId: string; sort: CommentSort }, signal?: AbortSignal) => {
      const before = page(p.feedId);
      if (p.sort === sort && once) {
        once = false;
        await abortable(first.promise, signal);
      }
      return p.sort === sort && !once && reads(sort) === 1 ? before : page(p.feedId);
    });
    return first;
  };
  const toTop = async () => {
    await screen.findByText("first words");
    fireEvent.click(document.querySelector('[aria-haspopup="listbox"]')!);
    fireEvent.click(screen.getByRole("option", { name: /top/i }));
    await waitFor(() => expect(reads("top")).toBe(1));
  };

  it("shows a comment sent before it was there", async () => {
    const first = holdList("relevant");
    open("feed_1");
    type("mine");
    send();
    await settle();
    expect(stored[0]!.body).toBe("mine");
    first.release();
    expect(await screen.findByText("mine")).toBeInTheDocument();
    expect(screen.getByText("first words")).toBeInTheDocument();
    expect(reads("relevant")).toBe(2);
  });

  it("the same when it finished loading before the comment was stored", async () => {
    const first = holdList("relevant");
    const answer = held<void>();
    api.create.mockImplementationOnce(async (req: Sent) => { await answer.promise; return store(req); });
    open("feed_1");
    type("mine");
    send();
    await settle();
    first.release();
    await screen.findByText("first words");
    expect(screen.queryByText("mine")).toBeNull();
    answer.release();
    expect(await screen.findByText("mine")).toBeInTheDocument();
    await settle();
    expect(reads("relevant")).toBe(2);
  });

  it("shows a reply sent right after the order was changed", async () => {
    const first = holdList("top");
    open("feed_1");
    await toTop();
    fireEvent.click(screen.getByRole("button", { name: "Reply to ANVIL" }));
    type("my reply");
    send();
    await settle();
    first.release();
    expect(await screen.findByText("my reply")).toBeInTheDocument();
    expect(reads("top")).toBe(2);
  });

  it("doesn't show a comment deleted right after the order was changed", async () => {
    const first = holdList("top");
    open("feed_1");
    await toTop();
    fireEvent.click(document.querySelector('[data-comment-menu="comment_1"]')!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));
    await waitFor(() => expect(stored.some((c) => c.body === "first words")).toBe(false));
    first.release();
    await waitFor(() => expect(screen.queryByText("first words")).toBeNull());
    expect(await screen.findByText("other words")).toBeInTheDocument();
    expect(reads("top")).toBe(2);
  });

  it("a comment that is refused causes no second read", async () => {
    const first = holdList("relevant");
    api.create.mockRejectedValueOnce(refused("bcc_rate_limited", 429));
    open("feed_1");
    type("mine");
    send();
    await settle();
    first.release();
    await screen.findByText("first words");
    await settle();
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it("a normal comment, reply and delete read nothing again", async () => {
    open("feed_1");
    await screen.findByText("first words");
    type("mine");
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine"));
    fireEvent.click(screen.getByRole("button", { name: "Reply to ANVIL" }));
    type("my reply");
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("my reply"));
    fireEvent.click(document.querySelector('[data-comment-menu="comment_2"]')!);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "DELETE" }));
    await waitFor(() => expect(screen.queryByText("other words")).toBeNull());
    await settle();
    expect(screen.getByText("mine")).toBeInTheDocument();
    expect(screen.getByText("my reply")).toBeInTheDocument();
    expect(api.list).toHaveBeenCalledTimes(1);
  });
});

describe("a comment that fails after its box was closed", () => {
  it("is announced with a link to the post, and is in the box there again", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    await failAfterLeaving(app, "my words", refused("bcc_unavailable", 503));

    expect(notice()).toHaveTextContent(`${FAILED} — View post`);
    expect(within(notice()!).getByRole("link", { name: "View post" })).toHaveAttribute("href", "/post/1");
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent(`${FAILED} — View post`);

    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("my words"));
    expect(notice()).toBeNull();
    // The red row, and the announcement of the box.
    expect(screen.getAllByText(FAILED)).toHaveLength(2);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("my words"));
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("comes back as the reply it was, with its GIF", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    fireEvent.click(screen.getByRole("button", { name: "Reply to ANVIL" }));
    fireEvent.click(screen.getByRole("button", { name: "Attach GIF" }));
    fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
    await failAfterLeaving(app, "with a picture", refused("bcc_rate_limited", 429));
    expect(notice()).toHaveTextContent("Your comment wasn't sent. Try again in a few minutes. — View post");
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("with a picture"));
    expect(screen.getByText(/replying to/i)).toHaveTextContent("Replying to @anvil");
    send();
    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
    expect(api.create.mock.calls[1]![0]).toMatchObject({ parent_id: "comment_1", gif_url: GIF.url, body: "with a picture" });
  });

  it("goes into the box of the page under the viewer, without a notice", async () => {
    const app = open("feed_1", "feed_1");
    await waitFor(() => expect(screen.getAllByText("first words")).toHaveLength(2));
    const answer = held<never>();
    api.create.mockImplementationOnce(() => answer.promise);
    const viewerWindow = screen.getByRole("region", { name: "feed_1-1" });
    type("from the viewer", viewerWindow);
    send(viewerWindow);
    await settle();
    app.go("feed_1");
    await act(async () => answer.refuse(refused("bcc_unavailable", 503)));
    await waitFor(() => expect(box()).toHaveValue("from the viewer"));
    expect(notice()).toBeNull();
  });

  it("the viewer closed and opened again over the post's page: only the one on top gets it", async () => {
    const app = open("feed_1", "feed_1");
    await waitFor(() => expect(screen.getAllByText("first words")).toHaveLength(2));
    const part = (name: string) => screen.getByRole("region", { name });
    const answer = held<never>();
    api.create.mockImplementationOnce(() => answer.promise);
    type("words", part("feed_1-1"));
    send(part("feed_1-1"));
    await settle();
    app.go("feed_1");
    app.go("feed_1", "feed_1");
    await act(async () => answer.refuse(refused("bcc_unavailable", 503)));
    await waitFor(() => expect(box(part("feed_1-1"))).toHaveValue("words"));
    await settle();
    expect(box(part("feed_1-0"))).toHaveValue("");
  });

  it("two posts: one notice at a time, and neither text is lost", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    await failAfterLeaving(app, "for one", refused("bcc_unavailable", 503), "feed_2");
    await failAfterLeaving(app, "for two", refused("bcc_unavailable", 503));
    expect(notice()!.children).toHaveLength(1);
    expect(within(notice()!).getByRole("link")).toHaveAttribute("href", "/post/1");
    fireEvent.click(within(notice()!).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(within(notice()!).getByRole("link")).toHaveAttribute("href", "/post/2"));
    within(notice()!).getByRole("button", { name: "Dismiss" }).focus();
    fireEvent.click(within(notice()!).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(notice()).toBeNull());
    expect(screen.getByRole("main")).toHaveFocus();

    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("for one"));
    app.go("feed_2");
    await waitFor(() => expect(box()).toHaveValue("for two"));
  });

  it("two under one post: the second comes back once the first is sent", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    await failAfterLeaving(app, "one", refused("bcc_unavailable", 503), "feed_2");
    // Back, but typing before the kept one can be there would be too quick for
    // a person: send the first again, and fail again, after leaving again.
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("one"));
    const [a, b] = [held<never>(), held<never>()];
    api.create.mockImplementationOnce(() => a.promise).mockImplementationOnce(() => b.promise);
    send();
    await settle();
    app.go();
    app.go("feed_1");
    type("two");
    send();
    await settle();
    app.go();
    // A lost connection ends both at one moment.
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    await act(async () => { a.refuse(refused("bcc_unavailable", 503)); b.refuse(refused("bcc_unavailable", 503)); });
    clock.mockRestore();
    await settle();

    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("one"));
    send();
    await waitFor(() => expect(box()).toHaveValue("two"));
    send();
    await waitFor(() => expect(stored.slice(0, 2).map((c) => c.body)).toEqual(["two", "one"]));
  });

  it.each([
    ["deleted, or no longer visible", refused("bcc_not_found", 404), "Comment couldn't be posted. This is no longer available.", false],
    ["not allowed to comment any more", refused("bcc_forbidden", 403), "You can't comment here.", true],
  ])("the post is %s", async (_, err, words, link) => {
    const app = open("feed_1");
    await screen.findByText("first words");
    await failAfterLeaving(app, "my words", err);
    expect(notice()).toHaveTextContent(words);
    expect(within(notice()!).queryByRole("link") !== null).toBe(link);
  });
});

describe("something newer in the box", () => {
  async function failsUnder(newer: string) {
    open("feed_1");
    await screen.findByText("first words");
    const answer = held<never>();
    api.create.mockImplementationOnce(() => answer.promise);
    type("the old one");
    send();
    await waitFor(() => expect(api.create).toHaveBeenCalled());
    fireEvent.focus(box());
    type(newer);
    await act(async () => answer.refuse(refused("bcc_unavailable", 503)));
    await settle();
    expect(box()).toHaveValue(newer);
    // It waits with a box for its post on screen, so no notice.
    expect(notice()).toBeNull();
    expect(screen.getAllByText(FAILED)).toHaveLength(2);
  }

  it("stays, and the one that failed comes back after it was sent", async () => {
    await failsUnder("the new one");
    const answer = held<void>();
    api.create.mockImplementationOnce(async (req: Sent) => { await answer.promise; return store(req); });
    send();
    await settle();
    // Not while the new one is on its way: it would look as if that had failed.
    expect(box()).toHaveValue("");
    answer.release();
    await waitFor(() => expect(box()).toHaveValue("the old one"));
    expect(notice()).toBeNull();
    // The red row says why it is there; it was read out when it failed.
    expect(screen.getAllByText(FAILED)).toHaveLength(1);
    expect(stored[0]!.body).toBe("the new one");
  });

  it("taken out by hand, the old one waits until the box is left", async () => {
    await failsUnder("x");
    type("");
    await settle();
    expect(box()).toHaveValue("");
    fireEvent.mouseDown(document.body);
    await waitFor(() => expect(box()).toHaveValue("the old one"));
  });

  it("is still kept, with a notice, when the member leaves instead", async () => {
    await failsUnder("the new one");
    cleanup();
    const app = open();
    await waitFor(() => expect(notice()).toHaveTextContent(FAILED));
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("the old one"));
    send();
    await waitFor(() => expect(box()).toHaveValue("the new one"));
  });
});

it("doesn't become a reply to somebody picked meanwhile", async () => {
  open("feed_1");
  await screen.findByText("first words");
  const answer = held<never>();
  api.create.mockImplementationOnce(() => answer.promise);
  type("for everybody");
  send();
  await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "Reply to ANVIL" }));
  await act(async () => answer.refuse(refused("bcc_unavailable", 503)));
  await settle();
  expect(box()).toHaveValue("");
  type("for anvil");
  send();
  await waitFor(() => expect(box()).toHaveValue("for everybody"));
  expect(screen.queryByText(/replying to/i)).toBeNull();
  send();
  await waitFor(() => expect(api.create).toHaveBeenCalledTimes(3));
  expect(api.create.mock.calls[1]![0]).toHaveProperty("parent_id", "comment_1");
  expect(api.create.mock.calls[2]![0]).not.toHaveProperty("parent_id");
});

it("a reply that waits forgets whom it was for when the thread is withdrawn", async () => {
  open("feed_1");
  await screen.findByText("first words");
  fireEvent.click(screen.getAllByRole("button", { name: /^reply/i })[0]!);
  const answer = held<never>();
  api.create.mockImplementationOnce(() => answer.promise);
  type("the reply");
  send();
  await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
  expect(api.create.mock.calls[0]![0]).toHaveProperty("parent_id");
  type("something newer");
  await act(async () => answer.refuse(refused("bcc_unavailable", 503)));
  api.list.mockRejectedValue(refused("bcc_forbidden", 403));
  await act(async () => { await client.invalidateQueries({ queryKey: ["comments"] }).catch(() => undefined); });
  await waitFor(() => expect(screen.queryByText("first words")).toBeNull());
  send();
  await waitFor(() => expect(box()).toHaveValue("the reply"));
  expect(screen.queryByText(/replying to/i)).toBeNull();
  send();
  await waitFor(() => expect(api.create).toHaveBeenCalledTimes(3));
  expect(api.create.mock.calls[2]![0]).not.toHaveProperty("parent_id");
});

describe("whose text it is", () => {
  it("another account on the same page never sees it", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    await failAfterLeaving(app, "words of 7", refused("bcc_unavailable", 503));
    viewer.id = "8";
    app.go("feed_1");
    await settle();
    expect(notice()).toBeNull();
    expect(box()).toHaveValue("");
  });

  it("nothing is kept after signing out, also when it fails later", async () => {
    registerSessionTeardown({
      purgeQueryCache: () => client.clear(),
      purgeViewerStorage: () => "cleared",
    } as unknown as Parameters<typeof registerSessionTeardown>[0]);
    const app = open("feed_1");
    await screen.findByText("first words");
    await failAfterLeaving(app, "before", refused("bcc_unavailable", 503), "feed_2");
    await waitFor(() => expect(notice()).not.toBeNull());
    const answer = held<never>();
    api.create.mockImplementationOnce(() => answer.promise);
    type("later");
    send();
    await settle();
    type("never sent");
    act(() => { purgeViewerState(); });
    app.go();
    await act(async () => answer.refuse(refused("bcc_unavailable", 503)));
    await settle();
    expect(JSON.stringify(client.getQueryCache().getAll().map((q) => q.state.data ?? null))).not.toMatch(/before|later|never sent/);
  });
});

describe("a send without an answer", () => {
  it("that arrived after all is a comment like any other", async () => {
    api.create.mockImplementationOnce(async (req: Sent) => { store(req); throw lost(); });
    open("feed_1");
    await screen.findByText("first words");
    type("don't  <3 & \"more\"");
    // The server gives some characters back escaped.
    send();
    await waitFor(() => expect(stored[0]!.author.id).toBe(7));
    stored[0]!.body = "don&#039;t &lt;3 &amp; &quot;more&quot;";
    await settle();
    expect(box()).toHaveValue("");
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(notice()).toBeNull();
    expect(api.create).toHaveBeenCalledTimes(1);
    // The same words written once more are a new comment.
    expect(api.end.mock.calls).toEqual([[api.create.mock.calls[0]![0]]]);
  });

  it("after leaving: nothing is said when it arrived", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    const answer = held<never>();
    api.create.mockImplementationOnce((req: Sent) => { store(req); return answer.promise; });
    type("mine");
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine"));
    app.go();
    await act(async () => answer.refuse(refused("bcc_invalid_response", 504)));
    await settle();
    expect(notice()).toBeNull();
    app.go("feed_1");
    await settle();
    expect(box()).toHaveValue("");
  });

  it("the list can't be read either: asked again before the text comes back", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    const answer = held<never>();
    api.create.mockImplementationOnce((req: Sent) => { store(req); return answer.promise; });
    type("mine");
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine"));
    app.go();
    api.list.mockRejectedValueOnce(lost());
    await act(async () => answer.refuse(lost()));
    await settle();
    expect(notice()).toHaveTextContent(FAILED);
    app.go("feed_1");
    await settle();
    expect(box()).toHaveValue("");
    expect(screen.queryByText(FAILED)).toBeNull();
    app.go();
    await settle();
    expect(notice()).toBeNull();
  });

  it("found on coming back, with its GIF and as a reply: that very send has ended", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    fireEvent.click(screen.getByRole("button", { name: "Reply to ANVIL" }));
    fireEvent.click(screen.getByRole("button", { name: "Attach GIF" }));
    fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
    type("mine");
    const answer = held<never>();
    api.create.mockImplementationOnce((req: Sent) => { store(req); return answer.promise; });
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine"));
    app.go();
    api.list.mockRejectedValueOnce(lost());
    await act(async () => answer.refuse(lost()));
    await settle();
    expect(api.end).not.toHaveBeenCalled();
    app.go("feed_1");
    await settle();
    expect(box()).toHaveValue("");
    expect(api.create.mock.calls[0]![0]).toMatchObject({ gif_url: GIF.url, parent_id: "comment_1" });
    expect(api.end.mock.calls).toEqual([[api.create.mock.calls[0]![0]]]);
  });

  it("sent again with its photo: the same upload, not a second one", async () => {
    api.upload.mockResolvedValue({ attachment_id: 5, url: "https://cdn.example/p.png", width: 10, height: 10 });
    const app = open("feed_1");
    await screen.findByText("first words");
    fireEvent.focus(box());
    const photo = new File(["x"], "p.png", { type: "image/png" });
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [photo] } });
    await screen.findByRole("button", { name: "Remove attachment" });
    await failAfterLeaving(app, "mine", lost());
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("mine"));
    send();
    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
    await settle();
    const [first, second] = api.create.mock.calls.map(([request]) => request as { attachment_id?: number });
    expect(first).toMatchObject({ body: "mine", attachment_id: 5 });
    expect(second).toEqual(first);
    expect(api.upload).toHaveBeenCalledTimes(1);
  });

  it("the same, and it didn't arrive: the text is back", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    api.list.mockRejectedValueOnce(lost());
    await failAfterLeaving(app, "mine", lost());
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("mine"));
    expect(api.end).not.toHaveBeenCalled();
  });

  it("sending it again asks the list first, so it isn't there twice", async () => {
    api.create.mockImplementationOnce(async (req: Sent) => { store(req); throw lost(); });
    open("feed_1");
    await screen.findByText("first words");
    api.list.mockRejectedValueOnce(lost());
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    send();
    await waitFor(() => expect(box()).toHaveValue(""));
    await settle();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(stored.filter((c) => c.body === "mine")).toHaveLength(1);
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("a reply that is in the list by the time it is sent again stays one row, counted once", async () => {
    api.create.mockImplementationOnce(async (req: Sent) => {
      store(req);
      stored = stored.map((c) => (c.id === "comment_1" ? { ...c, reply_count: 1 } : c));
      throw lost();
    });
    open("feed_1");
    await screen.findByText("first words");
    api.list.mockRejectedValueOnce(lost());
    fireEvent.click(screen.getByRole("button", { name: "Reply to ANVIL" }));
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    await act(async () => { await client.invalidateQueries({ queryKey: ["comments"] }); });
    const inCache = () =>
      client.getQueriesData<{ pages: { items: Comment[] }[] }>({ queryKey: ["comments"] })
        .flatMap(([, data]) => data?.pages.flatMap((p) => p.items) ?? []);
    expect(inCache().filter((c) => c.body === "mine")).toHaveLength(1);
    send();
    await waitFor(() => expect(box()).toHaveValue(""));
    await settle();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(inCache().filter((c) => c.body === "mine")).toHaveLength(1);
    expect(inCache().find((c) => c.id === "comment_1")!.reply_count).toBe(1);
  });

  it("stored, but answered with a server error: it isn't stored a second time", async () => {
    api.create.mockImplementationOnce(async (req: Sent) => { store(req); throw refused("bcc_unavailable", 503); });
    open("feed_1");
    await screen.findByText("first words");
    type("mine");
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine"));
    await settle();
    expect(box()).toHaveValue("");
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("sent again two hours later, and that answer is lost too: it is still found", async () => {
    api.create.mockImplementationOnce(async () => { throw lost(); });
    open("feed_1");
    await screen.findByText("first words");
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    const later = Date.now() + 2 * 36e5;
    const clock = vi.spyOn(Date, "now").mockReturnValue(later);
    api.create.mockImplementationOnce(async (req: Sent) => {
      store(req).comment.posted_at = new Date(later).toISOString();
      throw lost();
    });
    send();
    await settle();
    await settle();
    clock.mockRestore();
    expect(box()).toHaveValue("");
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("text changed since then is a new comment", async () => {
    api.create.mockImplementationOnce(async (req: Sent) => { store(req); throw lost(); });
    open("feed_1");
    await screen.findByText("first words");
    api.list.mockRejectedValueOnce(lost());
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    type("mine, better");
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine, better"));
  });

  it.each([
    ["the same words by someone else", () => make("mine")],
    ["an older one of the member's own that was on screen", () => make("mine", { author: by(7, "me") })],
    ["one from yesterday", () => make("mine", { author: by(7, "me"), posted_at: new Date(Date.now() - 864e5).toISOString() })],
    ["one under another comment", () => make("mine", { author: by(7, "me"), parent_id: "comment_1" })],
    ["one with a picture", () => make("mine", { author: by(7, "me"), media: { kind: "gif", url: GIF.url } })],
  ])("isn't mistaken for %s", async (which, other) => {
    const known = which.includes("on screen");
    if (known) stored = [other(), ...stored];
    api.create.mockImplementationOnce(async () => { throw lost(); });
    open("feed_1");
    await screen.findByText("first words");
    if (!known) stored = [other(), ...stored];
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    expect(screen.getAllByText(FAILED)).toHaveLength(2);
  });

  it("a clear refusal is believed: the list isn't read for it", async () => {
    api.create.mockRejectedValueOnce(refused("bcc_rate_limited", 429));
    open("feed_1");
    await screen.findByText("first words");
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    send();
    await waitFor(() => expect(stored[0]!.body).toBe("mine"));
    expect(api.list).toHaveBeenCalledTimes(1);
  });
});

describe("leaving with something unsent", () => {
  it("it is there again afterwards, without a notice or a message", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    type("half a sentence");
    app.go("feed_2");
    await settle();
    expect(notice()).toBeNull();
    expect(box()).toHaveValue("");
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("half a sentence"));
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(document.querySelector('form [aria-live="assertive"]')).toBeEmptyDOMElement();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it("a failed one that was back in the box is kept with its reason", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    api.create.mockRejectedValueOnce(refused("bcc_unavailable", 503));
    type("mine");
    send();
    await waitFor(() => expect(box()).toHaveValue("mine"));
    app.go();
    await settle();
    expect(notice()).toBeNull();
    app.go("feed_1");
    await waitFor(() => expect(box()).toHaveValue("mine"));
    expect(screen.getAllByText(FAILED)).toHaveLength(2);
  });

  it("an empty box leaves nothing behind", async () => {
    const app = open("feed_1");
    await screen.findByText("first words");
    type("  ");
    app.go();
    app.go("feed_1");
    await settle();
    expect(box()).toHaveValue("");
  });
});

it.each(["pick test gif", "close picker"])("the focus goes back to the box: %s", async (button) => {
  open("feed_1");
  await screen.findByText("first words");
  fireEvent.focus(box());
  fireEvent.click(screen.getByRole("button", { name: "Attach GIF" }));
  screen.getByRole("button", { name: button }).focus();
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(box()).toHaveFocus();
});

// The field would open the keyboard.
it.each(["pick test gif", "close picker"])("on a phone it goes to the GIF button: %s", async (button) => {
  const noPointer = window.matchMedia;
  window.matchMedia = (q: string) => ({ ...noPointer(q), matches: q === "(any-pointer: coarse)" });
  open("feed_1");
  await screen.findByText("first words");
  fireEvent.focus(box());
  const gifButton = screen.getByRole("button", { name: "Attach GIF" });
  fireEvent.click(gifButton);
  screen.getByRole("button", { name: button }).focus();
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(gifButton).toHaveFocus();
  // A tap on a button leaves the focus in the field on an iPhone: the
  // keyboard is open, and stays so.
  fireEvent.click(gifButton);
  box().focus();
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(box()).toHaveFocus();
});
