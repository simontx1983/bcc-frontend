/**
 * PR C — team announcements: the byline, the plain-text body and the held
 * delegator notice, on the detail page, the list row and the bar slide.
 *
 * Real components (the real markdown renderer too), real hooks and a real
 * QueryClient; only the endpoint module is a stand-in, plus the session,
 * env and the Shiki highlighter.
 *
 * Pinned:
 *   - owner detection: ONLY `posted_by` null or absent is the owner's post
 *     and takes the markdown path. `{user: null}` is a team post: byline
 *     "a team member (Representative)" and a plain-text body;
 *   - the held notice: its line, Cancel only on `cancellable === true`,
 *     the confirm → POST → refetch, the cancelled line, and errors keyed on
 *     code (never the server's text).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type { Announcement, AnnouncementDetail } from "@/lib/api/types";
import type * as AnnouncementEndpoints from "@/lib/api/announcement-endpoints";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "9001", handle: "fixture-a" } }, status: "authenticated" }),
  getSession: async () => ({ user: { id: "9001", handle: "fixture-a" } }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/shiki", () => ({
  getShiki: () => null,
  shikiReady: new Promise(() => undefined),
  highlightCode: () => null,
}));

const api = vi.hoisted(() => ({
  listAnnouncements: vi.fn(),
  listOwnerAnnouncements: vi.fn(),
  listAnnouncementComments: vi.fn(),
  getAnnouncementRotator: vi.fn(),
  cancelAnnouncementNotice: vi.fn(),
}));
vi.mock("@/lib/api/announcement-endpoints", async (orig) => ({
  ...(await orig<typeof AnnouncementEndpoints>()),
  listAnnouncements: (...a: unknown[]) => api.listAnnouncements(...a),
  listOwnerAnnouncements: (...a: unknown[]) => api.listOwnerAnnouncements(...a),
  listAnnouncementComments: (...a: unknown[]) => api.listAnnouncementComments(...a),
  getAnnouncementRotator: (...a: unknown[]) => api.getAnnouncementRotator(...a),
  cancelAnnouncementNotice: (...a: unknown[]) => api.cancelAnnouncementNotice(...a),
}));

const { AnnouncementDetailView } = await import("@/components/announcements/AnnouncementDetailView");
const { AnnouncementListItem } = await import("@/components/announcements/AnnouncementListItem");
const { AnnouncementsPanel } = await import("@/components/announcements/AnnouncementsPanel");
const { AnnouncementBar } = await import("@/components/announcements/AnnouncementBar");
const { NOTICE_COPY } = await import("@/components/announcements/DelegatorNotice");
const { formatTimeOfDay } = await import("@/lib/format");
const {
  PUBLISHED_ANNOUNCEMENT,
  PUBLISHED_ANNOUNCEMENT_DETAIL,
  VISITOR_CAPABILITIES,
  announcementListResponse,
  commentsResponse,
} = await import("@/lib/announcements/fixtures");

const PAGE_ID = 40;
const RAW = "raw server text that must never render";
const SEND_AT = "2026-11-24T15:42:00Z";
const ADA = { user_id: 9, handle: "ada", display_name: "Ada Lovelace", avatar_url: null };
const HIDDEN_REP = { user: null, role: "representative" as const, role_label: "Representative" };
const ADA_ADMIN = { user: ADA, role: "administrator" as const, role_label: "Administrator" };
const MARKDOWN_BODY = "**Upgrade** done. See https://a.example";

let client: QueryClient;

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

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.listAnnouncementComments.mockResolvedValue(commentsResponse([]));
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});

afterEach(() => {
  cleanup();
  client.clear();
});

/** `over` carries raw wire values on purpose: the readers must survive malformed ones. */
function detail(over: Record<string, unknown> = {}): AnnouncementDetail {
  return { ...PUBLISHED_ANNOUNCEMENT_DETAIL, body: MARKDOWN_BODY, ...over } as AnnouncementDetail;
}

function renderDetail(announcement: AnnouncementDetail, options: { withPageId?: boolean } = {}) {
  return render(
    <QueryClientProvider client={client}>
      <AnnouncementDetailView
        announcement={announcement}
        validatorName="Anvil"
        viewerAuthed
        pageId={options.withPageId === false ? undefined : PAGE_ID}
      />
    </QueryClientProvider>,
  );
}

/** A held notice. `"omit"` leaves the `cancellable` key out entirely. */
function held(cancellable: unknown, sendAt = SEND_AT): Record<string, unknown> {
  return cancellable === "omit"
    ? { status: "held", send_at: sendAt }
    : { status: "held", send_at: sendAt, cancellable };
}

describe("detail: owner detection and the body", () => {
  it.each([
    ["absent", {}],
    ["null", { posted_by: null }],
  ])("posted_by %s is the owner's post: markdown, no byline", (_name, over) => {
    const { container } = renderDetail(detail(over));
    expect(container.querySelector("strong")).toHaveTextContent("Upgrade");
    expect(screen.queryByTestId("team-post-body")).toBeNull();
    expect(screen.queryByTestId("posted-by")).toBeNull();
  });

  it("user null is a TEAM post: the byline shows and the body is plain text, not markdown", () => {
    const { container } = renderDetail(detail({ posted_by: HIDDEN_REP }));
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by a team member (Representative)");
    const body = screen.getByTestId("team-post-body");
    expect(body.textContent).toBe(MARKDOWN_BODY);
    expect(container.querySelector("strong")).toBeNull();
    // No `body_links`: nothing links.
    expect(within(body).queryByRole("link")).toBeNull();
    expect(within(body).queryByRole("button")).toBeNull();
  });

  it("a team post links ONLY its body_links, never the route object `links`", () => {
    const body = "Status at https://figment.io/status and the page at /v/fixture-validator.";
    renderDetail(
      detail({
        posted_by: HIDDEN_REP,
        body,
        body_links: [{ url: "https://figment.io/status", interstitial: true }],
      }),
    );
    const el = screen.getByTestId("team-post-body");
    expect(el.textContent).toBe(body);
    // The one listed URL goes through the interstitial…
    expect(within(el).getByRole("button", { name: "https://figment.io/status" })).toBeInTheDocument();
    // …and the unlisted same-site path stays text.
    expect(within(el).queryByRole("link")).toBeNull();
  });

  it("a named poster gets a linked byline and the same plain-text body", () => {
    const { container } = renderDetail(detail({ posted_by: ADA_ADMIN }));
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by @ada (Administrator)");
    expect(screen.getByRole("link", { name: "@ada" })).toHaveAttribute("href", "/u/ada");
    expect(screen.getByTestId("team-post-body").textContent).toBe(MARKDOWN_BODY);
    expect(container.querySelector("strong")).toBeNull();
  });
});

describe("detail: the held delegator notice", () => {
  it("shows the send time, and Cancel confirms, POSTs and shows the cancelled line", async () => {
    api.cancelAnnouncementNotice.mockResolvedValue({
      delegator_notice: { status: "cancelled", send_at: SEND_AT, cancellable: false },
    });
    renderDetail(detail({ posted_by: HIDDEN_REP, delegator_notice: held(true) }));

    const notice = screen.getByTestId("delegator-notice");
    expect(notice).toHaveTextContent(`Notifying delegators at ${formatTimeOfDay(SEND_AT)}`);
    fireEvent.click(within(notice).getByRole("button", { name: NOTICE_COPY.cancel }));

    const dialog = screen.getByRole("dialog", { name: NOTICE_COPY.confirmTitle });
    expect(dialog).toHaveTextContent("Stops the delegator notice. The post stays.");
    expect(api.cancelAnnouncementNotice).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: NOTICE_COPY.cancel }));

    await waitFor(() => {
      expect(screen.getByTestId("delegator-notice")).toHaveTextContent("Delegator notice cancelled.");
    });
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledTimes(1);
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledWith(PAGE_ID, "ann_4471");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: NOTICE_COPY.cancel })).toBeNull();
  });

  it("says 'soon' when there is no usable send time", () => {
    renderDetail(detail({ delegator_notice: held(true, "") }));
    expect(screen.getByTestId("delegator-notice")).toHaveTextContent("Notifying delegators soon");
  });

  it.each([
    ["false", false],
    ["the string 'true'", "true"],
    ["1", 1],
    ["missing", "omit"],
  ])("offers no Cancel when cancellable is %s", (_name, cancellable) => {
    renderDetail(detail({ delegator_notice: held(cancellable) }));
    expect(screen.getByTestId("delegator-notice")).toHaveTextContent(/^Notifying delegators at /);
    expect(screen.queryByRole("button", { name: NOTICE_COPY.cancel })).toBeNull();
  });

  it("offers no Cancel without the page id to send it to", () => {
    renderDetail(detail({ delegator_notice: held(true) }), { withPageId: false });
    expect(screen.getByTestId("delegator-notice")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: NOTICE_COPY.cancel })).toBeNull();
  });

  it("says the notice was cancelled, with no Cancel", () => {
    renderDetail(detail({ delegator_notice: { status: "cancelled", send_at: SEND_AT, cancellable: true } }));
    expect(screen.getByTestId("delegator-notice")).toHaveTextContent("Delegator notice cancelled.");
    expect(screen.queryByRole("button", { name: NOTICE_COPY.cancel })).toBeNull();
  });

  it.each([
    ["sent", { status: "sent", send_at: SEND_AT, cancellable: false }],
    ["absent", undefined],
    ["null", null],
    ["an unknown status", { status: "queued", send_at: SEND_AT, cancellable: true }],
  ])("shows nothing when the notice is %s", (_name, notice) => {
    renderDetail(detail(notice === undefined ? {} : { delegator_notice: notice }));
    expect(screen.queryByTestId("delegator-notice")).toBeNull();
    expect(screen.queryByText(/delegators/i)).toBeNull();
  });

  it("keys a failure on its code, never the server's text, and keeps the dialog open", async () => {
    api.cancelAnnouncementNotice.mockRejectedValue(new BccApiError("bcc_conflict", RAW, 409, null));
    renderDetail(detail({ delegator_notice: held(true) }));
    fireEvent.click(screen.getByRole("button", { name: NOTICE_COPY.cancel }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: NOTICE_COPY.cancel }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This notice can't be cancelled now. It may already have gone out.",
    );
    expect(document.body.textContent).not.toContain(RAW);
    expect(screen.getByTestId("delegator-notice")).toHaveTextContent(/^Notifying delegators at /);
  });
});

describe("list row and panel", () => {
  it("the row carries the byline in its meta line", () => {
    render(<AnnouncementListItem announcement={{ ...PUBLISHED_ANNOUNCEMENT, posted_by: ADA_ADMIN }} />);
    expect(screen.getByTestId("posted-by")).toHaveTextContent("Posted by @ada (Administrator)");
  });

  it("an owner row has no byline", () => {
    render(<AnnouncementListItem announcement={{ ...PUBLISHED_ANNOUNCEMENT, posted_by: null }} />);
    expect(screen.queryByTestId("posted-by")).toBeNull();
  });

  it("the panel shows the held notice on its row, and a cancel refetches the list", async () => {
    const teamRow: Announcement = {
      ...PUBLISHED_ANNOUNCEMENT,
      posted_by: HIDDEN_REP,
      delegator_notice: { status: "held", send_at: SEND_AT, cancellable: true },
    };
    api.listAnnouncements.mockImplementation((params: { state?: string }) =>
      Promise.resolve(announcementListResponse(params.state === "archived" ? [] : [teamRow])),
    );
    api.cancelAnnouncementNotice.mockResolvedValue({
      delegator_notice: { status: "cancelled", send_at: SEND_AT, cancellable: false },
    });

    render(
      <QueryClientProvider client={client}>
        <AnnouncementsPanel pageId={PAGE_ID} validatorName="Anvil" capabilities={VISITOR_CAPABILITIES} />
      </QueryClientProvider>,
    );
    const row = await screen.findByTestId("announcement-row");
    expect(within(row).getByTestId("posted-by")).toHaveTextContent("Posted by a team member (Representative)");
    expect(within(row).getByTestId("delegator-notice")).toHaveTextContent(/^Notifying delegators at /);
    const callsBefore = api.listAnnouncements.mock.calls.length;

    fireEvent.click(within(row).getByRole("button", { name: NOTICE_COPY.cancel }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: NOTICE_COPY.cancel }));

    await waitFor(() => {
      expect(within(row).getByTestId("delegator-notice")).toHaveTextContent("Delegator notice cancelled.");
    });
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledWith(PAGE_ID, "ann_4471");
    await waitFor(() => {
      expect(api.listAnnouncements.mock.calls.length).toBeGreaterThan(callsBefore);
    });
  });

  it("a row without a notice gets no notice", async () => {
    api.listAnnouncements.mockImplementation((params: { state?: string }) =>
      Promise.resolve(announcementListResponse(params.state === "archived" ? [] : [PUBLISHED_ANNOUNCEMENT])),
    );
    render(
      <QueryClientProvider client={client}>
        <AnnouncementsPanel pageId={PAGE_ID} validatorName="Anvil" capabilities={VISITOR_CAPABILITIES} />
      </QueryClientProvider>,
    );
    const row = await screen.findByTestId("announcement-row");
    expect(within(row).queryByTestId("delegator-notice")).toBeNull();
    expect(within(row).queryByTestId("posted-by")).toBeNull();
  });
});

describe("bar slide", () => {
  function renderBar() {
    return render(
      <QueryClientProvider client={client}>
        <AnnouncementBar pageId={PAGE_ID} featureEnabled />
      </QueryClientProvider>,
    );
  }

  it("carries the byline for a team post", async () => {
    api.getAnnouncementRotator.mockResolvedValue(
      announcementListResponse([{ ...PUBLISHED_ANNOUNCEMENT, posted_by: HIDDEN_REP }]),
    );
    renderBar();
    const slide = await screen.findByTestId("announcement-slide");
    expect(within(slide).getByTestId("posted-by")).toHaveTextContent("Posted by a team member (Representative)");
  });

  it("has no byline for the owner's post", async () => {
    api.getAnnouncementRotator.mockResolvedValue(announcementListResponse([PUBLISHED_ANNOUNCEMENT]));
    renderBar();
    const slide = await screen.findByTestId("announcement-slide");
    expect(within(slide).queryByTestId("posted-by")).toBeNull();
  });
});
