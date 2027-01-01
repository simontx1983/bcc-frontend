/**
 * "Comment" in the photo view goes to the photo view's own comment field.
 *
 * Opened from the post's own page there are two fields for one post: the
 * page's, first in the document, and the viewer's. The button used to take
 * the first, so the page behind the window scrolled and took the focus.
 * They shared an id too; now each field has its own.
 *
 * The post page, the viewer, its window and the comment field are the real
 * ones, so the button has to find the right field among them.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const auth = vi.hoisted(() => ({ signedIn: true }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () =>
    auth.signedIn
      ? { data: { user: { id: "1", handle: "ada" }, bccToken: "x" }, status: "authenticated" }
      : { data: null, status: "unauthenticated" },
  getSession: async () => null,
  signOut: vi.fn(async () => undefined),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/u/anvil/post/ABCDEFGH",
  useSearchParams: () => new URLSearchParams(),
}));

const { PostDetail } = await import("@/components/feed/PostDetail");
const { GifBody, PhotoBody } = await import("@/components/feed/FeedPostBody");

const PHOTO = {
  id: "feed_7",
  post_kind: "photo",
  external_id: 700,
  posted_at: "2026-11-10T00:00:00Z",
  scope_tags: [],
  author: {
    user_id: 7,
    handle: "anvil",
    display_name: "Anvil",
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
  },
  body: { photo_url: "https://media.example/photo.jpg", alt: "A rack", caption: "" },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
  comment_count: 0,
  permissions: {},
  links: { self: "/u/anvil/post/ABCDEFGH", author: "/u/anvil" },
} as unknown as FeedItem;
const OTHER_PHOTO = {
  ...PHOTO,
  id: "feed_8",
  body: { photo_url: "https://media.example/other.jpg", alt: "A desk", caption: "" },
} as unknown as FeedItem;
const GIF = { ...PHOTO, post_kind: "gif", body: { gif_url: "https://media.example/wave.gif", caption: "" } } as unknown as FeedItem;

let scrolledTo: Element[] = [];

beforeAll(() => {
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
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolledTo.push(this);
  };
});

beforeEach(() => {
  auth.signedIn = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(
        JSON.stringify({ data: { items: [], pagination: { next_cursor: null, has_more: false } }, _meta: {} }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Opens the picture and hands back the window. */
function open(node: ReactNode, picture: string): HTMLElement {
  render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: picture }));
  scrolledTo = [];
  return screen.getByRole("dialog");
}

/** The phone's row of buttons and the desktop's: both in the page, CSS shows one. */
function commentButtons(viewer: HTMLElement): HTMLElement[] {
  const buttons = within(viewer).getAllByTitle("Jump to comments");
  expect(buttons).toHaveLength(2);
  return buttons;
}

function expectOwnField(viewer: HTMLElement) {
  const field = within(viewer).getByPlaceholderText("Write a comment…");
  // The id is this field's alone, so its label belongs to it and no other.
  expect(field.id).not.toBe("");
  expect(Array.from(document.querySelectorAll("textarea"), (t) => t.id).filter((id) => id === field.id)).toHaveLength(1);
  expect(within(viewer).getByLabelText("Write a comment")).toBe(field);
  for (const button of commentButtons(viewer)) {
    scrolledTo = [];
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(field);
    expect(scrolledTo).toEqual([field]);
  }
}

describe("Comment in the photo view", () => {
  it("opened from the post's own page: the viewer's field, not the page's", () => {
    const viewer = open(<PostDetail item={PHOTO} />, "A rack");
    // The page behind has a field for the same post, and it comes first.
    const all = document.querySelectorAll("textarea");
    expect(all).toHaveLength(2);
    expect(viewer.contains(all[0] as Element)).toBe(false);
    expectOwnField(viewer);
  });

  it("a GIF on its own page: the same", () => {
    const viewer = open(<PostDetail item={GIF} />, "Open GIF");
    expectOwnField(viewer);
  });

  it("opened from a list: the field of the picture that was opened", () => {
    const viewer = open(
      <>
        <PhotoBody item={PHOTO} />
        <PhotoBody item={OTHER_PHOTO} />
        <GifBody item={GIF} />
      </>,
      "A desk",
    );
    expectOwnField(viewer);
  });

  it("no field in the viewer: it goes to the viewer's comments, and nothing behind the window moves", () => {
    auth.signedIn = false;
    const viewer = open(
      <>
        <textarea id="comment-feed_7" aria-label="Behind" />
        <PhotoBody item={PHOTO} />
      </>,
      "A rack",
    );
    expect(within(viewer).queryByRole("textbox")).toBeNull();
    for (const button of commentButtons(viewer)) {
      const comments = within(viewer).getByRole("region", { name: "Comments" });
      scrolledTo.length = 0;
      button.focus();
      fireEvent.click(button);
      expect(document.activeElement).toBe(comments);
      expect(scrolledTo).toEqual([comments]);
    }
  });
});
