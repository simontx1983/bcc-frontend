/**
 * The comments under a post, on the post's own page: they are in a box of
 * their own, so the comment field can't float over the post, and the comment
 * button goes to the first comment, or to the field when there is none.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem } from "@/lib/api/types";

const auth = vi.hoisted(() => ({ signedIn: true }));
const motion = vi.hoisted(() => ({ reduced: false }));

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
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => motion.reduced }));

const { PostDetail } = await import("@/components/feed/PostDetail");

const POST = {
  id: "feed_7",
  post_kind: "status",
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
  body: { text: "A long post." },
  reactions: { kind_grammar: "social", counts: {}, viewer_reaction: null, viewer_has_stoked: false, stoke_count: 0 },
  comment_count: 0,
  permissions: {},
  links: { self: "/u/anvil/post/ABCDEFGH", author: "/u/anvil" },
} as unknown as FeedItem;

let scrolled: Array<{ to: Element; how: unknown }> = [];

beforeEach(() => {
  auth.signedIn = true;
  motion.reduced = false;
  scrolled = [];
  Element.prototype.scrollIntoView = function (this: Element, how?: unknown) {
    scrolled.push({ to: this, how });
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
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
  vi.restoreAllMocks();
});

function open(comment_count: number): HTMLElement {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PostDetail item={{ ...POST, comment_count }} />
    </QueryClientProvider>,
  );
  return screen.getByRole("region", { name: "Comments" });
}

describe("the comments' box", () => {
  it("holds the comment field and nothing of the post, so the field stays below the post", () => {
    const box = open(0);
    const form = within(box).getByLabelText("Write a comment").closest("form");
    expect(form).toHaveClass("sticky", "bottom-0");
    expect(form?.parentElement).toBe(box);
    expect(box).not.toHaveTextContent("A long post.");
    expect(within(box).queryByTitle(/^Jump to/)).toBeNull();
  });
});

describe("writing a comment", () => {
  let frames = new Map<number, () => void>();
  beforeEach(() => {
    let last = 0;
    frames = new Map();
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
      last += 1;
      frames.set(last, run);
      return last;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      frames.delete(id);
    });
  });
  const nextFrame = () => {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((run) => run());
  };

  /** Its bottom edge now. It moves with the page, unless it is stuck to the bottom of it. */
  const formAt = (form: HTMLElement, column: HTMLElement, bottom: number, stuck = false) => {
    const start = column.scrollTop;
    form.getBoundingClientRect = () => ({ bottom: stuck ? bottom : bottom - (column.scrollTop - start) }) as DOMRect;
  };
  /** The post inside the column that scrolls, already 100 px down. */
  const write = (visibleHeight: number, formBottom: number, stuck = false) => {
    vi.stubGlobal("visualViewport", { offsetTop: 0, height: visibleHeight });
    const field = within(open(0)).getByLabelText("Write a comment");
    const form = field.closest("form") as HTMLElement;
    const column = field.closest("article") as HTMLElement;
    column.style.overflowY = "auto";
    column.scrollTop = 100;
    formAt(form, column, formBottom, stuck);
    act(() => field.focus());
    frames.clear();
    fireEvent.change(field, { target: { value: "Three lines of text" } });
    return { form, field, column };
  };

  it("keeps the send button on the screen when the box reaches past the visible part", () => {
    const { field, column } = write(440, 530);
    fireEvent.change(field, { target: { value: "Three lines of text, and one more" } });
    // The browser follows the cursor first, and stops too early.
    column.scrollTop = 130;
    nextFrame();
    expect(column.scrollTop).toBe(190);
  });

  it("does the same on a phone, where the whole window scrolls and glides unless told not to", () => {
    let top = 100;
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => top);
    // The page has `scroll-behavior: smooth`: only "instant" has moved it by the time we look.
    vi.spyOn(window, "scrollTo").mockImplementation(((to: ScrollToOptions) => {
      if (to.behavior === "instant") top = to.top ?? 0;
    }) as typeof window.scrollTo);
    vi.stubGlobal("visualViewport", { offsetTop: 0, height: 440 });
    const field = within(open(0)).getByLabelText("Write a comment");
    const form = field.closest("form") as HTMLElement;
    form.getBoundingClientRect = () => ({ bottom: 530 - (top - 100) }) as DOMRect;
    act(() => field.focus());
    frames.clear();
    fireEvent.change(field, { target: { value: "Four lines of text" } });
    nextFrame();
    expect(top).toBe(190);
  });

  it("leaves the comments where they are when scrolling doesn't move the box", () => {
    // Stuck to the bottom of the page, under a phone's keyboard.
    const { field, column } = write(440, 500, true);
    for (const value of ["one", "two", "three"]) {
      fireEvent.change(field, { target: { value } });
      nextFrame();
      expect(column.scrollTop).toBe(100);
    }
  });

  it("doesn't move the page while the whole box is visible", () => {
    const { column } = write(440, 380);
    nextFrame();
    expect(column.scrollTop).toBe(100);
  });

  it("doesn't pull the page back once the writer has left the box", () => {
    const { form, field, column } = write(440, 440);
    nextFrame();
    act(() => field.blur());
    formAt(form, column, 900);
    fireEvent.change(field, { target: { value: "Changed from elsewhere" } });
    nextFrame();
    expect(column.scrollTop).toBe(100);
  });
});

describe("the comment button", () => {
  it("goes to the top of the comments when there are any", () => {
    const box = open(3);
    fireEvent.click(screen.getByTitle("Jump to comments"));
    expect(scrolled).toEqual([{ to: box, how: { block: "start", behavior: "smooth" } }]);
    expect(box).toHaveFocus();
  });

  it("goes to the field when there is none", () => {
    const field = within(open(0)).getByLabelText("Write a comment");
    fireEvent.click(screen.getByTitle("Jump to comments"));
    expect(scrolled).toEqual([{ to: field, how: { block: "center", behavior: "smooth" } }]);
    expect(field).toHaveFocus();
  });

  it("signed out there is no field: it goes to the box, which says how to join in", () => {
    auth.signedIn = false;
    const box = open(0);
    expect(within(box).getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Jump to comments"));
    expect(scrolled.map((s) => s.to)).toEqual([box]);
    expect(box).toHaveFocus();
  });

  it("jumps without gliding for people who ask for less motion", () => {
    motion.reduced = true;
    open(3);
    fireEvent.click(screen.getByTitle("Jump to comments"));
    expect(scrolled[0]?.how).toEqual({ block: "start", behavior: "auto" });
  });
});
