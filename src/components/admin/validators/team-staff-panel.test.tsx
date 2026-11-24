/**
 * The admin page view's TEAM panel (validator admin V1, PR B3): staff add
 * and remove of team members behind the PASSWORD-ONLY step-up.
 *
 * Real components, real hooks, real QueryClient; only the endpoint module,
 * next/navigation and lib/env are stand-ins. Pinned:
 *   - the list is route 2's `team` as sent, through the shared member
 *     summary; a server without the team service gets a "not available"
 *     line, never "no one is on this team";
 *   - the lock is `team_locked_for_staff` and nothing else: actions ONLY
 *     on an explicit `false` (fail closed), never read off the owner lock;
 *   - the step-up never reaches the code step, sends `role` for an add
 *     only, and the write carries `{step_up_id}` with no `code`;
 *   - removal reasons come from `team_remove_reasons`; 409 / 422 / wrong
 *     password outcomes; the password never stays in the mutation cache.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type {
  AdminUserRef,
  AdminValidatorPageOwner,
  AdminValidatorPageRelationships,
  ValidatorTeamMembership,
} from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/admin/validators/40",
  useSearchParams: () => new URLSearchParams(),
}));

const api = vi.hoisted(() => ({
  getPage: vi.fn(),
  getPageHistory: vi.fn(),
  search: vi.fn(),
  start: vi.fn(),
  resend: vi.fn(),
  add: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/lib/api/admin-validator-endpoints", () => ({
  getAdminValidatorDirectory: vi.fn(),
  getValidatorRelationshipHistory: vi.fn(),
  getValidatorRelationshipHealth: vi.fn(),
  getAdminValidatorPageRelationships: (...a: unknown[]) => api.getPage(...a),
  getAdminValidatorPageHistory: (...a: unknown[]) => api.getPageHistory(...a),
  searchAdminUsers: (...a: unknown[]) => api.search(...a),
  startValidatorStepUp: (...a: unknown[]) => api.start(...a),
  resendValidatorStepUp: (...a: unknown[]) => api.resend(...a),
  linkValidatorOwner: vi.fn(),
  revokeValidatorOwner: vi.fn(),
  cancelValidatorOwnerLink: vi.fn(),
  staffAddValidatorTeamMember: (...a: unknown[]) => api.add(...a),
  staffRemoveValidatorTeamMember: (...a: unknown[]) => api.remove(...a),
}));

import { CONFLICT_COPY, STEP_UP_COPY } from "@/components/admin/validators/StepUpDialog";
import { STAFF_TEAM_COPY } from "@/components/admin/validators/TeamStaffPanel";
import { ValidatorPageAdmin } from "@/components/admin/validators/ValidatorPageAdmin";
import { MEMBER_COPY, TEAM_CONFLICT_COPY } from "@/components/validator-team/team-copy";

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
  for (const fn of Object.values(api)) {
    fn.mockReset();
  }
  api.getPageHistory.mockResolvedValue({ items: [], pagination: { next_cursor: null, has_more: false } });
});

afterEach(cleanup);

const RAW = "raw server text that must never render";
const PAGE_ID = 40;
const PASSWORD = "correct-horse-battery";

const ADA: AdminUserRef = { user_id: 9, handle: "ada", display_name: "Ada Lovelace", avatar_url: null };
const GRACE: AdminUserRef = { user_id: 3, handle: "grace", display_name: "Grace Hopper", avatar_url: null };
const LIN: AdminUserRef = { user_id: 12, handle: "lin", display_name: "Lin Shu", avatar_url: null };
const SAM: AdminUserRef = { user_id: 21, handle: "sam", display_name: "Sam Park", avatar_url: null };

const TEAM_REASONS = [
  { key: "added_in_error", label: "Added in error" },
  { key: "member_requested", label: "Member requested" },
];

function member(
  id: number,
  user: AdminUserRef,
  over: Partial<ValidatorTeamMembership> = {},
): ValidatorTeamMembership {
  return {
    membership_id: id,
    user,
    role: "administrator",
    status: "active",
    added_by: GRACE,
    added_by_staff: false,
    invited_at: "2026-11-20T00:00:00Z",
    expires_at: null,
    accepted_at: "2026-11-21T00:00:00Z",
    show_publicly: false,
    needs_reconfirm: false,
    ...over,
  };
}

const ADA_ADMIN = member(70, ADA);
const SAM_PENDING = member(71, SAM, {
  role: "representative",
  status: "pending",
  added_by: null,
  added_by_staff: true,
  expires_at: "2026-11-27T00:00:00Z",
  accepted_at: null,
});

function staffOwner(over: Partial<AdminValidatorPageOwner> = {}): AdminValidatorPageOwner {
  return {
    link_id: 77,
    user: GRACE,
    verification: { kind: "staff", method: "staff", label: "Staff Verified", verified_at: "2026-11-01T00:00:00Z" },
    linked_by: GRACE,
    linked_at: "2026-11-01T00:00:00Z",
    evidence_type: "keybase",
    evidence_note: "Signed statement",
    evidence_ref: "https://keybase.io/grace",
    cancellable: false,
    locked_for_staff: false,
    ...over,
  };
}

function rel(over: Partial<AdminValidatorPageRelationships> = {}): AdminValidatorPageRelationships {
  return {
    page: {
      page_id: PAGE_ID,
      title: "Figment",
      slug: "figment",
      chain: { slug: "cosmoshub", name: "Cosmos Hub" },
    },
    state: "staff_verified",
    owner: staffOwner(),
    conflict_users: [],
    revoke_reasons: [{ key: "linked_in_error", label: "Linked in error" }],
    team: [ADA_ADMIN, SAM_PENDING],
    team_locked_for_staff: false,
    team_remove_reasons: TEAM_REASONS,
    ...over,
  };
}

/** The page without the given optional keys, as a server that never sent them. */
function relWithout(
  keys: ReadonlyArray<"team" | "team_locked_for_staff" | "team_remove_reasons">,
  over: Partial<AdminValidatorPageRelationships> = {},
): AdminValidatorPageRelationships {
  const page = rel(over);
  for (const key of keys) delete page[key];
  return page;
}

/** The page as a server without the team service sends it: no team keys at all. */
const relWithoutTeam = () => relWithout(["team", "team_locked_for_staff", "team_remove_reasons"]);

function apiError(code: string, status: number, data?: Record<string, unknown>) {
  return new BccApiError(code, RAW, status, {
    error: { code, message: RAW, status, ...(data !== undefined ? { data } : {}) },
    _meta: { version: "v1" },
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={qc}>
      <ValidatorPageAdmin pageId={PAGE_ID} />
    </QueryClientProvider>,
  );
  return { ...view, qc };
}

const teamSection = async () =>
  (await screen.findByRole("heading", { name: STAFF_TEAM_COPY.heading })).closest("section") as HTMLElement;

const dialog = () => screen.getByRole("dialog");

function press(button: HTMLElement) {
  button.focus();
  fireEvent.click(button);
}

const STARTED = { step_up_id: "su-1", expires_in: 600, resend_after: 0 };

/** Step 1 in password-only mode: the intro says so, and the button is "Confirm". */
async function confirmWithPassword(password = PASSWORD) {
  await screen.findByRole("heading", { name: STEP_UP_COPY.passwordHeading });
  expect(within(dialog()).getByText(STEP_UP_COPY.passwordOnlyIntro)).toBeInTheDocument();
  expect(within(dialog()).queryByText(STEP_UP_COPY.passwordIntro)).toBeNull();
  fireEvent.change(screen.getByLabelText("CURRENT PASSWORD"), { target: { value: password } });
  fireEvent.click(within(dialog()).getByRole("button", { name: "Confirm" }));
}

async function fillAddForm(section: HTMLElement, note = "  Asked on the validator's Discord  ") {
  api.search.mockResolvedValue({ items: [LIN] });
  fireEvent.change(within(section).getByLabelText("MEMBER"), { target: { value: "lin" } });
  fireEvent.click(await screen.findByRole("option", { name: /@lin/ }));
  fireEvent.change(within(section).getByLabelText("ROLE"), { target: { value: "representative" } });
  fireEvent.change(within(section).getByLabelText(/EVIDENCE NOTE/), { target: { value: note } });
}

async function openAddDialog() {
  api.getPage.mockResolvedValue(rel());
  const view = renderPage();
  const section = await teamSection();
  await fillAddForm(section);
  press(within(section).getByRole("button", { name: "Send invite" }));
  return { ...view, section };
}

/** Open Ada's (active administrator) remove form, pick a reason, and submit it. */
async function openRemoveDialog(over: Partial<AdminValidatorPageRelationships> = {}) {
  api.getPage.mockResolvedValue(rel(over));
  const view = renderPage();
  const section = await teamSection();
  press(within(section).getByRole("button", { name: "Remove Ada Lovelace" }));
  const form = within(section).getByRole("form", { name: "Remove Ada Lovelace" });
  fireEvent.change(within(form).getByLabelText("REASON"), { target: { value: "member_requested" } });
  fireEvent.change(within(form).getByLabelText(/^NOTE/), { target: { value: "  Left the company  " } });
  press(within(form).getByRole("button", { name: "Remove member" }));
  return { ...view, section };
}

const cacheHolds = (qc: QueryClient, secret: string) =>
  qc.getMutationCache().getAll().some((m) => JSON.stringify(m.state.variables ?? null).includes(secret));

// ─────────────────────────────────────────────────────────────────────

describe("Team panel — what it shows", () => {
  it("a server without the team service: says so, and offers nothing", async () => {
    api.getPage.mockResolvedValue(relWithoutTeam());
    renderPage();
    const section = await teamSection();
    expect(within(section).getByText(STAFF_TEAM_COPY.notOnServer)).toBeInTheDocument();
    expect(within(section).queryByText(STAFF_TEAM_COPY.empty)).toBeNull();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
    expect(within(section).queryByLabelText("MEMBER")).toBeNull();
  });

  it("an empty team: says no one is on it, and offers the add form", async () => {
    api.getPage.mockResolvedValue(rel({ team: [] }));
    renderPage();
    const section = await teamSection();
    expect(within(section).getByText(STAFF_TEAM_COPY.empty)).toBeInTheDocument();
    expect(within(section).getByRole("heading", { name: STAFF_TEAM_COPY.addHeading })).toBeInTheDocument();
  });

  it("lists route 2's team as sent: role, status, expiry, and 'Added by BCC staff' without a name", async () => {
    api.getPage.mockResolvedValue(rel());
    renderPage();
    const section = await teamSection();
    const rows = within(section).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain("Ada Lovelace");
    expect(rows[0]?.textContent).toContain("ADMINISTRATOR · ACTIVE");
    expect(rows[0]?.textContent).toContain("Added by @grace");
    expect(rows[1]?.textContent).toContain("Sam Park");
    expect(rows[1]?.textContent).toMatch(/REPRESENTATIVE · PENDING · EXPIRES/);
    expect(rows[1]?.textContent).toContain(MEMBER_COPY.addedByStaff);
    expect(within(rows[0] as HTMLElement).getByRole("button", { name: "Remove Ada Lovelace" })).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByRole("button", { name: "Cancel the invite to Sam Park" })).toBeInTheDocument();
  });

  it("needs_reconfirm is a read-only badge: staff get no Re-confirm action", async () => {
    api.getPage.mockResolvedValue(rel({ team: [member(70, ADA, { needs_reconfirm: true })] }));
    renderPage();
    const section = await teamSection();
    expect(within(section).getByText(MEMBER_COPY.awaitingReconfirm.toUpperCase())).toBeInTheDocument();
    expect(within(section).queryByRole("button", { name: /re-confirm/i })).toBeNull();
  });

  it.each<[string, () => AdminValidatorPageRelationships]>([
    ["true", () => rel({ team_locked_for_staff: true })],
    ["missing", () => relWithout(["team_locked_for_staff"])],
    ["not a boolean", () => rel({ team_locked_for_staff: "false" as unknown as boolean })],
    [
      "missing, with a staff owner staff may act on",
      () => relWithout(["team_locked_for_staff"], { owner: staffOwner() }),
    ],
  ])("team_locked_for_staff %s: LOCKED — members listed, no actions, no add form", async (_label, page) => {
    api.getPage.mockResolvedValue(page());
    renderPage();
    const section = await teamSection();
    expect(within(section).getByText("Ada Lovelace")).toBeInTheDocument();
    expect(within(section).getByText(STAFF_TEAM_COPY.locked)).toBeInTheDocument();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
    expect(within(section).queryByLabelText("MEMBER")).toBeNull();
  });

  it("the team lock is its own flag: a proof-locked OWNER with team_locked_for_staff false still offers team actions", async () => {
    api.getPage.mockResolvedValue(
      rel({
        state: "wallet_verified",
        owner: staffOwner({
          verification: { kind: "wallet", method: "wallet", label: "Wallet Verified", verified_at: "2026-10-01T00:00:00Z" },
          locked_for_staff: true,
        }),
        team_locked_for_staff: false,
      }),
    );
    renderPage();
    const section = await teamSection();
    expect(within(section).getByRole("button", { name: "Remove Ada Lovelace" })).toBeInTheDocument();
    expect(within(section).queryByText(STAFF_TEAM_COPY.locked)).toBeNull();
  });
});

describe("Staff add — password-only step-up", () => {
  it("sends role in the start body, never reaches a code step, and writes {step_up_id} with no code", async () => {
    const { section } = await openAddDialog();
    api.start.mockResolvedValue(STARTED);
    api.add.mockResolvedValue({ membership: member(90, LIN, { role: "representative", status: "pending" }) });
    const readsBefore = api.getPage.mock.calls.length;

    await confirmWithPassword();

    await waitFor(() => expect(api.add).toHaveBeenCalledTimes(1));
    expect(api.start).toHaveBeenCalledWith(PAGE_ID, {
      action: "add_team_member",
      target_user_id: LIN.user_id,
      current_password: PASSWORD,
      role: "representative",
    });
    expect(api.add).toHaveBeenCalledWith(PAGE_ID, {
      user_id: LIN.user_id,
      role: "representative",
      evidence_note: "Asked on the validator's Discord",
      step_up_id: "su-1",
    });
    expect(Object.keys(api.add.mock.calls[0]?.[1] as object)).not.toContain("code");
    expect(api.resend).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: STEP_UP_COPY.codeHeading })).toBeNull();

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      within(section).getByText("Invite sent to Lin Shu. They join the team once they accept it."),
    ).toBeInTheDocument();
    // The form is ready for the next one.
    expect(within(section).getByLabelText("MEMBER")).toHaveValue("");
    expect(within(section).getByLabelText("ROLE")).toHaveValue("");
    // The page re-reads, so the new pending row appears.
    await waitFor(() => expect(api.getPage.mock.calls.length).toBeGreaterThan(readsBefore));
  });

  it("the evidence note is optional: an empty one sends an empty string", async () => {
    api.getPage.mockResolvedValue(rel());
    renderPage();
    const section = await teamSection();
    await fillAddForm(section, "");
    press(within(section).getByRole("button", { name: "Send invite" }));
    api.start.mockResolvedValue(STARTED);
    api.add.mockResolvedValue({ membership: member(90, LIN) });
    await confirmWithPassword();
    await waitFor(() => expect(api.add).toHaveBeenCalledTimes(1));
    expect(api.add.mock.calls[0]?.[1]).toMatchObject({ evidence_note: "" });
  });

  it("member and role are required, checked before any step-up", async () => {
    api.getPage.mockResolvedValue(rel());
    renderPage();
    const section = await teamSection();
    press(within(section).getByRole("button", { name: "Send invite" }));
    expect(within(section).getByText(STAFF_TEAM_COPY.userRequired)).toBeInTheDocument();
    expect(within(section).getByText(STAFF_TEAM_COPY.roleRequired)).toBeInTheDocument();
    expect(within(section).getByLabelText("MEMBER")).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.start).not.toHaveBeenCalled();
  });

  it("a wrong password stays on the step, empties the field, and writes nothing", async () => {
    await openAddDialog();
    api.start.mockRejectedValueOnce(apiError("bcc_step_up_failed", 403, { reason: "password" }));
    await confirmWithPassword();
    expect(await screen.findByText(STEP_UP_COPY.wrongPassword)).toBeInTheDocument();
    expect(screen.getByLabelText("CURRENT PASSWORD")).toHaveValue("");
    expect(api.add).not.toHaveBeenCalled();
  });

  it.each<[string, string]>([
    ["already_member", TEAM_CONFLICT_COPY["already_member"] ?? ""],
    ["invite_pending", TEAM_CONFLICT_COPY["invite_pending"] ?? ""],
    ["is_owner", TEAM_CONFLICT_COPY["is_owner"] ?? ""],
    ["invite_not_possible", TEAM_CONFLICT_COPY["invite_not_possible"] ?? ""],
    ["wallet_owner_present", CONFLICT_COPY["wallet_owner_present"] ?? ""],
  ])("a 409 %s closes the dialog and says why in the team panel", async (reason, copy) => {
    const { section } = await openAddDialog();
    api.start.mockResolvedValue(STARTED);
    api.add.mockRejectedValueOnce(apiError("bcc_conflict", 409, { reason }));
    const readsBefore = api.getPage.mock.calls.length;
    await confirmWithPassword();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(section).getByRole("alert")).toHaveTextContent(copy);
    expect(screen.queryByText(RAW)).toBeNull();
    await waitFor(() => expect(api.getPage.mock.calls.length).toBeGreaterThan(readsBefore));
  });

  it("a 422 on role lands back on the ROLE field", async () => {
    const { section } = await openAddDialog();
    api.start.mockResolvedValue(STARTED);
    api.add.mockRejectedValueOnce(apiError("bcc_invalid_request", 422, { field: "role" }));
    await confirmWithPassword();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(section).getByText(STAFF_TEAM_COPY.rejected)).toBeInTheDocument();
    await waitFor(() => expect(within(section).getByLabelText("ROLE")).toHaveFocus());
  });

  it("a failed write keeps the dialog open, with the password already gone from the field and the cache", async () => {
    const { qc } = await openAddDialog();
    api.start.mockResolvedValue(STARTED);
    api.add.mockRejectedValueOnce(apiError("bcc_unavailable", 503));
    await confirmWithPassword();
    expect(await screen.findByText(STEP_UP_COPY.unavailable)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText("CURRENT PASSWORD")).toHaveValue("");
    await waitFor(() => expect(cacheHolds(qc, PASSWORD)).toBe(false));
  });

  it("after a failed start, the mutation cache holds no variables containing the password", async () => {
    const { qc } = await openAddDialog();
    api.start.mockRejectedValueOnce(apiError("bcc_unavailable", 503));
    await confirmWithPassword();
    await screen.findByText(STEP_UP_COPY.unavailable);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(cacheHolds(qc, PASSWORD)).toBe(false));
  });
});

describe("Staff remove — password-only step-up", () => {
  it("the row's toggle opens an inline form on REASON with the server's reasons; Keep returns focus", async () => {
    api.getPage.mockResolvedValue(rel());
    renderPage();
    const section = await teamSection();
    const toggle = within(section).getByRole("button", { name: "Remove Ada Lovelace" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    press(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const form = within(section).getByRole("form", { name: "Remove Ada Lovelace" });
    expect(toggle).toHaveAttribute("aria-controls", form.id);
    const select = within(form).getByLabelText("REASON");
    await waitFor(() => expect(select).toHaveFocus());
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Choose…",
      "Added in error",
      "Member requested",
    ]);

    fireEvent.click(within(form).getByRole("button", { name: "Keep" }));
    expect(within(section).queryByRole("form", { name: "Remove Ada Lovelace" })).toBeNull();
    expect(toggle).toHaveFocus();
  });

  it("removes an active member: no role in the start, {reason, note, step_up_id} with no code, focus to TEAM", async () => {
    const { section } = await openRemoveDialog();
    expect(within(dialog()).getByRole("heading", { name: STEP_UP_COPY.passwordHeading })).toBeInTheDocument();
    api.start.mockResolvedValue(STARTED);
    api.remove.mockResolvedValue({ removed: true });
    await confirmWithPassword();

    await waitFor(() => expect(api.remove).toHaveBeenCalledTimes(1));
    // A remove names no role: the server binds the member's current one.
    expect(api.start).toHaveBeenCalledWith(PAGE_ID, {
      action: "remove_team_member",
      target_user_id: ADA.user_id,
      current_password: PASSWORD,
    });
    expect(api.remove).toHaveBeenCalledWith(PAGE_ID, ADA_ADMIN.membership_id, {
      reason: "member_requested",
      note: "Left the company",
      step_up_id: "su-1",
    });
    expect(Object.keys(api.remove.mock.calls[0]?.[2] as object)).not.toContain("code");
    expect(screen.queryByRole("heading", { name: STEP_UP_COPY.codeHeading })).toBeNull();

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(section).getByText("Ada Lovelace is off the team.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: STAFF_TEAM_COPY.heading })).toHaveFocus(),
    );
  });

  it("a pending row cancels the invite, with its own words", async () => {
    api.getPage.mockResolvedValue(rel());
    renderPage();
    const section = await teamSection();
    press(within(section).getByRole("button", { name: "Cancel the invite to Sam Park" }));
    const form = within(section).getByRole("form", { name: "Cancel the invite to Sam Park" });
    expect(within(form).getByText("Cancels the invite to Sam Park.")).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText("REASON"), { target: { value: "added_in_error" } });
    press(within(form).getByRole("button", { name: "Cancel invite" }));
    expect(within(dialog()).getByText("CANCEL TEAM INVITE")).toBeInTheDocument();
    api.start.mockResolvedValue(STARTED);
    api.remove.mockResolvedValue({ removed: true });
    await confirmWithPassword();
    expect(await within(section).findByText("The invite to Sam Park is cancelled.")).toBeInTheDocument();
    expect(api.remove.mock.calls[0]?.[1]).toBe(SAM_PENDING.membership_id);
  });

  it("a reason is required before any step-up", async () => {
    api.getPage.mockResolvedValue(rel());
    renderPage();
    const section = await teamSection();
    press(within(section).getByRole("button", { name: "Remove Ada Lovelace" }));
    const form = within(section).getByRole("form", { name: "Remove Ada Lovelace" });
    press(within(form).getByRole("button", { name: "Remove member" }));
    expect(within(form).getByText(STAFF_TEAM_COPY.reasonRequired)).toBeInTheDocument();
    expect(within(form).getByLabelText("REASON")).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no team_remove_reasons from the server: says so, and the remove can't start", async () => {
    api.getPage.mockResolvedValue(relWithout(["team_remove_reasons"]));
    renderPage();
    const section = await teamSection();
    press(within(section).getByRole("button", { name: "Remove Ada Lovelace" }));
    const form = within(section).getByRole("form", { name: "Remove Ada Lovelace" });
    expect(within(form).getByText(STAFF_TEAM_COPY.noReasons)).toBeInTheDocument();
    const submit = within(form).getByRole("button", { name: "Remove member" });
    expect(submit).toHaveAttribute("aria-disabled", "true");
    press(submit);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.start).not.toHaveBeenCalled();
  });

  it("a 409 not_pending closes the dialog and the form, and says why", async () => {
    const { section } = await openRemoveDialog();
    api.start.mockResolvedValue(STARTED);
    api.remove.mockRejectedValueOnce(apiError("bcc_conflict", 409, { reason: "not_pending" }));
    await confirmWithPassword();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(section).getByRole("alert")).toHaveTextContent(TEAM_CONFLICT_COPY["not_pending"] ?? "");
    expect(within(section).queryByRole("form", { name: "Remove Ada Lovelace" })).toBeNull();
  });

  it("a mismatched step-up (the role changed after start) restarts at the password", async () => {
    await openRemoveDialog();
    api.start.mockResolvedValue(STARTED);
    api.remove.mockRejectedValueOnce(apiError("bcc_step_up_failed", 403, { reason: "mismatch" }));
    await confirmWithPassword();
    expect(await screen.findByText(STEP_UP_COPY.mismatch)).toBeInTheDocument();
    expect(screen.getByLabelText("CURRENT PASSWORD")).toHaveValue("");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
