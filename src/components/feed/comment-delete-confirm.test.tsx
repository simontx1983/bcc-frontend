/**
 * Deleting a feed comment confirms first, and a failure is visible.
 *
 * The delete was one click from the overflow menu, and its only failure
 * signal was the comment silently reappearing when the optimistic removal
 * rolled back. The confirmation is held at THREAD level for exactly that
 * reason: the row unmounts the moment the optimistic removal lands, so a
 * dialog owned by the row could never report the failure.
 *
 * Real React Query + the real delete mutation, stubbed endpoints.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type Comment } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: 7 } } }),
  getSession: async () => ({ user: { id: 7 } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const api = vi.hoisted(() => ({ listComments: vi.fn(), deleteComment: vi.fn() }));
vi.mock("@/lib/api/comment-endpoints", () => ({
  listComments: (...a: unknown[]) => api.listComments(...a),
  deleteComment: (...a: unknown[]) => api.deleteComment(...a),
  createComment: vi.fn(),
  setCommentStoke: vi.fn(),
  removeCommentStoke: vi.fn(),
}));

// The overflow menu rides in AuthorBadge's `trailing` slot; render only that.
vi.mock("@/components/identity/AuthorBadge", () => ({
  AuthorBadge: ({ trailing }: { trailing?: ReactNode }) => <div>{trailing}</div>,
}));
vi.mock("@/components/feed/HelpfulButton", () => ({ CommentHelpfulButton: () => null }));
vi.mock("@/hooks/useCommentStoke", () => ({
  useCommentStoke: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useGiphyIntegration", () => ({
  useGiphyIntegration: () => ({ enabled: false }),
}));

const { CommentDrawer } = await import("@/components/feed/CommentDrawer");
const { Dialog } = await import("@/components/ui/Dialog");

const COMMENT: Comment = {
  id: "comment_1",
  comment_id: "comment_1",
  feed_id: "feed_1",
  author: {
    id: 7,
    handle: "anvil",
    display_name: "Anvil",
    avatar_url: "",
    reputation_tier: "neutral",
    reputation_tier_label: "Neutral",
  },
  body: "measured words",
  mentions: [],
  posted_at: "2026-11-10T00:00:00Z",
  permissions: { can_delete: { allowed: true, unlock_hint: null } },
} as Comment;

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
});

let client: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  api.listComments.mockResolvedValue({ items: [COMMENT], next_cursor: null });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

async function openDelete() {
  render(
    <QueryClientProvider client={client}>
      <CommentDrawer feedId="feed_1" isOpen />
    </QueryClientProvider>,
  );
  await screen.findByText("measured words");
  fireEvent.click(screen.getByRole("button", { name: "More actions" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  return screen.getByRole("dialog", { name: "Delete this comment?" });
}

describe("CommentDrawer delete", () => {
  it("Delete opens a confirmation and sends nothing", async () => {
    const dialog = await openDelete();
    expect(within(dialog).getByRole("button", { name: "DELETE" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "CANCEL" })).toBeInTheDocument();
    expect(api.deleteComment).not.toHaveBeenCalled();
    // The comment is still on screen — nothing optimistic has happened.
    expect(screen.getByText("measured words")).toBeInTheDocument();
  });

  it("confirming deletes and closes", async () => {
    api.deleteComment.mockResolvedValue({ comment_id: "comment_1" });
    const dialog = await openDelete();
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));
    await waitFor(() =>
      expect(api.deleteComment).toHaveBeenCalledWith({ feedId: "feed_1", commentId: "comment_1" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("closing the confirm returns focus to the More actions trigger", async () => {
    const dialog = await openDelete();
    fireEvent.click(within(dialog).getByRole("button", { name: "CANCEL" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "More actions" }));
  });

  it("CANCEL sends nothing", async () => {
    const dialog = await openDelete();
    fireEvent.click(within(dialog).getByRole("button", { name: "CANCEL" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.deleteComment).not.toHaveBeenCalled();
  });

  it("a failure survives the optimistic rollback and shows in the dialog", async () => {
    api.deleteComment.mockRejectedValue(
      new BccApiError("bcc_forbidden", "raw server prose", 403, null),
    );
    const dialog = await openDelete();
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("You can only delete your own comments.");
    expect(alert.className).toContain("text-bcc-text-error");
    expect(screen.queryByText(/raw server prose/)).toBeNull();
    // Rolled back: the comment is back under the still-open dialog.
    expect(await screen.findByText("measured words")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "TRY AGAIN" })).toBeEnabled();
  });
});

describe("the focus after the question", () => {
  const comment = (n: number): Comment => ({ ...COMMENT, id: `comment_${n}`, comment_id: `comment_${n}`, body: `words ${n}` }) as Comment;
  const more = (n: number) =>
    within(screen.getByText(`words ${n}`).closest("article")!).getByRole("button", { name: "More actions" });

  /** Asks to delete comment `n` of `count`, inside the box the post page has around them. */
  async function ask(n: number, count?: number, inViewer = false) {
    if (count !== undefined) {
      api.listComments.mockResolvedValue({ items: Array.from({ length: count }, (_, i) => comment(i + 1)), next_cursor: null });
    }
    const comments = <CommentDrawer feedId="feed_1" isOpen />;
    render(
      <QueryClientProvider client={client}>
        {inViewer
          ? <Dialog title="Photo" onClose={() => {}}>{comments}</Dialog>
          : <div tabIndex={-1} role="region" aria-label="Comments">{comments}</div>}
        <input aria-label="Elsewhere" />
      </QueryClientProvider>,
    );
    await screen.findByText(`words ${n}`);
    fireEvent.click(more(n));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    return screen.getByRole("dialog", { name: "Delete this comment?" });
  }
  const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  /** The drawer moves the focus in an effect, which can run after the dialog is gone. */
  const focusOn = (el: () => Element | null) => waitFor(() => expect(el()).toHaveFocus());

  it("refused, then cancelled: the comment's new button has it", async () => {
    let refuse: (err: unknown) => void = () => {};
    api.deleteComment.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    const dialog = await ask(2, 3);
    const before = more(2);
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));
    // Taken away while it is sent, and put back with a new button.
    await waitFor(() => expect(screen.queryByText("words 2")).toBeNull());
    refuse(new BccApiError("bcc_unavailable", "raw", 503, null));
    await within(dialog).findByRole("alert");
    fireEvent.click(within(dialog).getByRole("button", { name: "CANCEL" }));
    await closed();
    expect(before.isConnected).toBe(false);
    expect(more(2)).toHaveFocus();
  });

  it.each([
    ["the next comment", 2, 3],
    ["the one before it, after the last", 3, 2],
  ])("deleted: it goes to %s", async (_name, n, left) => {
    api.deleteComment.mockResolvedValue({ comment_id: `comment_${n}` });
    const dialog = await ask(n, 3);
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));
    await closed();
    expect(screen.queryByText(`words ${n}`)).toBeNull();
    await focusOn(() => more(left));
  });

  // Its reply is drawn anew without it, so that button is gone as well.
  it("deleted, with a reply below it: it stays in the list", async () => {
    api.deleteComment.mockResolvedValue({ comment_id: "comment_1" });
    api.listComments.mockResolvedValue({
      items: [comment(1), { ...comment(2), parent_id: "comment_1" }, comment(3)],
      next_cursor: null,
    });
    const dialog = await ask(1);
    const reply = more(2);
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));
    await closed();
    expect(reply.isConnected).toBe(false);
    await focusOn(() => more(3));
  });

  it("deleted, and it was the only one: it goes to the comments' box", async () => {
    api.deleteComment.mockResolvedValue({ comment_id: "comment_1" });
    const dialog = await ask(1, 1);
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));
    await closed();
    await focusOn(() => screen.getByRole("region", { name: "Comments" }));
  });

  // The photo viewer is a window itself and stays open.
  it.each([
    ["the next comment", 2],
    ["the viewer, when it was the only one", 1],
  ])("deleted inside the photo viewer: it goes to %s", async (_name, count) => {
    api.deleteComment.mockResolvedValue({ comment_id: "comment_1" });
    const dialog = await ask(1, count, true);
    fireEvent.click(within(dialog).getByRole("button", { name: "DELETE" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Delete this comment?" })).toBeNull());
    const viewer = screen.getByRole("dialog", { name: "Photo" });
    await focusOn(() => (count === 2 ? more(2) : viewer.firstElementChild));
  });
});
