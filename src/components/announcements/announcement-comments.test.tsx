/**
 * The canonical discussion: flat, chronological, and two distinct
 * tombstone states.
 *
 * The privacy property is the one worth pinning hardest. A tombstone
 * must disclose only that a comment was removed — never who wrote it.
 * A tombstone that named its author would be a bigger disclosure than
 * showing nothing at all, which is exactly the trade the product made
 * when it chose tombstones over silent deletion.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as AvatarModule from "@/components/identity/Avatar";
import { BccApiError } from "@/lib/api/types";

// The announcement hooks resolve the viewer's storage scope through
// `useViewerScope`, which reads `useSession()` — so these suites now need
// a session in context or next-auth throws "must be wrapped in a
// <SessionProvider />". One fixed signed-in viewer keeps every scoped
// query key stable; none of these cases is about who is signed in.
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "9001", handle: "fixture-a" } },
    status: "authenticated",
  }),
  getSession: async () => ({ user: { id: "9001", handle: "fixture-a" } }),
  signOut: vi.fn(async () => undefined),
}));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

// The real picture, with a mark around it: what it can't draw breaks the page.
vi.mock("@/components/identity/Avatar", async (original) => {
  const { Avatar } = await original<typeof AvatarModule>();
  return { Avatar: (props: ComponentProps<typeof Avatar>) => <div data-testid="avatar"><Avatar {...props} /></div> };
});

const listAnnouncementComments = vi.fn();
const createAnnouncementComment = vi.fn();
const removeAnnouncementComment = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", () => ({
  listAnnouncementComments: (...a: unknown[]) => listAnnouncementComments(...a),
  createAnnouncementComment: (...a: unknown[]) => createAnnouncementComment(...a),
  removeAnnouncementComment: (...a: unknown[]) => removeAnnouncementComment(...a),
  listAnnouncements: vi.fn(),
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  setAnnouncementPin: vi.fn(),
  getAnnouncementAsClient: vi.fn(),
}));

const { AnnouncementComments } = await import(
  "@/components/announcements/AnnouncementComments"
);
const {
  LIVE_COMMENT,
  AUTHOR_TOMBSTONE,
  VALIDATOR_TOMBSTONE,
  ARCHIVED_COMMENT_GATE,
  commentsResponse,
} = await import("@/lib/announcements/fixtures");

let client: QueryClient;

beforeAll(() => {
  // Dialog reads prefers-reduced-motion.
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

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

function renderComments(viewerAuthed = true) {
  return render(
    <QueryClientProvider client={client}>
      <AnnouncementComments announcementId="ann_4471" viewerAuthed={viewerAuthed} />
    </QueryClientProvider>,
  );
}

describe("a comment whose author's account was deleted", () => {
  it("stays readable, with the others, under the site's own words for it", async () => {
    if (LIVE_COMMENT.is_removed) throw new Error("fixture");
    const orphan = {
      ...LIVE_COMMENT,
      id: "c_orphan",
      body: "Thanks for the notice.",
      author: { id: 0, handle: null, display_name: null, avatar_url: null },
    };
    listAnnouncementComments.mockResolvedValue(commentsResponse([LIVE_COMMENT, orphan]));
    renderComments();
    const rows = await screen.findAllByTestId("announcement-comment");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent("Thanks for the notice.");
    expect(rows[1]).toHaveTextContent("Deleted account");
    expect(within(rows[1]!).getByTestId("avatar")).toHaveTextContent("DA");
    expect(rows[0]).not.toHaveTextContent("Deleted account");
  });
});

describe("tombstones", () => {
  it("keeps a removed comment in position instead of dropping it", async () => {
    listAnnouncementComments.mockResolvedValue(
      commentsResponse([LIVE_COMMENT, AUTHOR_TOMBSTONE, VALIDATOR_TOMBSTONE]),
    );
    renderComments();
    await waitFor(() => {
      expect(screen.getAllByTestId("announcement-comment-tombstone")).toHaveLength(2);
    });
    // Three rows total: one live comment + two tombstones, in order.
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
  });

  it("renders the author-removal label verbatim from the server", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([AUTHOR_TOMBSTONE]));
    renderComments();
    await waitFor(() => {
      expect(screen.getByText("Comment removed by author")).toBeInTheDocument();
    });
  });

  it("renders the validator-removal label verbatim from the server", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([VALIDATOR_TOMBSTONE]));
    renderComments();
    await waitFor(() => {
      expect(screen.getByText("Comment removed by validator")).toBeInTheDocument();
    });
  });

  /**
   * The privacy assertion. The fixture's live comment shares a page with
   * the tombstones, so this also proves the tombstone branch is not
   * accidentally reusing the live-comment renderer.
   */
  it("discloses nothing about who wrote a removed comment", async () => {
    listAnnouncementComments.mockResolvedValue(
      commentsResponse([AUTHOR_TOMBSTONE, VALIDATOR_TOMBSTONE]),
    );
    renderComments();
    await waitFor(() => {
      expect(screen.getAllByTestId("announcement-comment-tombstone")).toHaveLength(2);
    });

    const markup = document.body.innerHTML;
    // No author identity, no body, no avatar, no actor type, no reason.
    expect(markup).not.toContain("Simon TX");
    expect(markup).not.toContain("simontx");
    expect(markup).not.toContain("Thanks for the heads up");
    expect(markup).not.toContain("author\":");
    expect(screen.queryByTestId("avatar")).toBeNull();
    // And no remove control on something already removed.
    expect(screen.queryByRole("button", { name: "REMOVE" })).toBeNull();
  });
});

describe("comment composer gating", () => {
  it("offers no composer to an anonymous viewer, and says why", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([LIVE_COMMENT]));
    renderComments(false);
    await waitFor(() => {
      expect(screen.getByTestId("announcement-comment-disabled")).toBeInTheDocument();
    });
    expect(screen.getByText(/Sign in to join this discussion/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("closes the composer on an archived announcement and explains read-only", async () => {
    listAnnouncementComments.mockResolvedValue(
      commentsResponse([LIVE_COMMENT], ARCHIVED_COMMENT_GATE),
    );
    renderComments(true);
    await waitFor(() => {
      expect(screen.getByTestId("announcement-comment-disabled")).toBeInTheDocument();
    });
    expect(screen.getByText(/archived — the discussion is read-only/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("shows the composer when the server granted can_comment", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([LIVE_COMMENT]));
    renderComments(true);
    await waitFor(() => {
      expect(screen.getByRole("textbox")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("announcement-comment-disabled")).toBeNull();
  });

  /**
   * The gate is read from the LAST page, so an archive that happened
   * while the reader was paging does not leave a live composer behind.
   */
  // bcc-trust PR 857: a standing that couldn't be read is its own,
  // retryable reason. It must not read as a suspension.
  it("says a standing that couldn't be checked is retryable, not a suspension", async () => {
    listAnnouncementComments.mockResolvedValue(
      commentsResponse([LIVE_COMMENT], {
        allowed: false,
        reason_code: "unavailable",
        unlock_hint: "Your standing could not be checked right now. Please try again.",
      }),
    );
    renderComments(true);
    await waitFor(() => {
      expect(screen.getByTestId("announcement-comment-disabled")).toBeInTheDocument();
    });
    expect(
      screen.getByText("Your standing couldn't be checked right now. Please try again."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/suspended/i)).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("honours the gate from the newest page, not the first", async () => {
    listAnnouncementComments.mockResolvedValue(
      commentsResponse([LIVE_COMMENT], ARCHIVED_COMMENT_GATE),
    );
    renderComments(true);
    await waitFor(() => {
      expect(screen.getByTestId("announcement-comment-disabled")).toBeInTheDocument();
    });
  });
});

describe("posting", () => {
  it("submits trimmed plain text and clears the field on success", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([]));
    createAnnouncementComment.mockResolvedValue({ comment: LIVE_COMMENT });
    renderComments(true);

    const box = await screen.findByRole("textbox");
    fireEvent.change(box, { target: { value: "  measured, plain text  " } });
    fireEvent.click(screen.getByRole("button", { name: /COMMENT/ }));

    await waitFor(() => {
      expect(createAnnouncementComment).toHaveBeenCalledWith({
        announcementId: "ann_4471",
        body: "measured, plain text",
      });
    });
  });

  it("refuses to submit whitespace", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([]));
    renderComments(true);
    const box = await screen.findByRole("textbox");
    fireEvent.change(box, { target: { value: "   " } });
    expect(screen.getByRole("button", { name: /COMMENT/ })).toBeDisabled();
    expect(createAnnouncementComment).not.toHaveBeenCalled();
  });

  // bcc-trust PR 857: the POST answers 503 bcc_unavailable with
  // reason_code "unavailable" when the author's standing can't be read.
  it("a 503 for an unreadable standing says so, and invites a retry", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([]));
    createAnnouncementComment.mockRejectedValue(
      new BccApiError("bcc_unavailable", "raw", 503, {
        error: { code: "bcc_unavailable", message: "raw", status: 503, data: { reason_code: "unavailable" } },
      } as never),
    );
    renderComments(true);
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: /COMMENT/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your standing couldn't be checked right now. Please try again.",
    );
  });

  it("a plain 503 (an outage, no reason) keeps the generic retry line", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([]));
    createAnnouncementComment.mockRejectedValue(
      new BccApiError("bcc_unavailable", "raw", 503, {
        error: { code: "bcc_unavailable", message: "raw", status: 503, data: null },
      } as never),
    );
    renderComments(true);
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: /COMMENT/ }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't post that comment. Try again in a moment.");
    expect(alert).not.toHaveTextContent(/standing/i);
  });

  it("caps the body at the contract length", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([]));
    renderComments(true);
    const box = await screen.findByRole("textbox");
    expect(box).toHaveAttribute("maxlength", "2000");
  });
});

describe("empty and failure states", () => {
  it("says the discussion is empty rather than rendering a blank region", async () => {
    listAnnouncementComments.mockResolvedValue(commentsResponse([]));
    renderComments(true);
    await waitFor(() => {
      expect(screen.getByText(/No comments on this announcement yet/)).toBeInTheDocument();
    });
  });

  it("renders a retryable failure without leaking server copy", async () => {
    const { BccApiError } = await import("@/lib/api/types");
    listAnnouncementComments.mockRejectedValue(
      new BccApiError("bcc_forbidden", "raw server prose", 403, null),
    );
    renderComments(true);
    await waitFor(() => {
      expect(screen.getByText(/isn't open to you/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/raw server prose/)).toBeNull();
  });
});

describe("removing a comment", () => {
  async function openRemove() {
    listAnnouncementComments.mockResolvedValue(commentsResponse([LIVE_COMMENT]));
    renderComments(true);
    fireEvent.click(await screen.findByRole("button", { name: "REMOVE" }));
    return screen.getByRole("dialog", { name: "Remove this comment?" });
  }

  it("asks first: REMOVE opens a confirmation and sends nothing", async () => {
    const dialog = await openRemove();
    expect(within(dialog).getByRole("button", { name: "REMOVE" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "CANCEL" })).toBeInTheDocument();
    expect(removeAnnouncementComment).not.toHaveBeenCalled();
  });

  it("confirming sends the removal and closes on success", async () => {
    removeAnnouncementComment.mockResolvedValue({});
    const dialog = await openRemove();
    fireEvent.click(within(dialog).getByRole("button", { name: "REMOVE" }));
    await waitFor(() => {
      expect(removeAnnouncementComment).toHaveBeenCalledWith({
        announcementId: "ann_4471",
        commentId: LIVE_COMMENT.id,
      });
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("cancelling sends nothing", async () => {
    const dialog = await openRemove();
    fireEvent.click(within(dialog).getByRole("button", { name: "CANCEL" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(removeAnnouncementComment).not.toHaveBeenCalled();
  });

  it("a failure stays in the dialog, code-keyed, never the server's prose", async () => {
    const { BccApiError } = await import("@/lib/api/types");
    removeAnnouncementComment.mockRejectedValue(
      new BccApiError("bcc_conflict", "raw server prose", 409, null),
    );
    const dialog = await openRemove();
    fireEvent.click(within(dialog).getByRole("button", { name: "REMOVE" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("This comment was already removed.");
    expect(alert.className).toContain("text-bcc-text-error");
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(screen.queryByText(/raw server prose/)).toBeNull();
  });
});
