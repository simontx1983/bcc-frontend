/**
 * "Pages you run" off: an announcement's card is in no feed. The operator
 * reads that where they write, and only when the switch was read and is off.
 * Switch on, still loading, or unreadable: today's words, no note.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" },
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "9001", handle: "forge_op" } } }),
}));

const getProfilePrefs = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/profile-prefs-endpoints", () => ({
  getProfilePrefs: () => getProfilePrefs(),
  patchProfilePrefs: vi.fn(),
}));

const listAnnouncements = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/announcement-endpoints", () => ({
  listAnnouncements: () => listAnnouncements(),
  listOwnerAnnouncements: () => listAnnouncements(),
  publishAnnouncement: vi.fn(),
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  setAnnouncementPin: vi.fn(),
  getAnnouncementAsClient: vi.fn(),
  listAnnouncementComments: vi.fn(),
  createAnnouncementComment: vi.fn(),
  removeAnnouncementComment: vi.fn(),
}));

const { AnnouncementComposer } = await import("./AnnouncementComposer");
const { AnnouncementsPanel } = await import("./AnnouncementsPanel");
const { OWNER_CAPABILITIES, VISITOR_CAPABILITIES, announcementListResponse } = await import(
  "@/lib/announcements/fixtures"
);

const NOTE =
  "“Pages you run” is off in your profile, so this shows on the page only, not in feeds or on your profile.";
const HINT_ON = "Post your first announcement — it appears here and once in the feed.";
const HINT_OFF = "Post your first announcement. It appears here.";

const off = () => getProfilePrefs.mockResolvedValue({ show_operator_on_profile: false });
const on = () => getProfilePrefs.mockResolvedValue({ show_operator_on_profile: true });
const absent = () => getProfilePrefs.mockResolvedValue({});
const unreadable = () => getProfilePrefs.mockRejectedValue(new Error("down"));
const loading = () => getProfilePrefs.mockReturnValue(new Promise(() => {}));

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  listAnnouncements.mockResolvedValue(announcementListResponse([], null));
});
afterEach(() => {
  cleanup();
  client.clear();
  getProfilePrefs.mockReset();
  listAnnouncements.mockReset();
});

const mount = (ui: ReactNode) =>
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);

/** The read has been answered (or has failed), so "no note" isn't just "not yet". */
const settled = () =>
  waitFor(() => {
    expect(getProfilePrefs).toHaveBeenCalled();
    expect(client.isFetching({ queryKey: ["bcc", "me", "profile-prefs"] })).toBe(0);
  });

function mountComposer() {
  return mount(
    <AnnouncementComposer onClose={vi.fn()} onSubmit={vi.fn()} pending={false} error={null} canReopenDrafts />,
  );
}

function mountPanel(capabilities = OWNER_CAPABILITIES) {
  return mount(
    <AnnouncementsPanel pageId={77} validatorName="Blacksmith Node" capabilities={capabilities} />,
  );
}

describe("under the box an announcement is written in", () => {
  it("says where it will show when the switch is off, with a way to the switch", async () => {
    off();
    mountComposer();
    const note = await screen.findByTestId("pages-you-run-off");
    expect(note.textContent).toBe(`${NOTE} Change it (opens in a new tab)`);

    const link = screen.getByRole("link", { name: /^Change it/ });
    expect(link).toHaveAttribute("href", "/u/forge_op/about/edit");
    // Leaving the page would lose what they typed.
    expect(link).toHaveAttribute("target", "_blank");
  });

  it.each([
    ["on", on],
    ["missing from the answer", absent],
    ["unreadable", unreadable],
  ])("says nothing when the switch is %s", async (_name, answer) => {
    answer();
    mountComposer();
    await settled();
    expect(screen.queryByTestId("pages-you-run-off")).toBeNull();
  });

  it("says nothing while the switch is loading", () => {
    loading();
    mountComposer();
    expect(screen.queryByTestId("pages-you-run-off")).toBeNull();
  });
});

describe("the operator's empty list", () => {
  it("doesn't promise the feed when the switch is off", async () => {
    off();
    mountPanel();
    expect(await screen.findByText(HINT_OFF)).toBeInTheDocument();
    expect(screen.queryByText(HINT_ON)).toBeNull();
  });

  it.each([
    ["on", on],
    ["unreadable", unreadable],
  ])("keeps today's words when the switch is %s", async (_name, answer) => {
    answer();
    mountPanel();
    expect(await screen.findByText(HINT_ON)).toBeInTheDocument();
    await settled();
    expect(screen.getByText(HINT_ON)).toBeInTheDocument();
    expect(screen.queryByText(HINT_OFF)).toBeNull();
  });

  it("doesn't read a visitor's settings", async () => {
    off();
    mountPanel(VISITOR_CAPABILITIES);
    await screen.findByText(/No announcements from Blacksmith Node yet/i);
    expect(getProfilePrefs).not.toHaveBeenCalled();
  });
});
