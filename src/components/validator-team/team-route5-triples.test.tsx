import { NO_TEAM_CAPABILITIES, TEAM_PAGE, permission } from "@/components/validator-team/team-test-fixtures";
/**
 * Route 5's ACTION keys, and the permissions GET's `can.edit_permissions`,
 * sent either as today's booleans or as the canonical permission triple
 * `{allowed, unlock_hint, reason_code}`. Either backend may be live, so
 * both shapes must work. Pinned for invite_administrator,
 * invite_representative, remove.administrator, remove.representative,
 * leave, set_visibility and edit_permissions:
 *   - a triple that explicitly allows → offered;
 *   - boolean false, a refused triple with a null or blank hint, or a
 *     truthy non-triple ("true", 1, {}) → not offered, nothing explains it;
 *   - a refused triple WITH a hint → LOCKED: the hint verbatim, no action.
 *     Never silently hidden; `reason_code` is never branched on.
 * Plus: both invite roles locked under one hint is one line; different
 * hints, or a lone lock, are prefixed by role; the permissions page with
 * `can` absent, allowed, locked and refused.
 *
 * Real components, hooks and QueryClient; only the endpoint modules,
 * next/navigation and lib/env are stand-ins.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  AdminUserRef,
  CardPermissionEntry,
  ValidatorTeamCan,
  ValidatorTeamMembership,
  ValidatorTeamPermissions,
  ValidatorTeamResponse,
  ValidatorTeamRole,
} from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/me/validator-pages/40/team",
  useSearchParams: () => new URLSearchParams(),
}));

const api = vi.hoisted(() => ({
  getTeam: vi.fn(),
  getPermissions: vi.fn(),
  putPermissions: vi.fn(),
  invite: vi.fn(),
  remove: vi.fn(),
  reconfirm: vi.fn(),
  leave: vi.fn(),
  visibility: vi.fn(),
  revert: vi.fn(),
  searchMentions: vi.fn(),
}));
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  getValidatorTeam: (...a: unknown[]) => api.getTeam(...a),
  inviteValidatorTeamMember: (...a: unknown[]) => api.invite(...a),
  removeValidatorTeamMember: (...a: unknown[]) => api.remove(...a),
  reconfirmValidatorTeamMember: (...a: unknown[]) => api.reconfirm(...a),
  leaveValidatorTeam: (...a: unknown[]) => api.leave(...a),
  setValidatorTeamVisibility: (...a: unknown[]) => api.visibility(...a),
  revertValidatorTeamEvent: (...a: unknown[]) => api.revert(...a),
  getValidatorTeamPermissions: (...a: unknown[]) => api.getPermissions(...a),
  updateValidatorTeamPermissions: (...a: unknown[]) => api.putPermissions(...a),
  getMyTeamInvites: vi.fn(),
  acceptTeamInvite: vi.fn(),
  declineTeamInvite: vi.fn(),
}));
vi.mock("@/lib/api/mentions-endpoints", () => ({
  searchMentions: (...a: unknown[]) => api.searchMentions(...a),
}));

import { MEMBER_COPY } from "@/components/validator-team/TeamMembers";
import { TeamPermissions } from "@/components/validator-team/TeamPermissions";
import { SELF_COPY } from "@/components/validator-team/TeamSelfSection";
import { ROLE_LABEL } from "@/components/validator-team/team-copy";
import { ValidatorTeamScreen } from "@/components/validator-team/ValidatorTeamScreen";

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
});

afterEach(cleanup);

const PAGE_ID = 40;
const HINT = "New owners can change the team 72 hours after taking over.";
const HINT_2 = "Representatives can be invited once the page is verified.";

function triple(allowed: boolean, hint: string | null = null): CardPermissionEntry {
  // A reason_code on every refusal: the screens must never branch on it.
  return { allowed, unlock_hint: hint, reason_code: allowed ? null : "new_owner_lock" };
}

type Outcome = "offered" | "hidden" | "locked";

/** Every shape a key may arrive in, and what the screen must do with it. */
const SHAPES: ReadonlyArray<{ label: string; value: unknown; outcome: Outcome }> = [
  { label: "boolean true", value: true, outcome: "hidden" },
  { label: "boolean false", value: false, outcome: "hidden" },
  { label: "triple allowed", value: triple(true), outcome: "offered" },
  { label: "triple allowed with a stray hint", value: triple(true, HINT), outcome: "offered" },
  { label: "triple refused with a hint", value: triple(false, HINT), outcome: "locked" },
  { label: "triple refused with a null hint", value: triple(false, null), outcome: "hidden" },
  { label: "triple refused with a blank hint", value: triple(false, "   "), outcome: "hidden" },
  { label: 'the string "true"', value: "true", outcome: "hidden" },
  { label: "the number 1", value: 1, outcome: "hidden" },
  { label: "an object with no allowed", value: {}, outcome: "hidden" },
];

const OWNER: AdminUserRef = { user_id: 1, handle: "olu", display_name: "Olu Owner", avatar_url: null };
const ADA: AdminUserRef = { user_id: 9, handle: "ada", display_name: "Ada Lovelace", avatar_url: null };
const LIN: AdminUserRef = { user_id: 12, handle: "lin", display_name: "Lin Shu", avatar_url: null };
const GRACE: AdminUserRef = { user_id: 3, handle: "grace", display_name: "Grace Hopper", avatar_url: null };
const KAI: AdminUserRef = { user_id: 21, handle: "kai", display_name: "Kai Moss", avatar_url: null };

function member(id: number, user: AdminUserRef, over: Partial<ValidatorTeamMembership> = {}): ValidatorTeamMembership {
  return {
    membership_id: id,
    user,
    role: "representative",
    status: "active",
    added_by: OWNER,
    added_by_staff: false,
    invited_at: "2026-11-10T00:00:00Z",
    expires_at: null,
    accepted_at: "2026-11-11T00:00:00Z",
    show_publicly: false,
    needs_reconfirm: false,
    ...over,
  };
}

/** An active administrator awaiting re-confirmation: both of the row's buttons are in play. */
const ADA_ADMIN = member(101, ADA, { role: "administrator", needs_reconfirm: true });
const LIN_REP = member(102, LIN);
const GRACE_INVITE = member(103, GRACE, {
  role: "administrator",
  status: "pending",
  accepted_at: null,
  expires_at: "2026-12-01T00:00:00Z",
});
const KAI_INVITE = member(104, KAI, { status: "pending", accepted_at: null, expires_at: "2026-12-01T00:00:00Z" });

const NONE: ValidatorTeamCan = NO_TEAM_CAPABILITIES;

/** `NONE` with some keys set to any value at all, as a server might send them. */
const canWith = (over: Record<string, unknown>) => ({ ...NONE, ...over }) as unknown as ValidatorTeamCan;

function team(over: Partial<ValidatorTeamResponse> = {}): ValidatorTeamResponse {
  return {
    page: TEAM_PAGE,
    viewer: { role: "owner", membership_id: null, show_publicly: null },
    can: NONE,
    requires_password_to_invite: { administrator: true, representative: false },
    items: [ADA_ADMIN, LIN_REP, GRACE_INVITE],
    recovery: { status: "available", items: [] },
    ...over,
  };
}

const asAdmin = (can: ValidatorTeamCan, showPublicly: boolean | null = true) =>
  team({ viewer: { role: "administrator", membership_id: 101, show_publicly: showPublicly }, can });

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ValidatorTeamScreen pageId={PAGE_ID} revertEventId={null} />
    </QueryClientProvider>,
  );
}

const members = async () => screen.findByRole("region", { name: MEMBER_COPY.heading });
const inviteForm = () => screen.queryByRole("region", { name: "Invite someone" });
const invitesLocked = () => screen.queryByTestId("team-invite-locked");
const selfSection = () => screen.queryByRole("region", { name: SELF_COPY.heading });
/** The lines under the locked-invites heading, as rendered. */
const lockedLines = (panel: HTMLElement) =>
  Array.from(panel.querySelectorAll("p")).map((p) => p.textContent);

// ─────────────────────────────────────────────────────────────────────

describe.each(["administrator", "representative"] as const)("can.invite_%s", (role: ValidatorTeamRole) => {
  const label = ROLE_LABEL[role];

  it.each(SHAPES)("$label → $outcome", async ({ value, outcome }) => {
    // The other role is a plain false, so this key alone decides.
    api.getTeam.mockResolvedValue(team({ can: canWith({ [`invite_${role}`]: value }) }));
    renderScreen();
    await members();

    if (outcome === "offered") {
      const form = inviteForm() as HTMLElement;
      expect(form).not.toBeNull();
      expect(within(form).getByRole("option", { name: label })).toBeInTheDocument();
      expect(invitesLocked()).toBeNull();
      expect(screen.queryByText(HINT)).toBeNull();
      return;
    }

    expect(inviteForm()).toBeNull();
    expect(screen.queryByRole("option", { name: label })).toBeNull();
    if (outcome === "locked") {
      const panel = invitesLocked() as HTMLElement;
      expect(panel).not.toBeNull();
      expect(within(panel).getByRole("heading", { name: "INVITES" })).toBeInTheDocument();
      // A lone lock names its role; the hint itself is verbatim.
      expect(lockedLines(panel)).toEqual([`${label}: ${HINT}`]);
      expect(within(panel).queryAllByRole("button")).toHaveLength(0);
    } else {
      expect(invitesLocked()).toBeNull();
      expect(screen.queryByText(HINT)).toBeNull();
    }
  });
});

describe("Locked invites — one line or one per role", () => {
  it("both roles locked under the same hint: the hint once, with no role prefix", async () => {
    api.getTeam.mockResolvedValue(
      team({ can: canWith({ invite_administrator: triple(false, HINT), invite_representative: triple(false, HINT) }) }),
    );
    renderScreen();
    await members();
    expect(inviteForm()).toBeNull();
    const panel = invitesLocked() as HTMLElement;
    expect(lockedLines(panel)).toEqual([HINT]);
    expect(screen.getAllByText(HINT)).toHaveLength(1);
  });

  it("both roles locked under different hints: two lines, each prefixed by its role", async () => {
    api.getTeam.mockResolvedValue(
      team({ can: canWith({ invite_administrator: triple(false, HINT), invite_representative: triple(false, HINT_2) }) }),
    );
    renderScreen();
    await members();
    expect(inviteForm()).toBeNull();
    expect(lockedLines(invitesLocked() as HTMLElement)).toEqual([
      `${ROLE_LABEL.administrator}: ${HINT}`,
      `${ROLE_LABEL.representative}: ${HINT_2}`,
    ]);
  });

  it("one role locked beside one open: the form offers the open role, the panel names the locked one", async () => {
    api.getTeam.mockResolvedValue(
      team({ can: canWith({ invite_administrator: triple(false, HINT), invite_representative: triple(true) }) }),
    );
    renderScreen();
    await members();
    const roles = within(inviteForm() as HTMLElement).getByLabelText("ROLE");
    expect(within(roles).getAllByRole("option").map((o) => o.textContent)).toEqual([ROLE_LABEL.representative]);
    expect(lockedLines(invitesLocked() as HTMLElement)).toEqual([`${ROLE_LABEL.administrator}: ${HINT}`]);
  });
});

describe("can.remove.administrator", () => {
  it.each(SHAPES)("$label → $outcome", async ({ value, outcome }) => {
    api.getTeam.mockResolvedValue(
      team({ can: canWith({ remove: { administrator: value, representative: false } }) }),
    );
    renderScreen();
    const list = await members();
    const [ada, lin, grace] = within(list).getAllByRole("listitem") as [HTMLElement, HTMLElement, HTMLElement];

    // The representative row never takes this key.
    expect(within(lin).queryAllByRole("button")).toHaveLength(0);
    expect(within(lin).queryByTestId("member-action-locked")).toBeNull();

    if (outcome === "offered") {
      // Removal alone never offers the separate invitation/re-confirm power.
      expect(within(ada).queryByRole("button", { name: "Re-confirm Ada Lovelace" })).toBeNull();
      expect(within(ada).getByRole("button", { name: "Remove Ada Lovelace" })).toBeInTheDocument();
      expect(within(grace).getByRole("button", { name: "Cancel the invite to Grace Hopper" })).toBeInTheDocument();
      expect(within(list).queryAllByTestId("member-action-locked")).toHaveLength(0);
      expect(within(ada).getByText(MEMBER_COPY.awaitingReconfirm.toUpperCase())).toBeInTheDocument();
      return;
    }

    expect(within(list).queryAllByRole("button")).toHaveLength(0);
    // The flag still shows; only the viewer's part in it is gone.
    expect(within(ada).getByText(MEMBER_COPY.awaitingReconfirm.toUpperCase())).toBeInTheDocument();
    if (outcome === "locked") {
      expect(within(ada).getByTestId("member-action-locked").textContent).toBe(HINT);
      expect(within(grace).getByTestId("member-action-locked").textContent).toBe(HINT);
    } else {
      expect(within(list).queryAllByTestId("member-action-locked")).toHaveLength(0);
      expect(screen.queryByText(HINT)).toBeNull();
    }
  });
});

describe("can.remove.representative", () => {
  it.each(SHAPES)("$label → $outcome", async ({ value, outcome }) => {
    api.getTeam.mockResolvedValue(
      team({
        can: canWith({ remove: { administrator: false, representative: value } }),
        items: [ADA_ADMIN, LIN_REP, KAI_INVITE],
      }),
    );
    renderScreen();
    const list = await members();
    const [ada, lin, kai] = within(list).getAllByRole("listitem") as [HTMLElement, HTMLElement, HTMLElement];

    // The administrator row never takes this key.
    expect(within(ada).queryAllByRole("button")).toHaveLength(0);
    expect(within(ada).queryByTestId("member-action-locked")).toBeNull();

    if (outcome === "offered") {
      expect(within(lin).getByRole("button", { name: "Remove Lin Shu" })).toBeInTheDocument();
      expect(within(kai).getByRole("button", { name: "Cancel the invite to Kai Moss" })).toBeInTheDocument();
      expect(within(list).queryAllByTestId("member-action-locked")).toHaveLength(0);
      return;
    }

    expect(within(list).queryAllByRole("button")).toHaveLength(0);
    if (outcome === "locked") {
      expect(within(lin).getByTestId("member-action-locked").textContent).toBe(HINT);
      expect(within(kai).getByTestId("member-action-locked").textContent).toBe(HINT);
    } else {
      expect(within(list).queryAllByTestId("member-action-locked")).toHaveLength(0);
      expect(screen.queryByText(HINT)).toBeNull();
    }
  });
});

describe("can.leave", () => {
  it.each(SHAPES)("$label → $outcome", async ({ value, outcome }) => {
    api.getTeam.mockResolvedValue(asAdmin(canWith({ leave: value })));
    renderScreen();
    await members();

    if (outcome === "offered") {
      expect(screen.getByRole("button", { name: SELF_COPY.leave })).toBeInTheDocument();
      expect(screen.queryByTestId("leave-locked")).toBeNull();
      expect(screen.queryByText(HINT)).toBeNull();
      return;
    }

    expect(screen.queryByRole("button", { name: SELF_COPY.leave })).toBeNull();
    if (outcome === "locked") {
      const section = selfSection() as HTMLElement;
      expect(section).not.toBeNull();
      const locked = within(section).getByTestId("leave-locked");
      expect(within(locked).getByText(SELF_COPY.leave.toUpperCase())).toBeInTheDocument();
      expect(within(locked).getByText(HINT)).toBeInTheDocument();
      expect(within(section).queryAllByRole("button")).toHaveLength(0);
    } else {
      // Visibility is a plain false here too: no section at all.
      expect(selfSection()).toBeNull();
      expect(screen.queryByTestId("leave-locked")).toBeNull();
    }
  });
});

describe("can.set_visibility", () => {
  it.each(SHAPES)("$label → $outcome", async ({ value, outcome }) => {
    api.getTeam.mockResolvedValue(asAdmin(canWith({ set_visibility: value }), true));
    renderScreen();
    await members();

    if (outcome === "offered") {
      expect(screen.getByRole("switch", { name: SELF_COPY.visibilityLabel })).toHaveAttribute("aria-checked", "true");
      expect(screen.queryByTestId("visibility-locked")).toBeNull();
      expect(screen.queryByText(HINT)).toBeNull();
      return;
    }

    expect(screen.queryByRole("switch")).toBeNull();
    if (outcome === "locked") {
      const section = selfSection() as HTMLElement;
      const locked = within(section).getByTestId("visibility-locked");
      // The server's value, as text.
      expect(locked.textContent).toContain(`${SELF_COPY.visibilityLabel}: ${SELF_COPY.visibilityOn}`);
      expect(within(locked).getByText(HINT)).toBeInTheDocument();
      expect(within(section).queryAllByRole("button")).toHaveLength(0);
      expect(within(section).queryAllByRole("checkbox")).toHaveLength(0);
    } else {
      expect(selfSection()).toBeNull();
      expect(screen.queryByTestId("visibility-locked")).toBeNull();
    }
  });

  it("locked with show_publicly off (or null) reads OFF", async () => {
    api.getTeam.mockResolvedValue(asAdmin(canWith({ set_visibility: triple(false, HINT) }), null));
    renderScreen();
    await members();
    const locked = screen.getByTestId("visibility-locked");
    expect(locked.textContent).toContain(`${SELF_COPY.visibilityLabel}: ${SELF_COPY.visibilityOff}`);
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("visibility and leave both locked: both explained, nothing to press", async () => {
    api.getTeam.mockResolvedValue(
      asAdmin(canWith({ set_visibility: triple(false, HINT), leave: triple(false, HINT_2) }), false),
    );
    renderScreen();
    await members();
    const section = selfSection() as HTMLElement;
    expect(within(section).getByTestId("visibility-locked").textContent).toContain(HINT);
    expect(within(section).getByTestId("leave-locked").textContent).toContain(HINT_2);
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
    expect(within(section).queryAllByRole("switch")).toHaveLength(0);
  });
});

// ─────────────────────────────────────────────────────────────────────
// The permissions page: can.edit_permissions

const POWERS = [
  { key: "reply_reviews", label: "Reply to reviews", description: "Answer reviews as the validator." },
  { key: "edit_profile", label: "Edit the profile", description: "Change the page's profile." },
];

function perms(over: Partial<ValidatorTeamPermissions> = {}): ValidatorTeamPermissions {
  return {
    page: TEAM_PAGE,
    can: { edit_permissions: permission(true) },
    powers: POWERS,
    roles: {
      administrator: { reply_reviews: true, edit_profile: false },
      representative: { reply_reviews: false, edit_profile: true },
    },
    defaults: {
      administrator: { reply_reviews: true, edit_profile: true },
      representative: { reply_reviews: true, edit_profile: false },
    },
    locked: [{ key: "transfer_ownership", label: "Transfer ownership", reason: "Ownership never moves through the team." }],
    updated_at: null,
    updated_by: null,
    ...over,
  };
}

function renderPermissions() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <TeamPermissions pageId={PAGE_ID} />
    </QueryClientProvider>,
  );
}

const grid = async () => screen.findByRole("region", { name: "Team permissions" });

/** Every grid checkbox (the owner-only rows aside). */
const gridBoxes = () =>
  POWERS.flatMap((p) =>
    (["Administrator", "Representative"] as const).map((r) => screen.getByRole("checkbox", { name: `${p.label} ${r}` })),
  );

function expectEditable() {
  for (const b of gridBoxes()) expect(b).toBeEnabled();
  expect(screen.getByRole("button", { name: "Reset to defaults" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  expect(screen.queryByRole("note")).toBeNull();
}

function expectReadOnly() {
  const boxes = gridBoxes();
  for (const b of boxes) expect(b).toBeDisabled();
  // Still the server's settings.
  expect(boxes.map((b) => (b as HTMLInputElement).checked)).toEqual([true, false, false, true]);
  expect(screen.queryByRole("button", { name: "Reset to defaults" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
}

describe("can.edit_permissions", () => {
  it("absent can denies editing", async () => {
    api.getPermissions.mockResolvedValue({ ...perms(), can: undefined });
    renderPermissions();
    await grid();
    expectReadOnly();
  });

  it("absent edit_permissions denies editing", async () => {
    api.getPermissions.mockResolvedValue({ ...perms(), can: {} });
    renderPermissions();
    await grid();
    expectReadOnly();
  });

  it.each(SHAPES)("$label → $outcome", async ({ value, outcome }) => {
    api.getPermissions.mockResolvedValue({ ...perms(), can: { edit_permissions: value } });
    renderPermissions();
    await grid();

    if (outcome === "offered") {
      expectEditable();
      expect(screen.queryByText(HINT)).toBeNull();
      return;
    }

    expectReadOnly();
    if (outcome === "locked") {
      const note = screen.getByRole("note");
      expect(note.textContent).toBe(HINT);
      // At the top of the form, before the grid.
      const firstBox = gridBoxes()[0] as HTMLElement;
      expect(note.compareDocumentPosition(firstBox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(note.closest("form")).not.toBeNull();
    } else {
      expect(screen.queryByRole("note")).toBeNull();
      expect(screen.queryByText(HINT)).toBeNull();
    }
  });

  it("a locked grid can't be changed or submitted", async () => {
    api.getPermissions.mockResolvedValue(perms({ can: { edit_permissions: triple(false, HINT) } }));
    renderPermissions();
    await grid();
    const box = screen.getByRole("checkbox", { name: "Edit the profile Administrator" });
    fireEvent.click(box);
    expect(box).not.toBeChecked();
    fireEvent.submit(screen.getByRole("note").closest("form") as HTMLFormElement);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.putPermissions).not.toHaveBeenCalled();
  });
});
