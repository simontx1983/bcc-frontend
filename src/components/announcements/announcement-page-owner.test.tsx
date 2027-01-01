/**
 * EDIT and ARCHIVE on an announcement's own page, with the server's real
 * answers: a write answers `{ id, state, capabilities }`, and the page itself
 * comes again from the server through `router.refresh()`.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Fragment, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AnnouncementCapabilities, AnnouncementDetail } from "@/lib/api/types";

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "9001", handle: "fixture-a" } },
    status: "authenticated",
  }),
  getSession: async () => ({ user: { id: "9001", handle: "fixture-a" } }),
  signOut: vi.fn(async () => undefined),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => <div /> }));
vi.mock("@/components/blog/markdown/BlogMarkdownRenderer", () => ({
  BlogMarkdownRenderer: ({ body }: { body: string }) => <div data-testid="markdown-body">{body}</div>,
}));

const updateAnnouncement = vi.fn();
const archiveAnnouncement = vi.fn();
const listAnnouncementComments = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", () => ({
  updateAnnouncement: (...a: unknown[]) => updateAnnouncement(...a),
  archiveAnnouncement: (...a: unknown[]) => archiveAnnouncement(...a),
  listAnnouncementComments: (...a: unknown[]) => listAnnouncementComments(...a),
  createAnnouncementComment: vi.fn(),
  removeAnnouncementComment: vi.fn(),
  listAnnouncements: vi.fn(),
  createAnnouncement: vi.fn(),
  setAnnouncementPin: vi.fn(),
  getAnnouncementAsClient: vi.fn(),
}));

const { AnnouncementDetailView } = await import("@/components/announcements/AnnouncementDetailView");
const { BccApiError } = await import("@/lib/api/types");
const {
  ARCHIVED_OWNER_CAPABILITIES,
  LIVE_COMMENT,
  OWNER_ANNOUNCEMENT_CAPABILITIES,
  OWNER_CAPABILITIES,
  PUBLISHED_ANNOUNCEMENT_DETAIL,
  VISITOR_ANNOUNCEMENT_CAPABILITIES,
  commentsResponse,
} = await import("@/lib/announcements/fixtures");

const OWN: AnnouncementDetail = {
  ...PUBLISHED_ANNOUNCEMENT_DETAIL,
  capabilities: OWNER_ANNOUNCEMENT_CAPABILITIES,
};
const deny = (reason: string) => ({ allowed: false, unlock_hint: null, reason_code: reason });
const withCaps = (change: Partial<AnnouncementCapabilities>): AnnouncementDetail => ({
  ...OWN,
  capabilities: { ...OWNER_ANNOUNCEMENT_CAPABILITIES, ...change },
});
const written = { id: 4471, state: "publish", capabilities: OWNER_CAPABILITIES };

/** What the server would draw next; `refresh` brings it. */
let onServer: AnnouncementDetail;
let client: QueryClient;

function Page({ first, startEditing }: { first: AnnouncementDetail; startEditing: boolean }) {
  const [shown, setShown] = useState(first);
  refresh.mockImplementation(() => setShown(onServer));
  return (
    <AnnouncementDetailView
      announcement={shown}
      pageId={77}
      validatorName="Blacksmith Node"
      viewerAuthed
      startEditing={startEditing}
    />
  );
}

function mount(
  first: AnnouncementDetail = OWN,
  startEditing = false,
  Around: ComponentType<{ children: ReactNode }> = Fragment,
) {
  onServer = first;
  render(
    <QueryClientProvider client={client}>
      <Around>
        <Page first={first} startEditing={startEditing} />
      </Around>
    </QueryClientProvider>,
  );
}

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/v/blacksmith-node/a/4471");
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  listAnnouncementComments.mockResolvedValue(commentsResponse([LIVE_COMMENT]));
  updateAnnouncement.mockImplementation(async (_p: number, _id: string, change: object) => {
    onServer = { ...onServer, ...change, updated_at: "2026-09-30T11:00:00Z" };
    return written;
  });
  archiveAnnouncement.mockImplementation(async () => {
    onServer = {
      ...onServer,
      is_archived: true,
      is_pinned: false,
      archived_at: "2026-10-01T09:00:00Z",
      capabilities: ARCHIVED_OWNER_CAPABILITIES,
    };
    return written;
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

const edit = () => screen.queryByRole("button", { name: "EDIT" });
const archive = () => screen.queryByRole("button", { name: "ARCHIVE" });
const box = () => screen.queryByTestId("announcement-composer");

describe("each button follows its own permission", () => {
  it("the author and operator of today has both", () => {
    mount();
    expect(edit()).toBeInTheDocument();
    expect(archive()).toBeInTheDocument();
  });

  it("a reader has neither", () => {
    mount({ ...OWN, capabilities: VISITOR_ANNOUNCEMENT_CAPABILITIES });
    expect(edit()).toBeNull();
    expect(archive()).toBeNull();
    expect(screen.queryByTestId("announcement-page-actions")).toBeNull();
  });

  it("after a hand-over the new operator may archive the old one's, not edit it", () => {
    mount(withCaps({ can_edit: deny("not_claimer"), can_pin: deny("not_claimer") }));
    expect(edit()).toBeNull();
    expect(archive()).toBeInTheDocument();
  });

  it("a draft can be edited, and not archived", () => {
    mount({
      ...withCaps({ can_archive: deny("announcement_not_published") }),
      status: "draft",
      published_at: null,
    });
    expect(edit()).toBeInTheDocument();
    expect(archive()).toBeNull();
  });

  it("one that a moderator hid offers neither, although the server would archive it", () => {
    mount({
      ...withCaps({ can_edit: deny("announcement_moderation_hidden") }),
      moderation: { hidden: true, hidden_at: "2026-09-29T10:00:00Z" },
    } as AnnouncementDetail);
    expect(edit()).toBeNull();
    // The question promises "readable for everybody", which a hidden one isn't.
    expect(archive()).toBeNull();
  });
});

describe("editing", () => {
  it("opens in place of the title and text, and the discussion stays", async () => {
    mount();
    fireEvent.click(edit()!);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Edit announcement");
    expect(screen.queryByTestId("markdown-body")).toBeNull();
    expect(screen.getByLabelText("TITLE")).toHaveValue(OWN.title);
    expect(screen.getByLabelText("TITLE")).toHaveFocus();
    expect(screen.getByLabelText("SUMMARY (REQUIRED)")).toHaveValue(OWN.summary);
    expect(screen.getByLabelText("BODY (MARKDOWN)")).toHaveValue(OWN.body);
    // Published is published: no WHEN, no time.
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByLabelText("PUBLICATION TIME")).toBeNull();
    expect(await screen.findByText("Thanks for the heads up.")).toBeInTheDocument();
  });

  it("saves what the form holds, then shows the new text and says it was updated", async () => {
    mount();
    fireEvent.click(edit()!);
    fireEvent.change(screen.getByLabelText("BODY (MARKDOWN)"), { target: { value: "Moved to Saturday." } });
    fireEvent.click(screen.getByRole("button", { name: "SAVE CHANGES" }));

    await waitFor(() => expect(box()).toBeNull());
    expect(updateAnnouncement).toHaveBeenCalledTimes(1);
    expect(updateAnnouncement).toHaveBeenCalledWith(77, "ann_4471", {
      title: OWN.title,
      summary: OWN.summary,
      body: "Moved to Saturday.",
      comments_enabled: true,
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("markdown-body")).toHaveTextContent("Moved to Saturday.");
    expect(screen.getByTestId("announcement-updated-at")).toBeInTheDocument();
    // The page moves the focus in an effect, which can run after the box is gone.
    await waitFor(() => expect(edit()).toHaveFocus());
  });

  it("two presses in one moment send one save", async () => {
    mount();
    fireEvent.click(edit()!);
    const form = screen.getByTestId("announcement-composer");
    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() => expect(box()).toBeNull());
    expect(updateAnnouncement).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["bcc_unavailable", 503, "Couldn't save your changes. Try again in a moment."],
    ["bcc_announcement_moderation_hidden", 409, "A moderator hid this announcement, so it can't be edited."],
    ["bcc_forbidden", 403, "You're not the verified operator of this validator any more."],
    ["bcc_invalid_request", 400, "Check the title, summary and body."],
  ])("a refused save (%s) keeps the box and the text", async (code, status, sentence) => {
    updateAnnouncement.mockRejectedValue(new BccApiError(code, "RAW", status, null));
    mount();
    fireEvent.click(edit()!);
    fireEvent.change(screen.getByLabelText("BODY (MARKDOWN)"), { target: { value: "Not to be lost." } });
    fireEvent.click(screen.getByRole("button", { name: "SAVE CHANGES" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(sentence);
    expect(screen.getByLabelText("BODY (MARKDOWN)")).toHaveValue("Not to be lost.");
    expect(refresh).not.toHaveBeenCalled();
    // And a second press goes out again.
    fireEvent.click(screen.getByRole("button", { name: "SAVE CHANGES" }));
    await waitFor(() => expect(updateAnnouncement).toHaveBeenCalledTimes(2));
  });

  it("CANCEL brings the announcement back, unchanged, and the focus to EDIT", () => {
    mount();
    fireEvent.click(edit()!);
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(OWN.title);
    expect(updateAnnouncement).not.toHaveBeenCalled();
    expect(edit()).toHaveFocus();
  });
});

describe("arriving through EDIT on the validator's page", () => {
  beforeEach(() => window.history.replaceState(null, "", "/v/blacksmith-node/a/4471?edit=1#x"));

  it("opens the box, and leaves an address that doesn't open it again", async () => {
    mount(OWN, true);
    expect(box()).toBeInTheDocument();
    await waitFor(() =>
      expect(window.location.pathname + window.location.search + window.location.hash).toBe(
        "/v/blacksmith-node/a/4471#x",
      ),
    );
  });

  // Next's router keeps its own copy of the address, and learns of a change
  // only through the replaceState it puts in place in its own effect. That one
  // runs after the effects of the page inside it. Told too early, it writes
  // the old address back at the next refresh, the one after a save.
  it("tells the router too when the page was opened from scratch", async () => {
    const heard: unknown[] = [];
    const browsers = window.history.replaceState.bind(window.history);
    function Router({ children }: { children: ReactNode }) {
      useEffect(() => {
        window.history.replaceState = (data, unused, url) => {
          heard.push(url);
          browsers(data, unused, url);
        };
        return () => {
          window.history.replaceState = browsers;
        };
      }, []);
      return children;
    }
    mount(OWN, true, Router);
    await waitFor(() => expect(heard).toEqual(["/v/blacksmith-node/a/4471#x"]));
  });

  it("opens nothing for somebody who may not edit", () => {
    mount({ ...OWN, capabilities: VISITOR_ANNOUNCEMENT_CAPABILITIES }, true);
    expect(box()).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(OWN.title);
  });
});

describe("archiving", () => {
  const ask = () => fireEvent.click(archive()!);
  const inDialog = (name: string) => {
    const found = screen.getAllByRole("button", { name }).find((b) => b.closest('[role="dialog"]'));
    if (found === undefined) throw new Error(`no ${name} in the question`);
    return found;
  };

  it("asks first, in the approved words, and CANCEL sends nothing", () => {
    mount();
    ask();
    const dialog = screen.getByRole("dialog", { name: "Archive this announcement?" });
    expect(dialog).toHaveTextContent(
      "Archive this announcement?It leaves your page and the feed, and nobody can comment any more. It stays readable for everybody under Archived and at its own link. You can't undo this.",
    );
    fireEvent.click(inDialog("CANCEL"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(archiveAnnouncement).not.toHaveBeenCalled();
  });

  it("then the page says it was archived, without the buttons, and keeps the focus", async () => {
    mount();
    ask();
    fireEvent.click(inDialog("ARCHIVE"));

    expect(await screen.findByTestId("announcement-archived-notice")).toBeInTheDocument();
    expect(archiveAnnouncement).toHaveBeenCalledTimes(1);
    expect(archiveAnnouncement).toHaveBeenCalledWith(77, "ann_4471");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(edit()).toBeNull();
    expect(archive()).toBeNull();
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
  });

  it("a failure stays in the question, and the announcement stays as it was", async () => {
    archiveAnnouncement.mockRejectedValue(new BccApiError("bcc_unavailable", "RAW", 503, null));
    mount();
    ask();
    fireEvent.click(inDialog("ARCHIVE"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't archive this announcement. Try again in a moment.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();

    // Closed and asked again: a new question, without the old failure.
    fireEvent.click(inDialog("CANCEL"));
    ask();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
