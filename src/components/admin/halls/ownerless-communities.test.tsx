/**
 * Communities without an owner (contract §4.34.1), above the Halls list.
 *
 * Real components, real hooks, real QueryClient; only the endpoint modules
 * and lib/env are stand-ins, so these pin what is SENT as well as what
 * renders. Pinned:
 *   - rows: kind, privacy, members; a secret community is never a link;
 *   - "every community has an owner" only after a complete, good read;
 *   - the button follows `can_appoint.allowed` exactly, with the reason;
 *   - the appointment sends the member and the password once, and an
 *     unfinished one offers only its own member;
 *   - each refusal leads to the right place, and an answer that doesn't
 *     prove anything never reads as "nothing was changed";
 *   - the server's message never renders.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type {
  AdminUserRef,
  AppointCommunityOwnerResponse,
  OwnerlessCommunitiesResponse,
  OwnerlessCommunity,
} from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const api = vi.hoisted(() => ({ list: vi.fn(), appoint: vi.fn(), halls: vi.fn(), search: vi.fn() }));
vi.mock("@/lib/api/admin-halls-endpoints", () => ({
  listOwnerlessCommunities: (...a: unknown[]) => api.list(...a),
  appointCommunityOwner: (...a: unknown[]) => api.appoint(...a),
  listAdminHalls: (...a: unknown[]) => api.halls(...a),
}));
vi.mock("@/lib/api/admin-validator-endpoints", () => ({
  searchAdminUsers: (...a: unknown[]) => api.search(...a),
}));

import { OwnerlessCommunities } from "@/components/admin/halls/OwnerlessCommunities";
import { OWNER_COPY, appointFailure, appointedCopy } from "@/components/admin/halls/owner-copy";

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
  api.search.mockResolvedValue({ items: [SAM] });
});
afterEach(cleanup);

const RAW = "raw server text that must never render";
const PASSWORD = "correct horse";
const SAM: AdminUserRef = { user_id: 31, handle: "sam", display_name: "Sam Weld", avatar_url: null };
const KIM: AdminUserRef = { user_id: 32, handle: "kim", display_name: "Kim Rivet", avatar_url: null };

function community(id: number, over: Partial<OwnerlessCommunity> = {}): OwnerlessCommunity {
  return {
    id,
    slug: `night-shift-${id}`,
    name: `Night shift ${id}`,
    kind: "user",
    privacy: "closed",
    member_count: 12,
    can_appoint: { allowed: true, reason_code: null },
    unfinished_for: null,
    links: { self: `/communities/night-shift-${id}` },
    ...over,
  };
}

/** What the server sends instead of the address when it keeps it back. */
const NO_ADDRESS = { slug: null, links: { self: null } };

const page = (
  items: OwnerlessCommunity[],
  next: number | null = null,
): OwnerlessCommunitiesResponse => ({
  items,
  pagination: { has_more: next !== null, next_cursor: next },
});

function apiError(code: string, status: number, data?: Record<string, unknown>) {
  return new BccApiError(code, RAW, status, {
    error: { code, message: RAW, status, ...(data !== undefined ? { data } : {}) },
    _meta: { version: "v1" },
  });
}

const done = (over: Partial<AppointCommunityOwnerResponse> = {}): AppointCommunityOwnerResponse => ({
  group_id: 1,
  owner: SAM,
  audit_degraded: false,
  ...over,
});

function renderSection() {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <OwnerlessCommunities />
    </QueryClientProvider>,
  );
  return qc;
}

const trigger = (name: string) => screen.findByRole("button", { name: `${OWNER_COPY.appoint}: ${name}` });

async function toConfirm(name = "Night shift 1") {
  fireEvent.click(await trigger(name));
  const box = screen.getByRole("combobox");
  expect(document.activeElement).toBe(box);
  fireEvent.change(box, { target: { value: "sam" } });
  fireEvent.click(await screen.findByRole("option", { name: /Sam Weld/ }));
  // A browser's click focuses the button; fireEvent doesn't. The dialog hands
  // focus back to whatever had it.
  const next = screen.getByRole("button", { name: OWNER_COPY.continue });
  next.focus();
  fireEvent.click(next);
  return screen.getByRole("dialog", { name: OWNER_COPY.confirmTitle });
}

function confirm(dialog: HTMLElement, password = PASSWORD) {
  fireEvent.change(within(dialog).getByLabelText(OWNER_COPY.passwordLabel), {
    target: { value: password },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: OWNER_COPY.submit }));
}

describe("the list", () => {
  it("shows kind, privacy and members, and says so when every community has an owner", async () => {
    api.list.mockResolvedValueOnce(page([community(1), community(2, { kind: "hall", privacy: "open", member_count: 1 })]));
    renderSection();
    const first = await screen.findByRole("listitem", { name: "Night shift 1" });
    expect(first.textContent).toContain("MEMBER COMMUNITY");
    expect(first.textContent).toContain("CLOSED");
    expect(first.textContent).toContain("12 members");
    const second = screen.getByRole("listitem", { name: "Night shift 2" });
    expect(second.textContent).toContain("HALL");
    expect(second.textContent).toContain("1 member");
    expect(second.textContent).not.toContain("1 members");
    expect(screen.queryByText(OWNER_COPY.none)).toBeNull();

    cleanup();
    api.list.mockResolvedValueOnce(page([]));
    renderSection();
    expect(await screen.findByText(OWNER_COPY.none)).toBeTruthy();
  });

  it("does not guess a kind or a privacy that couldn't be read", async () => {
    api.list.mockResolvedValue(
      page([community(1, { ...NO_ADDRESS, kind: null, privacy: null, can_appoint: { allowed: false, reason_code: "kind_unknown" } })]),
    );
    renderSection();
    const row = await screen.findByRole("listitem", { name: "Night shift 1" });
    expect(row.textContent).toContain("COMMUNITY");
    expect(row.textContent).not.toMatch(/MEMBER COMMUNITY|OPEN|CLOSED|SECRET/);
  });

  it("an empty page with more behind it is not 'every community has an owner'", async () => {
    api.list.mockResolvedValueOnce(page([], 40)).mockResolvedValueOnce(page([community(41)]));
    renderSection();
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    expect(screen.queryByText(OWNER_COPY.none)).toBeNull();
    expect(await screen.findByRole("listitem", { name: "Night shift 41" })).toBeTruthy();
    expect(api.list.mock.calls.map((c) => c[0])).toEqual([null, 40]);
  });

  it("a next page that fails keeps the rows and offers that page again", async () => {
    api.list
      .mockResolvedValueOnce(page([community(1)], 1))
      .mockRejectedValueOnce(apiError("bcc_not_found", 404))
      .mockResolvedValueOnce(page([community(2)]));
    renderSection();
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(screen.getByRole("listitem", { name: "Night shift 1" })).toBeTruthy();
    expect(await screen.findByRole("listitem", { name: "Night shift 2" })).toBeTruthy();
    expect(api.list.mock.calls.map((c) => c[0])).toEqual([null, 1, 1]);
  });

  it("shows nothing at all on a server without the route, and for a non-administrator", async () => {
    for (const err of [apiError("rest_no_route", 404), apiError("rest_forbidden", 403)]) {
      api.list.mockRejectedValue(err);
      renderSection();
      await waitFor(() => expect(screen.queryByRole("heading")).toBeNull());
      cleanup();
    }
  });

  it("a failed read says so and never claims that none are missing an owner", async () => {
    api.list.mockRejectedValue(apiError("bcc_not_found", 404));
    renderSection();
    expect(await screen.findByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText(OWNER_COPY.none)).toBeNull();
    expect(document.body.textContent).not.toContain(RAW);
  });

  it("an empty list whose reload fails stops saying that every community has an owner", async () => {
    api.list.mockResolvedValue(page([]));
    const qc = renderSection();
    expect(await screen.findByText(OWNER_COPY.none)).toBeTruthy();
    api.list.mockRejectedValue(apiError("bcc_invalid_request", 400));
    await act(() => qc.invalidateQueries());
    expect(await screen.findByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText(OWNER_COPY.none)).toBeNull();
  });
});

describe("who can be appointed", () => {
  it("keeps the button off with its reason unless the server says exactly true", async () => {
    api.list.mockResolvedValue(
      page([
        community(1, { can_appoint: { allowed: false, reason_code: "kind_not_supported" } }),
        community(2, { can_appoint: { allowed: false, reason_code: "several_owners" } }),
        community(3, { can_appoint: { allowed: "yes" as unknown as boolean, reason_code: null } }),
      ]),
    );
    renderSection();
    for (const [name, text] of [
      ["Night shift 1", OWNER_COPY.kindNotSupported],
      ["Night shift 2", OWNER_COPY.severalOwners],
      ["Night shift 3", "This can't be decided right now."],
    ] as const) {
      const button = await trigger(name);
      expect(button.getAttribute("aria-disabled")).toBe("true");
      const reason = document.getElementById(button.getAttribute("aria-describedby") ?? "");
      expect(reason?.textContent).toContain(text);
      fireEvent.click(button);
    }
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("a secret community is named, explained and never linked", async () => {
    api.list.mockResolvedValue(page([community(1, { ...NO_ADDRESS, privacy: "secret" })]));
    renderSection();
    fireEvent.click(await trigger("Night shift 1"));
    expect(screen.getByText(OWNER_COPY.secretNote)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("any other community links to its page, and a Hall says administrators only", async () => {
    api.list.mockResolvedValue(page([community(1, { kind: "hall" })]));
    renderSection();
    fireEvent.click(await trigger("Night shift 1"));
    expect(screen.getByRole("link").getAttribute("href")).toBe("/communities/night-shift-1");
    expect(screen.getByText(OWNER_COPY.hallHint)).toBeTruthy();
    expect(screen.queryByText(OWNER_COPY.memberHint)).toBeNull();
  });

  it("an unfinished appointment offers only its own member", async () => {
    api.list.mockResolvedValue(page([community(1, { unfinished_for: KIM })]));
    api.appoint.mockResolvedValue(done({ owner: KIM }));
    renderSection();
    fireEvent.click(await trigger("Night shift 1"));
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText(OWNER_COPY.unfinished)).toBeTruthy();
    expect(screen.queryByRole("link", { name: OWNER_COPY.openCommunity })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: OWNER_COPY.continue }));
    confirm(screen.getByRole("dialog"));
    await waitFor(() => expect(api.appoint).toHaveBeenCalledTimes(1));
    expect(api.appoint.mock.calls[0]?.[1]).toEqual({ user_id: 32, current_password: PASSWORD });
  });

  it("asks for a member first, and Cancel gives focus back to the button", async () => {
    api.list.mockResolvedValue(page([community(1)]));
    renderSection();
    fireEvent.click(await trigger("Night shift 1"));
    fireEvent.click(screen.getByRole("button", { name: OWNER_COPY.continue }));
    expect(screen.getByRole("alert").textContent).toBe(OWNER_COPY.pickMember);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("button", { name: OWNER_COPY.cancel }));
    expect(document.activeElement).toBe(await trigger("Night shift 1"));
  });
});

describe("the appointment", () => {
  it("names both, sends member and password once, reports it and reloads the list", async () => {
    api.list.mockResolvedValueOnce(page([community(1)])).mockResolvedValue(page([]));
    let answer: (res: AppointCommunityOwnerResponse) => void = () => {};
    api.appoint.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const qc = renderSection();
    const dialog = await toConfirm();
    expect(dialog.textContent).toContain("Night shift 1");
    expect(dialog.textContent).toContain("Sam Weld");
    expect(dialog.textContent).toContain(OWNER_COPY.wait);
    const field = within(dialog).getByLabelText(OWNER_COPY.passwordLabel);
    expect(document.activeElement).toBe(field);

    confirm(dialog);
    fireEvent.submit(field.closest("form") as HTMLFormElement);
    await waitFor(() => expect(within(dialog).getByText(OWNER_COPY.submitting)).toBeTruthy());
    // It may already be writing: no way out while it runs.
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(within(dialog).getByRole("button", { name: OWNER_COPY.back }));
    expect(screen.getByRole("dialog")).toBeTruthy();

    await act(async () => answer(done()));
    expect(await screen.findByText(appointedCopy("Night shift 1", "Sam Weld"))).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.appoint.mock.calls).toEqual([[1, { user_id: 31, current_password: PASSWORD }]]);
    expect(await screen.findByText(OWNER_COPY.none)).toBeTruthy();
    expect(document.activeElement?.textContent).toContain("is now the owner");
    // The password doesn't outlive the dialog.
    await waitFor(() =>
      expect(JSON.stringify(qc.getMutationCache().getAll().map((m) => m.state))).not.toContain(PASSWORD),
    );
  });

  it("a Hall has no 30-day wait to announce", async () => {
    api.list.mockResolvedValue(page([community(1, { kind: "hall" })]));
    renderSection();
    expect((await toConfirm()).textContent).not.toContain(OWNER_COPY.wait);
  });

  it("stands without a readable name, and says when the audit log missed it", async () => {
    api.list.mockResolvedValue(page([community(1)]));
    api.appoint.mockResolvedValue(done({ owner: null, audit_degraded: true }));
    renderSection();
    confirm(await toConfirm());
    const line = await screen.findByText(appointedCopy("Night shift 1", null));
    expect(line.parentElement?.textContent).toContain("audit log");
  });

  it("an empty password isn't sent", async () => {
    api.list.mockResolvedValue(page([community(1)]));
    renderSection();
    const dialog = await toConfirm();
    confirm(dialog, "");
    expect(within(dialog).getByRole("alert").textContent).toBe(OWNER_COPY.passwordRequired);
    expect(api.appoint).not.toHaveBeenCalled();
  });

  // The project owner approved these words.
  it.each([
    ["password", "That password isn't right."],
    ["password_unknown", 'That password isn\'t right. If you never set one, use "Forgot password" on the sign-in page.'],
    ["password_not_set", 'Your account has no password yet. Set one in Settings, or with "Forgot password" on the sign-in page, then try again.'],
  ])("a refused password (%s) empties the field and stays; a second try goes through", async (reason, sentence) => {
    api.list.mockResolvedValue(page([community(1)]));
    api.appoint
      .mockRejectedValueOnce(apiError("bcc_step_up_failed", 403, { reason }))
      .mockResolvedValueOnce(done());
    renderSection();
    const dialog = await toConfirm();
    confirm(dialog, "nope");
    expect(await within(dialog).findByText(sentence)).toBeTruthy();
    const field = within(dialog).getByLabelText(OWNER_COPY.passwordLabel) as HTMLInputElement;
    expect(field.value).toBe("");
    expect(document.activeElement).toBe(field);
    confirm(dialog);
    expect(await screen.findByText(appointedCopy("Night shift 1", "Sam Weld"))).toBeTruthy();
  });

  it("a member the server refuses goes back to the choice, on the member", async () => {
    api.list.mockResolvedValue(page([community(1)]));
    api.appoint.mockRejectedValue(apiError("bcc_forbidden", 403, { reason: "receiver_ineligible" }));
    renderSection();
    confirm(await toConfirm());
    expect((await screen.findByRole("alert")).textContent).toBe(OWNER_COPY.ineligible);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Change member/ }));
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toContain(RAW);
  });

  it("a lost answer closes, says to look first, and reloads the list", async () => {
    api.list.mockResolvedValue(page([community(1)]));
    api.appoint.mockRejectedValue(new TypeError("Failed to fetch"));
    renderSection();
    confirm(await toConfirm());
    expect((await screen.findByRole("alert")).textContent).toContain(OWNER_COPY.unconfirmed);
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    expect(api.appoint).toHaveBeenCalledTimes(1);
  });
});

describe("appointFailure", () => {
  const cases: Array<[string, number, string | undefined, "stay" | "member" | "reload", string]> = [
    ["bcc_invalid_request", 400, "not_a_member", "member", OWNER_COPY.notMember],
    ["bcc_invalid_request", 400, "not_administrator", "member", OWNER_COPY.notAdministrator],
    ["bcc_invalid_request", 400, "invalid_value", "member", OWNER_COPY.pickMember],
    ["bcc_invalid_request", 400, "kind_not_supported", "reload", OWNER_COPY.kindNotSupported],
    ["bcc_invalid_request", 400, undefined, "stay", OWNER_COPY.rejected],
    // A confirmation refused for a reason this build doesn't know.
    ["bcc_step_up_failed", 403, "something_new", "stay", OWNER_COPY.rejected],
    ["bcc_forbidden", 403, "receiver_ineligible", "member", OWNER_COPY.ineligible],
    ["bcc_forbidden", 403, undefined, "stay", OWNER_COPY.denied],
    ["rest_forbidden", 403, undefined, "stay", OWNER_COPY.denied],
    ["rest_no_route", 404, undefined, "stay", OWNER_COPY.toolUnavailable],
    ["bcc_not_found", 404, undefined, "reload", OWNER_COPY.gone],
    ["bcc_conflict", 409, "has_owner", "reload", OWNER_COPY.hasOwner],
    ["bcc_conflict", 409, "several_owners", "reload", OWNER_COPY.severalOwners],
    ["bcc_conflict", 409, "other_member_started", "reload", OWNER_COPY.otherMember],
    ["bcc_conflict", 409, "busy", "stay", OWNER_COPY.busy],
    ["bcc_conflict", 409, "unconfirmed", "reload", OWNER_COPY.unconfirmed],
    ["bcc_conflict", 409, "something_new", "reload", OWNER_COPY.unconfirmed],
    ["bcc_rate_limited", 429, undefined, "stay", OWNER_COPY.rateLimited],
    ["bcc_unauthorized", 401, undefined, "stay", OWNER_COPY.signIn],
    ["bcc_unavailable", 503, undefined, "stay", OWNER_COPY.unavailable],
    ["bcc_unavailable", 503, "unconfirmed", "reload", OWNER_COPY.unconfirmed],
    // Not our server's words: it proves nothing about the write.
    ["bcc_invalid_response", 503, undefined, "reload", OWNER_COPY.unconfirmed],
    ["bcc_internal_error", 500, undefined, "reload", OWNER_COPY.unconfirmed],
  ];
  it.each(cases)("%s %i %s → %s", (code, status, reason, kind, message) => {
    const failure = appointFailure(apiError(code, status, reason !== undefined ? { reason } : undefined));
    expect(failure).toMatchObject({ kind, message });
  });
});
