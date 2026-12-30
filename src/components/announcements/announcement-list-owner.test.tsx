/**
 * The operator's side of the announcements list: EDIT as a link to the
 * announcement's own page, a failed pin that says so under its own row, and a
 * line after saving a draft or scheduling.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AnnouncementCapabilities } from "@/lib/api/types";

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "9001", handle: "fixture-a" } },
    status: "authenticated",
  }),
  getSession: async () => ({ user: { id: "9001", handle: "fixture-a" } }),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const listAnnouncements = vi.fn();
const listOwnerAnnouncements = vi.fn();
const setAnnouncementPin = vi.fn();
const createAnnouncement = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", () => ({
  listAnnouncements: (...a: unknown[]) => listAnnouncements(...a),
  listOwnerAnnouncements: (...a: unknown[]) => listOwnerAnnouncements(...a),
  setAnnouncementPin: (...a: unknown[]) => setAnnouncementPin(...a),
  createAnnouncement: (...a: unknown[]) => createAnnouncement(...a),
  updateAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  publishAnnouncement: vi.fn(),
  getAnnouncementAsClient: vi.fn(),
  listAnnouncementComments: vi.fn(),
  createAnnouncementComment: vi.fn(),
  removeAnnouncementComment: vi.fn(),
}));

const { AnnouncementRows, AnnouncementsPanel } = await import("@/components/announcements/AnnouncementsPanel");
const { BccApiError } = await import("@/lib/api/types");
const {
  OWNER_ANNOUNCEMENT_CAPABILITIES,
  OWNER_CAPABILITIES,
  PUBLISHED_ANNOUNCEMENT: FIRST,
  SECOND_ANNOUNCEMENT: SECOND,
  announcementListResponse,
  ownerAnnouncementListResponse,
} = await import("@/lib/announcements/fixtures");

const written = (state: string) => ({ id: 4480, state, capabilities: OWNER_CAPABILITIES });
let client: QueryClient;

function ownerSays(second: Partial<AnnouncementCapabilities> = {}) {
  listOwnerAnnouncements.mockImplementation(async ({ status }: { status: string }) =>
    ownerAnnouncementListResponse(
      status === "published"
        ? [
            { ...FIRST, capabilities: OWNER_ANNOUNCEMENT_CAPABILITIES },
            { ...SECOND, capabilities: { ...OWNER_ANNOUNCEMENT_CAPABILITIES, ...second } },
          ]
        : [],
    ),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  listAnnouncements.mockImplementation(async ({ state }: { state: string }) =>
    announcementListResponse(state === "active" ? [FIRST, SECOND] : []),
  );
  ownerSays();
});

afterEach(() => {
  cleanup();
  client.clear();
});

const wrap = (node: React.ReactNode) =>
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);

const rowOf = (title: string) => {
  const row = screen.getByText(title).closest("li");
  if (row === null) throw new Error(`no row for ${title}`);
  return within(row as HTMLElement);
};

describe.each([
  ["the two on the page", true],
  ["the open list", false],
])("EDIT in %s", (_name, brief) => {
  const rows = (canManage = true) =>
    wrap(<AnnouncementRows pageId={77} items={[FIRST, SECOND]} canManage={canManage} brief={brief} />);

  it("is a link to the own page with the box open, beside PIN; ARCHIVE isn't here", async () => {
    rows();
    const link = await screen.findByRole("link", { name: `Edit ${FIRST.title}` });
    expect(link).toHaveAttribute("href", "/v/blacksmith-node/a/4471?edit=1");
    expect(link).toHaveTextContent("EDIT");
    expect(rowOf(FIRST.title).getByTestId(`announcement-pin-${FIRST.id}`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /archive/i })).toBeNull();
  });

  it("follows the row's own permission", async () => {
    ownerSays({ can_edit: { allowed: false, unlock_hint: null, reason_code: "not_claimer" } });
    rows();
    await screen.findByRole("link", { name: `Edit ${FIRST.title}` });
    expect(screen.queryByRole("link", { name: `Edit ${SECOND.title}` })).toBeNull();
    expect(rowOf(SECOND.title).getByTestId(`announcement-pin-${SECOND.id}`)).toBeInTheDocument();
  });

  it("isn't there for a visitor, and nothing is asked", () => {
    rows(false);
    expect(screen.queryByRole("link", { name: /^Edit/ })).toBeNull();
    expect(listOwnerAnnouncements).not.toHaveBeenCalled();
  });

  it.each([
    ["the server is busy", "bcc_unavailable", 503],
    ["another pin change is running", "bcc_conflict", 409],
  ])("a failed pin says so under its own row only, and the next try clears it: %s", async (_why, code, status) => {
    setAnnouncementPin.mockRejectedValueOnce(new BccApiError(code, "RAW", status, null));
    rows();
    fireEvent.click(await screen.findByTestId(`announcement-pin-${SECOND.id}`));

    expect(await rowOf(SECOND.title).findByRole("alert")).toHaveTextContent(
      "Couldn't change the pin. Try again in a moment.",
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);

    setAnnouncementPin.mockResolvedValue(written("publish"));
    fireEvent.click(screen.getByTestId(`announcement-pin-${SECOND.id}`));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});

describe("after the writing box closes", () => {
  const panel = () =>
    wrap(
      <AnnouncementsPanel pageId={77} validatorName="Blacksmith Node" capabilities={OWNER_CAPABILITIES} latest={null} />,
    );
  const line = () => screen.getByTestId("announcement-stored");
  function write() {
    fireEvent.click(screen.getByTestId("announcement-compose"));
    fireEvent.change(screen.getByLabelText("TITLE"), { target: { value: "Maintenance" } });
    fireEvent.change(screen.getByLabelText("SUMMARY (REQUIRED)"), { target: { value: "Friday" } });
    fireEvent.change(screen.getByLabelText("BODY (MARKDOWN)"), { target: { value: "Text" } });
  }
  const closed = () => waitFor(() => expect(screen.queryByTestId("announcement-composer")).toBeNull());

  it("a draft: says it was saved, until the next one is begun", async () => {
    createAnnouncement.mockResolvedValue(written("draft"));
    panel();
    // Mounted empty, or a screen reader never reads what is put into it.
    expect(line()).toHaveAttribute("role", "status");
    expect(line()).toBeEmptyDOMElement();
    write();
    fireEvent.click(screen.getByRole("radio", { name: "Save as draft" }));
    fireEvent.click(screen.getByRole("button", { name: "SAVE DRAFT" }));
    await closed();
    expect(line()).toHaveTextContent("Saved as a draft.");

    fireEvent.click(screen.getByTestId("announcement-compose"));
    expect(line()).toBeEmptyDOMElement();
  });

  it("a scheduled one: says when, in the operator's own time", async () => {
    createAnnouncement.mockResolvedValue(written("future"));
    const year = new Date().getFullYear() + 1;
    panel();
    write();
    fireEvent.click(screen.getByRole("radio", { name: "Schedule for later" }));
    fireEvent.change(screen.getByLabelText("PUBLICATION TIME"), { target: { value: `${year}-01-04T15:00` } });
    fireEvent.click(screen.getByRole("button", { name: "SCHEDULE" }));
    await closed();
    expect(line().textContent?.replace(/\s/g, " ")).toBe("Scheduled for Jan 4, 3:00 PM.");
  });

  it("a published one is on the page itself: no line", async () => {
    createAnnouncement.mockResolvedValue(written("publish"));
    panel();
    write();
    fireEvent.click(screen.getByRole("button", { name: "PUBLISH" }));
    await closed();
    expect(line()).toBeEmptyDOMElement();
  });

  it("a refused one says so in the box, and claims nothing", async () => {
    createAnnouncement.mockRejectedValue(new BccApiError("bcc_unavailable", "RAW", 503, null));
    panel();
    write();
    fireEvent.click(screen.getByRole("radio", { name: "Save as draft" }));
    fireEvent.click(screen.getByRole("button", { name: "SAVE DRAFT" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't post this announcement.");
    expect(line()).toBeEmptyDOMElement();
  });
});
