/**
 * From a post to the article editor.
 *
 * The opened composer has the choice Post | Article; both status composers
 * (inline Floor + modal StatusForm) also offer the move once a post passes
 * STATUS_POST_MAX_LENGTH. BlogComposer consumes the one-shot handoff record
 * once, or takes the post in where it stands when it is already open. Fixtures only — mocked session, router
 * and API.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const sessionState = vi.hoisted(() => ({
  data: null as { user?: { id?: string; handle?: string } } | null,
  status: "loading" as "loading" | "authenticated" | "unauthenticated",
}));

const push = vi.hoisted(() => vi.fn());
const uploadBlogCoverImage = vi.hoisted(() => vi.fn());
const scrollIntoView = vi.fn();

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: sessionState.data, status: sessionState.status }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

vi.mock("@/lib/api/blog-endpoints", () => ({
  uploadBlogCoverImage,
}));

vi.mock("@/lib/api/posts-endpoints", () => ({
  createBlog: vi.fn(async () => ({ id: 1 })),
  updateBlog: vi.fn(async () => ({ id: 1 })),
  createReview: vi.fn(async () => ({ id: 1 })),
}));

vi.mock("@/hooks/useBlogChainOptions", () => ({
  useBlogChainOptions: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock("@/hooks/useGiphyIntegration", () => ({
  useGiphyIntegration: () => ({ data: { enabled: true }, isLoading: false, error: null }),
}));

// The real picker searches Giphy; the test only needs a selection.
vi.mock("@/components/composer/GifPicker", () => ({
  GifPicker: ({ onSelect }: { onSelect: (gif: unknown) => void }) => (
    <button
      type="button"
      onClick={() =>
        onSelect({ id: "g1", preview_url: "https://media.example/g1.gif", gif_url: "https://media.example/g1.gif" })
      }
    >
      pick test gif
    </button>
  ),
}));

import { BlogComposer } from "@/components/blog/BlogComposer";
import { Composer } from "@/components/composer/Composer";
import { STATUS_POST_MAX_LENGTH } from "@/lib/api/types";
import { VIEWER_SCOPED_STORAGE_KEYS } from "@/lib/auth/viewer-storage";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";
import { LONG_FORM_HANDOFF_KEY_BASE } from "@/lib/blog/long-form-handoff";

const VIEWER = "4242";
const DRAFT_KEY = `bcc.blog.draft::${VIEWER}`;
const HANDOFF_KEY = `bcc.blog.handoff::${VIEWER}`;
const BLOG_CREATE_URL = "/u/alice?tab=blog&blogsub=create";
const COVER = {
  attachment_id: 77,
  url: "https://cms.bluecollarcrypto.io/wp-content/uploads/cover.png",
  width: 1600,
  height: 900,
};

const OFFER_NAME = /turn it into an article/i;
const over = "x".repeat(STATUS_POST_MAX_LENGTH + 1);
const atCap = "x".repeat(STATUS_POST_MAX_LENGTH);

let qc: QueryClient;

function wrap(node: ReactNode) {
  return <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
}

function signedIn(): void {
  sessionState.data = { user: { id: VIEWER, handle: "alice" } };
  sessionState.status = "authenticated";
}

function renderInline(props: { groupId?: number; pageId?: number; startExpanded?: boolean } = {}) {
  return render(
    wrap(<Composer variant="inline" startExpanded viewerHandle="alice" {...props} />),
  );
}

const inlineTextarea = () =>
  document.getElementById("composer-status-content") as HTMLTextAreaElement;
const modalTextarea = () =>
  document.getElementById("composer-modal-status-content") as HTMLTextAreaElement;

async function attachPhoto(file: File): Promise<void> {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByLabelText("Remove photo");
}

function readHandoff(): unknown {
  const raw = window.localStorage.getItem(HANDOFF_KEY);
  return raw === null ? null : JSON.parse(raw);
}

beforeAll(() => {
  // jsdom has no matchMedia (Dialog / reduced-motion probes) and no
  // object URLs (the photo preview tile).
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
});

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  __resetSessionIdentityForTests();
  sessionState.data = null;
  sessionState.status = "loading";
  push.mockReset();
  uploadBlogCoverImage.mockReset();
  scrollIntoView.mockReset();
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  __resetSessionIdentityForTests();
});

describe("the offer appears only past the limit", () => {
  it("inline composer: absent at the cap, present one past it", () => {
    signedIn();
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: atCap } });
    expect(screen.queryByRole("button", { name: OFFER_NAME })).toBeNull();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    expect(screen.getByRole("button", { name: OFFER_NAME })).toBeEnabled();
    expect(screen.getByText("Too long for a post.")).toBeInTheDocument();
  });

  it("modal status form: absent at the cap, present one past it", () => {
    signedIn();
    render(wrap(<Composer variant="modal" onClose={vi.fn()} />));
    fireEvent.change(modalTextarea(), { target: { value: atCap } });
    expect(screen.queryByRole("button", { name: OFFER_NAME })).toBeNull();
    fireEvent.change(modalTextarea(), { target: { value: over } });
    expect(screen.getByRole("button", { name: OFFER_NAME })).toBeEnabled();
  });

  it("is never offered in a group-scoped composer, which says how much to remove instead", () => {
    signedIn();
    renderInline({ groupId: 12 });
    fireEvent.change(inlineTextarea(), { target: { value: atCap } });
    expect(screen.queryByText(/Too long for a post/)).toBeNull();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    expect(screen.queryByRole("button", { name: OFFER_NAME })).toBeNull();
    expect(screen.getByText("Too long for a post. Remove 1 character.")).toBeInTheDocument();
    fireEvent.change(inlineTextarea(), { target: { value: over + "xx" } });
    expect(screen.getByText("Too long for a post. Remove 3 characters.")).toBeInTheDocument();
  });
});

describe("moving the post", () => {
  it("writes the draft, uploads the photo, records the cover, clears and navigates", async () => {
    signedIn();
    const cover = new File(["png"], "shot.png", { type: "image/png" });
    uploadBlogCoverImage.mockResolvedValue(COVER);
    // Storage must be written BEFORE navigation, or BlogComposer's
    // restore could run ahead of it.
    push.mockImplementation(() => {
      expect(window.localStorage.getItem(DRAFT_KEY)).toBe(over);
      expect(window.localStorage.getItem(HANDOFF_KEY)).not.toBeNull();
    });

    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    await attachPhoto(cover);

    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL));
    expect(push).toHaveBeenCalledTimes(1);
    expect(uploadBlogCoverImage).toHaveBeenCalledTimes(1);
    expect(uploadBlogCoverImage).toHaveBeenCalledWith(cover);
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(over);
    expect(readHandoff()).toEqual({ cover: COVER, notice: "none", text: "moved" });
    // The short-post draft is cleared: text, photo and alt text.
    expect(inlineTextarea()).toHaveValue("");
    expect(screen.queryByLabelText("Remove photo")).toBeNull();
  });

  it("is busy while uploading and cannot be double-clicked", async () => {
    signedIn();
    let resolveUpload: (v: typeof COVER) => void = () => {};
    uploadBlogCoverImage.mockImplementation(
      () => new Promise<typeof COVER>((r) => (resolveUpload = r)),
    );
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));

    const offer = screen.getByRole("button", { name: OFFER_NAME });
    fireEvent.click(offer);
    fireEvent.click(offer);
    const busy = await screen.findByRole("button", { name: /moving to an article/i });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(uploadBlogCoverImage).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveUpload(COVER);
    });
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
  });

  it("still moves the text when the photo upload fails, and records the no-cover notice", async () => {
    signedIn();
    uploadBlogCoverImage.mockRejectedValue(new Error("bcc_invalid_request"));
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    await attachPhoto(new File(["png"], "tiny.png", { type: "image/png" }));

    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL));
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(over);
    expect(readHandoff()).toEqual({ cover: null, notice: "photo_failed", text: "moved" });
  });

  it("records the GIF notice and uploads nothing when a GIF is attached", async () => {
    signedIn();
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    fireEvent.click(screen.getByRole("button", { name: "Attach a GIF" }));
    fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
    expect(screen.getByLabelText("Remove GIF")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL));
    expect(uploadBlogCoverImage).not.toHaveBeenCalled();
    expect(readHandoff()).toEqual({ cover: null, notice: "gif_dropped", text: "moved" });
    expect(screen.queryByLabelText("Remove GIF")).toBeNull();
  });

  it("writes mention tokens as plain text", async () => {
    // A token not picked in this composer (pasted) has no handle on
    // record, so it falls back to its display name.
    signedIn();
    renderInline();
    const text = `hi @peepso_user_42(Alice) ${over}`;
    fireEvent.change(inlineTextarea(), { target: { value: text } });
    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(`hi @Alice ${over}`);
  });

  it("modal status form moves the text and closes", async () => {
    signedIn();
    const onClose = vi.fn();
    render(wrap(<Composer variant="modal" onClose={onClose} />));
    fireEvent.change(modalTextarea(), { target: { value: over } });

    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL));
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(over);
    expect(readHandoff()).toEqual({ cover: null, notice: "none", text: "moved" });
    expect(onClose).toHaveBeenCalled();
  });

  it("asks before it adds to a draft, in both forms", () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft");
    render(wrap(<Composer variant="modal" onClose={vi.fn()} />));
    fireEvent.change(modalTextarea(), { target: { value: over } });
    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));
    fireEvent.click(screen.getByRole("button", { name: "ADD TO MY DRAFT" }));
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(`an older draft\n\n${over}`);
    cleanup();

    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: over } });
    fireEvent.click(screen.getByRole("button", { name: OFFER_NAME }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
});

const ARTICLE = "ARTICLE: opens the article editor";
const article = () => screen.getByRole("button", { name: ARTICLE });
const post = "We moved our node last night.";

/** A photo whose upload the test finishes itself. */
function holdUpload(): (v: typeof COVER) => Promise<void> {
  let finish: (v: typeof COVER) => void = () => {};
  uploadBlogCoverImage.mockImplementation(() => new Promise<typeof COVER>((r) => (finish = r)));
  return (v) => act(async () => finish(v));
}

describe("Post | Article", () => {
  it("stands in the opened composer: Post is where you are, Article is a button", () => {
    signedIn();
    renderInline();
    const pair = screen.getByRole("group", { name: "What to write" });
    expect(pair.querySelector("[aria-current]")).toHaveTextContent("POST");
    expect(pair.querySelectorAll("button")).toHaveLength(1);
    expect(article()).toBeEnabled();
  });

  it.each([
    ["a closed composer", { startExpanded: false }],
    ["a community", { groupId: 12 }],
    ["a validator page", { pageId: 34 }],
  ])("isn't there in %s", (_name, props) => {
    signedIn();
    renderInline(props);
    expect(screen.queryByRole("group", { name: "What to write" })).toBeNull();
  });

  it("can't be pressed before it is known whose editor that is", () => {
    renderInline();
    expect(article()).toBeDisabled();
  });

  it("empty: opens the editor and leaves a draft alone", () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft");
    renderInline();
    fireEvent.click(article());
    expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL);
    expect(uploadBlogCoverImage).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe("an older draft");
    expect(readHandoff()).toEqual({ cover: null, notice: "none", text: "none" });
  });

  it("with text: it becomes the draft; a draft of nothing but spaces isn't one", () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, " \n ");
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    fireEvent.click(article());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL);
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(post);
    expect(inlineTextarea()).toHaveValue("");
  });

  it("with text and a draft: asks, and going back changes nothing", async () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft");
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    article().focus();
    fireEvent.click(article());

    const question = screen.getByRole("dialog", { name: "You already have an article draft" });
    expect(question).toHaveTextContent("We can add this post to the end of it. Nothing in your draft is replaced.");
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "BACK TO MY POST" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(inlineTextarea()).toHaveValue(post);
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe("an older draft");
    expect(readHandoff()).toBeNull();
    await waitFor(() => expect(article()).toHaveFocus());
  });

  it("adds the post to the end of the draft, never over it", () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft\n");
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    fireEvent.click(article());
    fireEvent.click(screen.getByRole("button", { name: "ADD TO MY DRAFT" }));
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(`an older draft\n\n${post}`);
    expect(readHandoff()).toEqual({ cover: null, notice: "none", text: "added" });
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("a photo without text: no question, the draft's text stays", async () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft");
    uploadBlogCoverImage.mockResolvedValue(COVER);
    renderInline();
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    fireEvent.click(article());
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe("an older draft");
    expect(readHandoff()).toEqual({ cover: COVER, notice: "none", text: "none" });
  });

  it("a GIF without text: the editor says that it couldn't come along", () => {
    signedIn();
    renderInline();
    fireEvent.click(screen.getByRole("button", { name: "Attach a GIF" }));
    fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
    fireEvent.click(article());
    expect(push).toHaveBeenCalledTimes(1);
    expect(readHandoff()).toEqual({ cover: null, notice: "gif_dropped", text: "none" });
  });

  it("asks once: a second press while the photo is on its way does nothing", async () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft");
    const finish = holdUpload();
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    fireEvent.click(article());
    fireEvent.click(screen.getByRole("button", { name: "ADD TO MY DRAFT" }));
    fireEvent.click(screen.getByRole("button", { name: "MOVING…" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await finish(COVER);
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe(`an older draft\n\n${post}`);
  });

  it("locks the post while the photo is on its way, and keeps the focus", async () => {
    signedIn();
    const finish = holdUpload();
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    article().focus();
    fireEvent.click(article());

    const moving = screen.getByRole("button", { name: "MOVING…" });
    expect(moving).toHaveAttribute("aria-busy", "true");
    expect(moving).toHaveFocus();
    expect(moving).toBeEnabled();
    expect(inlineTextarea()).toBeDisabled();
    expect(screen.getByRole("button", { name: "POST" })).toBeDisabled();
    expect(screen.getByLabelText("Remove photo")).toBeDisabled();
    fireEvent.click(moving);
    expect(uploadBlogCoverImage).toHaveBeenCalledTimes(1);

    await finish(COVER);
    expect(push).toHaveBeenCalledTimes(1);
    expect(inlineTextarea()).toBeEnabled();
  });

  it("a post thrown away meanwhile goes nowhere, and the next one can move", async () => {
    signedIn();
    const finish = holdUpload();
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    fireEvent.click(article());
    fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
    fireEvent.click(screen.getByRole("button", { name: "DISCARD" }));
    await finish(COVER);
    expect(push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /What's the .*POST/ }));
    fireEvent.change(inlineTextarea(), { target: { value: "A new one." } });
    fireEvent.click(article());
    expect(window.localStorage.getItem(DRAFT_KEY)).toBe("A new one.");
  });

  it("a window closed meanwhile goes nowhere either", async () => {
    signedIn();
    const finish = holdUpload();
    const view = renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    fireEvent.click(article());
    view.unmount();
    await finish(COVER);
    expect(push).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("says so when it can't be saved, and the post stays", () => {
    signedIn();
    renderInline();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    fireEvent.click(article());
    full.mockRestore();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't move this post. Your text is still here.");
    expect(inlineTextarea()).toHaveValue(post);
    expect(inlineTextarea()).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("empty: the editor opens even when nothing can be saved", () => {
    signedIn();
    renderInline();
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    fireEvent.click(article());
    full.mockRestore();
    expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("an article editor that is already open", () => {
  const body = () => screen.getByPlaceholderText(/write/i) as HTMLTextAreaElement;
  const notice = () =>
    within(screen.getByRole("form", { name: "Compose an article" })).getByText(/your (post|photo)|the photo|a gif/i);
  const both = () =>
    render(
      wrap(
        <>
          <Composer variant="inline" startExpanded viewerHandle="alice" />
          <BlogComposer />
        </>,
      ),
    );

  it("takes the post in after the words it hasn't saved yet, and doesn't write over it later", () => {
    vi.useFakeTimers();
    try {
      signedIn();
      both();
      fireEvent.change(body(), { target: { value: "Not saved yet." } });
      expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
      fireEvent.change(inlineTextarea(), { target: { value: post } });
      fireEvent.click(article());
      fireEvent.click(screen.getByRole("button", { name: "ADD TO MY DRAFT" }));

      expect(body()).toHaveValue(`Not saved yet.\n\n${post}`);
      expect(notice()).toHaveTextContent("Your post text is at the end of your article.");
      act(() => vi.advanceTimersByTime(20));
      expect(screen.getByRole("form", { name: "Compose an article" })).toHaveFocus();
      expect(push).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(20_000));
      expect(window.localStorage.getItem(DRAFT_KEY)).toBe(`Not saved yet.\n\n${post}`);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["an empty post", "a photo alone", "a GIF alone"])(
    "keeps the words it hasn't saved yet when %s comes",
    async (what) => {
      signedIn();
      window.localStorage.setItem(DRAFT_KEY, "Saved.");
      both();
      expect(body()).toHaveValue("Saved.");
      if (what === "a photo alone") {
        uploadBlogCoverImage.mockResolvedValue(COVER);
        await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
      }
      if (what === "a GIF alone") {
        fireEvent.click(screen.getByRole("button", { name: "Attach a GIF" }));
        fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
      }
      fireEvent.change(body(), { target: { value: "Saved. And more." } });
      fireEvent.click(article());

      // The editor takes the focus once the post has arrived.
      await waitFor(() =>
        expect(screen.getByRole("form", { name: "Compose an article" })).toHaveFocus(),
      );
      expect(readHandoff()).toBeNull();
      expect(body()).toHaveValue("Saved. And more.");
      cleanup();
      expect(window.localStorage.getItem(DRAFT_KEY)).toBe("Saved. And more.");
    },
  );

  it("an editor that is still empty takes the text as its draft", () => {
    signedIn();
    both();
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    fireEvent.click(article());
    expect(body()).toHaveValue(post);
    expect(notice()).toHaveTextContent("Your post text moved here.");
    expect(push).not.toHaveBeenCalled();
  });

  it.each([
    ["a photo that can't be uploaded", "The photo couldn't be used as a cover."],
    ["a GIF", "A GIF can't be used as a cover."],
  ])("has a cover: %s, and nobody is told to add one", async (what, sentence) => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: COVER, notice: "none", text: "none" }));
    both();
    if (what === "a GIF") {
      fireEvent.click(screen.getByRole("button", { name: "Attach a GIF" }));
      fireEvent.click(screen.getByRole("button", { name: "pick test gif" }));
    } else {
      uploadBlogCoverImage.mockRejectedValue(new Error("offline"));
      await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    }
    fireEvent.click(article());
    await waitFor(() => expect(notice().textContent).toBe(sentence));
    expect(screen.getByAltText("Cover image preview")).toHaveAttribute("src", COVER.url);
  });

  it("keeps the cover it has", async () => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: COVER, notice: "none", text: "none" }));
    both();
    expect(notice()).toHaveTextContent("Your photo is the cover now.");
    uploadBlogCoverImage.mockResolvedValue({ ...COVER, attachment_id: 78, url: `${COVER.url}?second` });
    await attachPhoto(new File(["png"], "shot.png", { type: "image/png" }));
    fireEvent.click(article());
    await waitFor(() =>
      expect(notice().textContent).toBe("The photo couldn't be used as a cover."),
    );
    expect(screen.getByAltText("Cover image preview")).toHaveAttribute("src", COVER.url);
  });

  it("an article that is being edited doesn't: a new one opens", () => {
    signedIn();
    render(
      wrap(
        <>
          <BlogComposer editingPostId={9} initialValues={{ title: "Existing", content: "Published text" }} />
          <Composer variant="inline" startExpanded viewerHandle="alice" />
        </>,
      ),
    );
    fireEvent.change(inlineTextarea(), { target: { value: post } });
    fireEvent.click(article());
    expect(push).toHaveBeenCalledWith(BLOG_CREATE_URL);
    expect(body()).toHaveValue("Published text");
  });
});

describe("BlogComposer consumes the handoff once", () => {
  it("applies the cover, shows the notice, deletes the record; a second mount does not re-apply", () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, over);
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: COVER, notice: "none" }));

    const first = render(wrap(<BlogComposer />));
    expect(screen.getByRole("status")).toHaveTextContent("Your post text moved here.");
    expect(screen.getByAltText("Cover image preview")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/write/i)).toHaveValue(over);
    expect(window.localStorage.getItem(HANDOFF_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss notice" }));
    expect(screen.queryByRole("status")).toBeNull();
    first.unmount();

    render(wrap(<BlogComposer />));
    expect(screen.queryByText(/moved here/)).toBeNull();
    expect(screen.queryByAltText("Cover image preview")).toBeNull();
  });

  it("explains a photo that couldn't become the cover", () => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: null, notice: "photo_failed" }));
    render(wrap(<BlogComposer />));
    expect(screen.getByRole("status")).toHaveTextContent(/photo couldn't be used as a cover/i);
    expect(screen.queryByAltText("Cover image preview")).toBeNull();
  });

  it("explains a GIF that couldn't move", () => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: null, notice: "gif_dropped" }));
    render(wrap(<BlogComposer />));
    expect(screen.getByRole("status")).toHaveTextContent(/GIF can't be used as a cover/i);
  });

  it.each([
    [{ text: "moved", notice: "none", cover: COVER }, "Your post text moved here."],
    [{ text: "added", notice: "none", cover: null }, "Your post text is at the end of your article."],
    [
      { text: "added", notice: "gif_dropped", cover: null },
      "Your post text is at the end of your article. A GIF can't be used as a cover; you can add an image below.",
    ],
    [{ text: "none", notice: "none", cover: COVER }, "Your photo is the cover now."],
    [
      { text: "none", notice: "photo_failed", cover: null },
      "The photo couldn't be used as a cover; you can add one below.",
    ],
  ])("says what became of %o", (record, sentence) => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify(record));
    render(wrap(<BlogComposer />));
    expect(screen.getByRole("status").textContent).toBe(sentence);
  });

  it("opens at the form after a move, with nothing to say about an empty post", async () => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: null, notice: "none", text: "none" }));
    render(wrap(<BlogComposer />));
    await waitFor(() => expect(screen.getByRole("form", { name: "Compose an article" })).toHaveFocus());
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("leaves the page where it is without a move", async () => {
    signedIn();
    window.localStorage.setItem(DRAFT_KEY, "an older draft");
    render(wrap(<BlogComposer />));
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    expect(document.body).toHaveFocus();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("leaves the record alone in edit mode", () => {
    signedIn();
    window.localStorage.setItem(HANDOFF_KEY, JSON.stringify({ cover: COVER, notice: "none" }));
    render(wrap(<BlogComposer editingPostId={9} initialValues={{ title: "Existing" }} />));
    expect(screen.queryByRole("status")).toBeNull();
    expect(window.localStorage.getItem(HANDOFF_KEY)).not.toBeNull();
  });
});

describe("sign-out clears the handoff", () => {
  it("the handoff family is a viewer-scoped storage key", () => {
    expect(LONG_FORM_HANDOFF_KEY_BASE).toBe("bcc.blog.handoff");
    expect(VIEWER_SCOPED_STORAGE_KEYS).toContain(LONG_FORM_HANDOFF_KEY_BASE);
  });
});
