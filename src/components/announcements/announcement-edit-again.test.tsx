/**
 * What the operator reads after a save, with the server's real answers.
 *
 * A save, a publish, an archive and a pin all answer `{ id, state,
 * capabilities }` and nothing else (AnnouncementWriteEndpoint::render), the
 * capabilities being the PAGE's. That answer was stored as if it were the
 * whole announcement, so a draft opened again right after saving it had an
 * empty text box until the next read arrived, and kept it empty after that.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "9001", handle: "fixture-a" } },
    status: "authenticated",
  }),
  getSession: async () => ({ user: { id: "9001", handle: "fixture-a" } }),
  signOut: vi.fn(async () => undefined),
}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const listOwnerAnnouncements = vi.fn();
const publishAnnouncement = vi.fn();
const updateAnnouncement = vi.fn();
const getAnnouncementAsClient = vi.fn();
vi.mock("@/lib/api/announcement-endpoints", () => ({
  listOwnerAnnouncements: (...a: unknown[]) => listOwnerAnnouncements(...a),
  publishAnnouncement: (...a: unknown[]) => publishAnnouncement(...a),
  updateAnnouncement: (...a: unknown[]) => updateAnnouncement(...a),
  getAnnouncementAsClient: (...a: unknown[]) => getAnnouncementAsClient(...a),
  listAnnouncements: vi.fn(),
  createAnnouncement: vi.fn(),
  archiveAnnouncement: vi.fn(),
  setAnnouncementPin: vi.fn(),
  listAnnouncementComments: vi.fn(),
  createAnnouncementComment: vi.fn(),
  removeAnnouncementComment: vi.fn(),
}));

const { AnnouncementManagement } = await import(
  "@/components/announcements/AnnouncementManagement"
);
const { BccApiError } = await import("@/lib/api/types");
const { OWNER_CAPABILITIES, OWNER_ANNOUNCEMENT_CAPABILITIES, PUBLISHED_ANNOUNCEMENT } =
  await import("@/lib/announcements/fixtures");

const ID = "ann_31";

/** The one draft the stand-in server holds; a save changes it. */
let stored: { title: string; summary: string; body: string };
let client: QueryClient;

const row = () => ({
  ...PUBLISHED_ANNOUNCEMENT,
  id: ID,
  title: stored.title,
  summary: stored.summary,
  published_at: null,
  is_pinned: false,
  status: "draft",
  capabilities: OWNER_ANNOUNCEMENT_CAPABILITIES,
});

beforeEach(() => {
  vi.clearAllMocks();
  stored = { title: "Maintenance", summary: "Friday at 15:00 UTC", body: "The first text." };
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  listOwnerAnnouncements.mockImplementation(async ({ status }: { status: string }) => ({
    items: status === "draft" ? [row()] : [],
    pagination: { next_cursor: null, has_more: false },
  }));
  getAnnouncementAsClient.mockImplementation(async () => ({ ...row(), body: stored.body }));
  updateAnnouncement.mockImplementation(
    async (_page: number, _id: string, change: Partial<typeof stored>) => {
      stored = { ...stored, ...change };
      return { id: 31, state: "draft", capabilities: OWNER_CAPABILITIES };
    },
  );
});

afterEach(() => {
  cleanup();
  client.clear();
});

async function openDraft() {
  const edit = await screen.findByTestId(`announcement-edit-${ID}`);
  await waitFor(() => expect(edit).toBeEnabled());
  fireEvent.click(edit);
}

function mount() {
  render(
    <QueryClientProvider client={client}>
      <AnnouncementManagement pageId={77} canManage />
    </QueryClientProvider>,
  );
}

const textBox = () => screen.findByLabelText("BODY (MARKDOWN)");

async function saveText(text: string) {
  fireEvent.change(await textBox(), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "SAVE DRAFT" }));
}

describe("a draft opened again right after saving it", () => {
  it("has the text that was just saved, not an empty box and not the old text", async () => {
    mount();
    await openDraft();
    await textBox();
    // The read after the save is slow: the operator presses EDIT first.
    const held: (() => void)[] = [];
    getAnnouncementAsClient.mockImplementation(
      () =>
        new Promise((resolve) => {
          held.push(() => resolve({ ...row(), body: stored.body }));
        }),
    );
    await saveText("The second text.");
    await waitFor(() => expect(screen.queryByLabelText("BODY (MARKDOWN)")).toBeNull());

    await openDraft();
    await screen.findByText("Opening…");
    expect(screen.queryByLabelText("BODY (MARKDOWN)")).toBeNull();
    held.forEach((answer) => answer());
    expect(await textBox()).toHaveValue("The second text.");
  });

  it("waits for the read instead of opening with what an earlier read left behind", async () => {
    mount();
    await openDraft();
    await textBox();
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));

    // Changed somewhere else meanwhile (another tab, another device).
    stored = { title: "Maintenance moved", summary: "Saturday", body: "The other tab's text." };
    await openDraft();
    expect(screen.queryByLabelText("BODY (MARKDOWN)")).toBeNull();
    expect(await textBox()).toHaveValue("The other tab's text.");
    expect(screen.getByLabelText("TITLE")).toHaveValue("Maintenance moved");
    expect(screen.getByLabelText("SUMMARY (REQUIRED)")).toHaveValue("Saturday");
  });

  it("does not open with old text when that read fails", async () => {
    mount();
    await openDraft();
    await textBox();
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));

    getAnnouncementAsClient.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "RAW", 503, null));
    await openDraft();
    expect(await screen.findByTestId(`announcement-open-error-${ID}`)).toBeInTheDocument();
    expect(screen.queryByLabelText("BODY (MARKDOWN)")).toBeNull();
  });

  it("keeps what is being typed when a later refresh of the draft fails", async () => {
    mount();
    await openDraft();
    fireEvent.change(await textBox(), { target: { value: "Half a sentence" } });

    getAnnouncementAsClient.mockRejectedValueOnce(new BccApiError("bcc_unavailable", "RAW", 503, null));
    await client.refetchQueries({ queryKey: ["announcement", ID] });
    expect(await textBox()).toHaveValue("Half a sentence");
  });
});

describe("each failure says what failed, where it happened", () => {
  it("a failed save speaks in the box, once, and keeps the text", async () => {
    updateAnnouncement.mockRejectedValue(new BccApiError("bcc_unavailable", "RAW", 503, null));
    mount();
    await openDraft();
    await saveText("Not to be lost.");

    expect(await screen.findByText("Couldn't save your changes. Try again in a moment.")).toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(await textBox()).toHaveValue("Not to be lost.");
    expect(screen.queryByText(/load your drafts|temporarily unavailable|post this/i)).toBeNull();
  });

  it("the next opening isn't greeted by the last refusal", async () => {
    updateAnnouncement.mockRejectedValue(new BccApiError("bcc_unavailable", "RAW", 503, null));
    mount();
    await openDraft();
    await saveText("Not to be lost.");
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));

    await openDraft();
    await textBox();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a failed publish says that publishing failed", async () => {
    publishAnnouncement.mockRejectedValue(new BccApiError("bcc_unavailable", "RAW", 503, null));
    mount();
    fireEvent.click(await screen.findByTestId(`announcement-publish-${ID}`));

    expect(await screen.findByTestId(`announcement-action-error-${ID}`)).toHaveTextContent(
      "Couldn't publish this announcement. Try again in a moment.",
    );
  });
});
