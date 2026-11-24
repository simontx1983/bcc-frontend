/**
 * PR C — the held-notice email's confirm page
 * (/me/validator-pages/:pageId/announcements/:id?cancel_notice=1).
 *
 * Pinned:
 *   - opening the page sends NOTHING: the POST runs only on a click;
 *   - the click POSTs once and the page then says the notice is cancelled
 *     and the post stays;
 *   - no button unless the notice is held and `cancellable === true`;
 *   - errors are keyed on code, never the server's text;
 *   - the route: signed-out → /login with this page as the callback,
 *     malformed or unknown ids → 404, and it renders the title + state
 *     from the existing detail read.
 *
 * Real components, hooks and QueryClient; the endpoint module, the session
 * and Next's navigation are the stand-ins.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const nav = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => nav.redirect(url),
  notFound: () => nav.notFound(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

const session = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("next-auth", () => ({ getServerSession: vi.fn(async () => session.current) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));

const api = vi.hoisted(() => ({ getAnnouncement: vi.fn(), cancelAnnouncementNotice: vi.fn() }));
vi.mock("@/lib/api/announcement-endpoints", () => ({
  getAnnouncement: (...a: unknown[]) => api.getAnnouncement(...a),
  cancelAnnouncementNotice: (...a: unknown[]) => api.cancelAnnouncementNotice(...a),
}));

const { CONFIRM_PAGE_COPY, NoticeCancelConfirm } = await import(
  "@/components/announcements/NoticeCancelConfirm"
);
const { PUBLISHED_ANNOUNCEMENT_DETAIL } = await import("@/lib/announcements/fixtures");
const DelegatorNoticePage = (
  await import("@/app/(main)/(app)/me/validator-pages/[pageId]/announcements/[id]/page")
).default;

const PAGE_ID = 40;
const RAW = "raw server text that must never render";
const HELD = { status: "held", send_at: "2026-11-24T15:42:00Z", cancellable: true };

let client: QueryClient;

beforeEach(() => {
  for (const fn of [...Object.values(api), nav.redirect, nav.notFound]) fn.mockClear();
  api.getAnnouncement.mockReset();
  api.cancelAnnouncementNotice.mockReset();
  session.current = { user: { id: "9", handle: "owner" }, bccToken: "tok" };
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});

afterEach(() => {
  cleanup();
  client.clear();
});

function withClient(ui: ReactElement) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/** Let any effect-scheduled request fire before asserting none did. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

describe("NoticeCancelConfirm", () => {
  it("sends nothing on load; the click POSTs once and shows the result", async () => {
    api.cancelAnnouncementNotice.mockResolvedValue({
      delegator_notice: { status: "cancelled", send_at: HELD.send_at, cancellable: false },
    });
    withClient(<NoticeCancelConfirm pageId={PAGE_ID} announcementId="ann_4471" notice={HELD} />);
    await settle();
    expect(api.cancelAnnouncementNotice).not.toHaveBeenCalled();
    expect(screen.getByTestId("notice-cancel-state")).toHaveTextContent(/^Notifying delegators at /);

    const button = screen.getByRole("button", { name: CONFIRM_PAGE_COPY.button });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(await screen.findByTestId("notice-cancel-done")).toHaveTextContent(
      "The delegator notice is cancelled. The post stays.",
    );
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledTimes(1);
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledWith(PAGE_ID, "ann_4471");
  });

  it.each([
    ["not cancellable", { ...HELD, cancellable: false }, /^Notifying delegators at /],
    ["cancellable as a string", { ...HELD, cancellable: "true" }, /^Notifying delegators at /],
    ["already sent", { status: "sent", send_at: HELD.send_at, cancellable: false }, /already gone out/],
    ["already cancelled", { status: "cancelled", send_at: HELD.send_at, cancellable: false }, /^Delegator notice cancelled\.$/],
    ["absent", undefined, /no delegator notice to cancel/],
  ])("offers no button when the notice is %s", async (_name, notice, stateLine) => {
    withClient(<NoticeCancelConfirm pageId={PAGE_ID} announcementId="ann_4471" notice={notice} />);
    await settle();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("notice-cancel-state")).toHaveTextContent(stateLine);
    expect(api.cancelAnnouncementNotice).not.toHaveBeenCalled();
  });

  it("keys a failure on its code and lets the owner try again", async () => {
    api.cancelAnnouncementNotice.mockRejectedValueOnce(new BccApiError("bcc_unavailable", RAW, 503, null));
    withClient(<NoticeCancelConfirm pageId={PAGE_ID} announcementId="ann_4471" notice={HELD} />);
    fireEvent.click(screen.getByRole("button", { name: CONFIRM_PAGE_COPY.button }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server. Nothing changed. Try again.");
    expect(document.body.textContent).not.toContain(RAW);

    api.cancelAnnouncementNotice.mockResolvedValueOnce({ delegator_notice: null });
    fireEvent.click(await screen.findByRole("button", { name: CONFIRM_PAGE_COPY.button }));
    expect(await screen.findByTestId("notice-cancel-done")).toBeInTheDocument();
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledTimes(2);
  });
});

describe("the confirm route", () => {
  const params = (pageId = String(PAGE_ID), id = "ann_4471") => Promise.resolve({ pageId, id });
  const query = Promise.resolve({ cancel_notice: "1" });

  it("sends a signed-out visitor to login, back to this same page", async () => {
    session.current = null;
    await expect(DelegatorNoticePage({ params: params(), searchParams: query })).rejects.toThrow("NEXT_REDIRECT");
    expect(nav.redirect).toHaveBeenCalledWith(
      `/login?callbackUrl=${encodeURIComponent("/me/validator-pages/40/announcements/ann_4471?cancel_notice=1")}`,
    );
    expect(api.getAnnouncement).not.toHaveBeenCalled();
  });

  it.each([["a non-numeric page id", "abc"], ["page id zero", "0"]])("404s on %s", async (_name, pageId) => {
    await expect(DelegatorNoticePage({ params: params(pageId), searchParams: query })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(api.getAnnouncement).not.toHaveBeenCalled();
  });

  it.each([400, 403, 404])("404s when the read answers %s", async (status) => {
    api.getAnnouncement.mockRejectedValue(new BccApiError("bcc_not_found", RAW, status, null));
    await expect(DelegatorNoticePage({ params: params(), searchParams: query })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders the title and the notice state from the detail read, and POSTs only on click", async () => {
    api.getAnnouncement.mockResolvedValue({ ...PUBLISHED_ANNOUNCEMENT_DETAIL, delegator_notice: HELD });
    api.cancelAnnouncementNotice.mockResolvedValue({
      delegator_notice: { status: "cancelled", send_at: HELD.send_at, cancellable: false },
    });
    const page = await DelegatorNoticePage({ params: params(), searchParams: query });
    expect(api.getAnnouncement).toHaveBeenCalledWith(PAGE_ID, "ann_4471", "tok");

    withClient(page);
    await settle();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(PUBLISHED_ANNOUNCEMENT_DETAIL.title);
    expect(screen.getByTestId("notice-cancel-state")).toHaveTextContent(/^Notifying delegators at /);
    expect(api.cancelAnnouncementNotice).not.toHaveBeenCalled();
    expect(screen.queryByText(/delete/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: CONFIRM_PAGE_COPY.button }));
    await waitFor(() => {
      expect(screen.getByTestId("notice-cancel-done")).toBeInTheDocument();
    });
    expect(api.cancelAnnouncementNotice).toHaveBeenCalledWith(PAGE_ID, PUBLISHED_ANNOUNCEMENT_DETAIL.id);
  });

  it("says so, without the server's text, when the read fails", async () => {
    api.getAnnouncement.mockRejectedValue(new BccApiError("bcc_unavailable", RAW, 503, null));
    withClient(await DelegatorNoticePage({ params: params(), searchParams: query }));
    expect(screen.getByRole("status")).toHaveTextContent("Announcements are temporarily unavailable. Try again shortly.");
    expect(document.body.textContent).not.toContain(RAW);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
