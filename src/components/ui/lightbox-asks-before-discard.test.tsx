/**
 * The photo view asks before it throws away a comment that isn't sent yet:
 * words, a photo or a GIF, whichever way the member leaves. An empty box
 * closes at once, and so does the view while a comment is on its way.
 *
 * The picture in the post, the view, its window, the comments and the
 * question are the real ones.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type FeedItem } from "@/lib/api/types";

const auth = vi.hoisted(() => ({ signedIn: true }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () =>
    auth.signedIn
      ? { status: "authenticated", data: { user: { id: 7, handle: "ada" }, bccToken: "x" } }
      : { status: "unauthenticated", data: null },
  getSession: async () => ({ user: { id: 7 } }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const api = vi.hoisted(() => ({ createComment: vi.fn(), upload: vi.fn() }));
vi.mock("@/lib/api/comment-endpoints", () => ({
  listComments: async () => ({ items: [], next_cursor: null }),
  createComment: (...a: unknown[]) => api.createComment(...a),
  deleteComment: vi.fn(),
  setCommentStoke: vi.fn(),
  removeCommentStoke: vi.fn(),
}));
vi.mock("@/lib/api/blog-endpoints", () => ({ uploadBlogCoverImage: (...a: unknown[]) => api.upload(...a) }));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));
vi.mock("@/components/feed/PostActionBar", () => ({ PostActionBar: () => null }));
vi.mock("@/hooks/useGiphyIntegration", () => ({ useGiphyIntegration: () => ({ data: { enabled: true } }) }));
// The picker itself is not under test: one button that picks a fixed GIF.
vi.mock("@/components/feed/CommentGifPicker", () => ({
  CommentGifPicker: ({ onSelect }: { onSelect: (g: unknown) => void }) => (
    <button
      type="button"
      onClick={() =>
        onSelect({ id: "g1", url: "https://media.example/g1.gif", preview_url: "https://media.example/g1s.gif", width: 10, height: 10, title: "" })
      }
    >
      pick test gif
    </button>
  ),
}));

const { PhotoBody } = await import("@/components/feed/FeedPostBody");

const PHOTO = {
  id: "feed_7",
  post_kind: "photo",
  external_id: 700,
  posted_at: "2026-11-10T00:00:00Z",
  scope_tags: [],
  author: { user_id: 7, handle: "anvil", display_name: "Anvil", reputation_tier: "neutral", reputation_tier_label: "Neutral" },
  body: { photo_url: "https://media.example/photo.jpg", alt: "A rack", caption: "" },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
  comment_count: 0,
  permissions: {},
  links: { self: "/u/anvil/post/ABCDEFGH", author: "/u/anvil" },
} as unknown as FeedItem;

const SENTENCE = "What you've written and any photo or GIF you attached will be lost.";

beforeAll(() => {
  configure({ asyncUtilTimeout: 4000 });
  Element.prototype.scrollIntoView = () => {};
  // jsdom has no layout; Dialog looks for visible controls.
  Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get: () => document.body });
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

let client: QueryClient;
beforeEach(() => {
  auth.signedIn = true;
  api.createComment.mockReset();
  api.upload.mockReset();
  api.upload.mockResolvedValue({ attachment_id: 5, url: "https://media.example/mine.png", width: 10, height: 10 });
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});

const ui = () => (
  <QueryClientProvider client={client}>
    <PhotoBody item={PHOTO} />
  </QueryClientProvider>
);
const picture = () => screen.getByRole("button", { name: "A rack" });
const view = () => screen.queryByRole("dialog", { name: "A rack" });
const ask = () => screen.queryByRole("dialog", { name: "Discard this comment?" });
const box = () => within(view()!).getByRole<HTMLTextAreaElement>("textbox");
const send = () => fireEvent.submit(box().closest("form")!);
const write = (value: string) => {
  act(() => box().focus());
  fireEvent.change(box(), { target: { value } });
};
const escape = () => fireEvent.keyDown(document.activeElement ?? window, { key: "Escape" });

function open() {
  const page = render(ui());
  picture().focus();
  fireEvent.click(picture());
  expect(view()).not.toBeNull();
  return page;
}

const ways: [string, () => void][] = [
  ["Escape", escape],
  ["a click beside it", () => fireEvent.click(view()!)],
  ["the close button", () => fireEvent.click(within(view()!).getByRole("button", { name: "Close" }))],
];

async function attachPhoto() {
  act(() => box().focus());
  const input = view()!.querySelector('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [new File(["x"], "p.png", { type: "image/png" })] } });
  await waitFor(() => expect(api.upload).toHaveBeenCalledTimes(1));
}
const pickGif = () => {
  act(() => box().focus());
  fireEvent.click(screen.getByRole("button", { name: "Attach GIF" }));
  fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
};

describe("leaving the photo view", () => {
  it.each(ways)("nothing written: %s closes it at once", (_way, leave) => {
    open();
    leave();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(picture());
  });

  it("spaces alone are nothing written", () => {
    open();
    write("   ");
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(ways)("words: %s asks, and KEEP EDITING keeps every word", (_way, leave) => {
    open();
    write("My words");
    leave();
    expect(ask()).toHaveTextContent(SENTENCE);
    fireEvent.click(screen.getByRole("button", { name: "KEEP EDITING" }));
    expect(ask()).toBeNull();
    expect(box()).toHaveValue("My words");
  });

  it("a GIF without words: it asks", () => {
    open();
    pickGif();
    escape();
    expect(ask()).toHaveTextContent(SENTENCE);
  });

  it("a photo without words: it asks, and the photo is still there afterwards", async () => {
    open();
    await attachPhoto();
    await screen.findByRole("button", { name: "Remove attachment" });
    escape();
    expect(ask()).toHaveTextContent(SENTENCE);
    escape();
    expect(ask()).toBeNull();
    expect(screen.getByRole("button", { name: "Remove attachment" })).toBeInTheDocument();
  });

  it("a photo that is still uploading: it asks", async () => {
    api.upload.mockReturnValue(new Promise(() => {}));
    open();
    await attachPhoto();
    escape();
    expect(ask()).not.toBeNull();
  });

  it("words taken out again: it closes at once", () => {
    open();
    write("My words");
    write("");
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Escape on the question closes only the question and goes back to the words", () => {
    open();
    write("My words");
    escape();
    escape();
    expect(ask()).toBeNull();
    expect(view()).not.toBeNull();
    expect(document.activeElement).toBe(box());
  });

  it("DISCARD closes both and gives the focus back to the picture; the next time it starts empty", async () => {
    open();
    write("My words");
    escape();
    fireEvent.click(screen.getByRole("button", { name: "DISCARD" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(picture());
    fireEvent.click(picture());
    // Anything kept would come back a moment later.
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(box()).toHaveValue("");
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the browser's back button can't ask: the words are there when it is opened again", async () => {
    const page = open();
    write("My words");
    page.rerender(<QueryClientProvider client={client}><p>another page</p></QueryClientProvider>);
    expect(screen.queryByRole("dialog")).toBeNull();
    page.rerender(ui());
    fireEvent.click(picture());
    await waitFor(() => expect(box()).toHaveValue("My words"));
    escape();
    fireEvent.click(screen.getByRole("button", { name: "DISCARD" }));
    fireEvent.click(picture());
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(box()).toHaveValue("");
  });

  it("Escape right after the first letter asks, right after the last one is gone it doesn't", async () => {
    // `fireEvent` waits until React is done. Two quick keys don't.
    const quick = (value: string) => {
      const field = box();
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    };
    open();
    quick("M");
    await waitFor(() => expect(ask()).not.toBeNull());
    escape();
    quick("");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("a click beside it leaves the member in the words, also after KEEP EDITING", () => {
    open();
    write("My words");
    expect(fireEvent.mouseDown(view()!)).toBe(false);
    fireEvent.click(view()!);
    fireEvent.click(screen.getByRole("button", { name: "KEEP EDITING" }));
    expect(document.activeElement).toBe(box());
  });

  it("the comment box is gone after a sign-out: nothing to ask about", () => {
    const page = open();
    write("My words");
    auth.signedIn = false;
    page.rerender(ui());
    expect(within(view()!).queryByRole("textbox")).toBeNull();
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("a comment on its way", () => {
  /** Sends "First" and hands back how to let it fail. */
  async function sendFirst(): Promise<() => Promise<void>> {
    let reject: (err: unknown) => void = () => {};
    api.createComment.mockReturnValue(new Promise((_resolve, r) => { reject = r; }));
    open();
    write("First");
    send();
    await waitFor(() => expect(api.createComment).toHaveBeenCalledTimes(1));
    return () => act(async () => reject(new BccApiError("bcc_unavailable", "RAW", 503, null)));
  }

  it("while it is being sent the view closes at once", async () => {
    await sendFirst();
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("after it was sent the view closes at once", async () => {
    api.createComment.mockResolvedValue({ comment: { id: "c1", comment_id: "c1", feed_id: "feed_7", author: PHOTO.author, body: "First", mentions: [], posted_at: PHOTO.posted_at, permissions: {} } });
    open();
    // Let the comments load first: only then does the new one show among them.
    await waitFor(() => expect(client.isFetching()).toBe(0));
    write("First");
    send();
    await screen.findByText("First");
    escape();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a second comment started meanwhile: it asks", async () => {
    await sendFirst();
    write("Second");
    escape();
    expect(ask()).not.toBeNull();
  });

  it("it fails and comes back into the box: it asks", async () => {
    const fail = await sendFirst();
    await fail();
    await waitFor(() => expect(box()).toHaveValue("First"));
    escape();
    expect(ask()).not.toBeNull();
  });
});
