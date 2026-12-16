/**
 * The validator team screen, read only (contract §4.37).
 *
 * Real components, real hook, real QueryClient; only the endpoint module,
 * next/navigation and lib/env are stand-ins. Pinned:
 *   - the page title, the viewer's role and the roster render as route 5
 *     sends them (nothing filtered, added or inferred);
 *   - no MANAGEMENT action renders from this screen, whatever `can` says
 *     (those screens are separate); the viewer's own controls are pinned
 *     in team-self-section.test.tsx;
 *   - each read failure's line, with a Retry only where one can succeed;
 *   - (security) no evidence, history or wallet data renders, and no
 *     other endpoint is called.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type { AdminUserRef, ValidatorTeamMembership, ValidatorTeamResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/me/validator-pages/40/team",
  useSearchParams: () => new URLSearchParams(),
}));

const api = vi.hoisted(() => ({ getTeam: vi.fn() }));
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  getValidatorTeam: (...a: unknown[]) => api.getTeam(...a),
  getMyValidatorTeams: vi.fn(),
  getMyTeamInvites: vi.fn(),
  acceptTeamInvite: vi.fn(),
  declineTeamInvite: vi.fn(),
  leaveValidatorTeam: vi.fn(),
  setValidatorTeamVisibility: vi.fn(),
}));

// Staff-only reads. The team screen must never reach any of them.
const staffOnly = vi.hoisted(() => ({
  pageHistory: vi.fn(),
  globalHistory: vi.fn(),
  relationships: vi.fn(),
}));
vi.mock("@/lib/api/admin-validator-endpoints", () => ({
  getAdminValidatorPageHistory: (...a: unknown[]) => staffOnly.pageHistory(...a),
  getValidatorRelationshipHistory: (...a: unknown[]) => staffOnly.globalHistory(...a),
  getAdminValidatorPageRelationships: (...a: unknown[]) => staffOnly.relationships(...a),
}));

import { MEMBER_COPY } from "@/components/validator-team/TeamMembers";
import { ValidatorTeamScreen } from "@/components/validator-team/ValidatorTeamScreen";

const fetchSpy = vi.fn();

beforeEach(() => {
  for (const fn of [...Object.values(api), ...Object.values(staffOnly), fetchSpy]) fn.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const RAW = "raw server text that must never render";
const PAGE_ID = 40;

const ADA: AdminUserRef = { user_id: 9, handle: "ada", display_name: "Ada Lovelace", avatar_url: null };
const LIN: AdminUserRef = { user_id: 12, handle: "lin", display_name: "Lin Shu", avatar_url: null };
const GRACE: AdminUserRef = { user_id: 3, handle: "grace", display_name: "Grace Hopper", avatar_url: null };
const KAI: AdminUserRef = { user_id: 21, handle: "kai", display_name: "Kai Moss", avatar_url: null };
const OWNER: AdminUserRef = { user_id: 1, handle: "olu", display_name: "Olu Owner", avatar_url: null };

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

const ADA_ADMIN = member(101, ADA, { role: "administrator" });
const LIN_REP = member(102, LIN);
const GRACE_INVITE = member(103, GRACE, {
  role: "administrator",
  status: "pending",
  accepted_at: null,
  expires_at: "2026-12-01T00:00:00Z",
});
const KAI_REP = member(104, KAI, { added_by: null, added_by_staff: true });

function team(over: Partial<ValidatorTeamResponse> = {}): ValidatorTeamResponse {
  return {
    page: { page_id: PAGE_ID, title: "Example validator", slug: "example-validator" },
    viewer: { role: "owner", membership_id: null, show_publicly: null },
    can: { leave: { allowed: false, unlock_hint: null, reason_code: null }, set_visibility: { allowed: false, unlock_hint: null, reason_code: null } },
    items: [ADA_ADMIN, LIN_REP, GRACE_INVITE, KAI_REP],
    ...over,
  };
}

function apiError(code: string, status: number) {
  return new BccApiError(code, RAW, status, { error: { code, message: RAW, status }, _meta: { version: "v1" } });
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ValidatorTeamScreen pageId={PAGE_ID} />
    </QueryClientProvider>,
  );
}

const members = async () => screen.findByRole("region", { name: MEMBER_COPY.heading });

describe("Header and role — from the server", () => {
  it("shows the page title and a link to the public page", async () => {
    api.getTeam.mockResolvedValue(team({ page: { page_id: PAGE_ID, title: "Atlas Validator", slug: "atlas" } }));
    renderScreen();
    expect(await screen.findByText("Atlas Validator")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open validator page" })).toHaveAttribute("href", "/v/atlas");
  });

  it("shows no title and no public link when the server sent an empty one", async () => {
    api.getTeam.mockResolvedValue(team({ page: { page_id: PAGE_ID, title: " ", slug: "" } }));
    renderScreen();
    await members();
    expect(screen.queryByRole("link", { name: "Open validator page" })).toBeNull();
  });

  it.each([
    ["owner", "OWNER"],
    ["administrator", "ADMINISTRATOR"],
    ["representative", "REPRESENTATIVE"],
  ] as const)("says the viewer is the %s", async (role, label) => {
    api.getTeam.mockResolvedValue(team({ viewer: { role, membership_id: role === "owner" ? null : 101, show_publicly: null } }));
    renderScreen();
    expect(await screen.findByText(`YOUR ROLE · ${label}`)).toBeInTheDocument();
  });
});

describe("Members — rendered as sent", () => {
  it("shows name, @handle, role, status with expiry, and who added them", async () => {
    api.getTeam.mockResolvedValue(team());
    renderScreen();
    const list = await members();
    expect(api.getTeam).toHaveBeenCalledWith(PAGE_ID, expect.anything());

    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(within(rows[0] as HTMLElement).getByText("Ada Lovelace")).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText("@ada")).toBeInTheDocument();
    expect(rows[0]?.textContent).toContain("ADMINISTRATOR · ACTIVE");
    expect(rows[0]?.textContent).toContain("Added by @olu");
    expect(rows[2]?.textContent).toMatch(/ADMINISTRATOR · PENDING · EXPIRES/);
    expect(within(rows[2] as HTMLElement).getByText(/2026/).closest("time")).toHaveAttribute(
      "datetime",
      "2026-12-01T00:00:00Z",
    );
    // Staff adds never name the staff member.
    expect(rows[3]?.textContent).toContain(MEMBER_COPY.addedByStaff);
  });

  it("a representative's list is exactly what the server sent (nothing filtered or added)", async () => {
    api.getTeam.mockResolvedValue(
      team({ viewer: { role: "representative", membership_id: 102, show_publicly: false }, items: [LIN_REP] }),
    );
    renderScreen();
    const list = await members();
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByText("Lin Shu")).toBeInTheDocument();
  });

  it("an empty roster says so", async () => {
    api.getTeam.mockResolvedValue(team({ items: [] }));
    renderScreen();
    expect(await screen.findByText(MEMBER_COPY.empty)).toBeInTheDocument();
  });

  it("a pending invite with no expiry says PENDING and nothing else", async () => {
    api.getTeam.mockResolvedValue(team({ items: [{ ...GRACE_INVITE, expires_at: null }] }));
    renderScreen();
    const rows = within(await members()).getAllByRole("listitem");
    expect(rows[0]?.textContent).toContain("ADMINISTRATOR · PENDING");
    expect(rows[0]?.textContent).not.toContain("EXPIRES");
  });

  it("a status this client does not know is not shown as ACTIVE", async () => {
    api.getTeam.mockResolvedValue(team({ items: [{ ...GRACE_INVITE, status: "suspended" as unknown as "active" }] }));
    renderScreen();
    const rows = within(await members()).getAllByRole("listitem");
    expect(rows[0]?.textContent).not.toContain("ACTIVE");
    expect(rows[0]?.textContent).not.toContain("PENDING");
    expect(rows[0]?.textContent).toContain("ADMINISTRATOR");
  });

  it("shows the server's needs_reconfirm flag, and only then", async () => {
    api.getTeam.mockResolvedValue(team({ items: [{ ...LIN_REP, needs_reconfirm: true }, KAI_REP] }));
    renderScreen();
    const rows = within(await members()).getAllByRole("listitem");
    expect(rows[0]?.textContent).toContain(MEMBER_COPY.awaitingReconfirm.toUpperCase());
    expect(rows[1]?.textContent).not.toContain(MEMBER_COPY.awaitingReconfirm.toUpperCase());
  });
});

describe("Roster — no management action renders, whatever the server's `can` says", () => {
  it("shows no button or action link even for an owner whose can allows every management action", async () => {
    const allowed = { allowed: true, unlock_hint: null, reason_code: null };
    const payload = {
      ...team(),
      can: {
        invite_administrator: allowed,
        invite_representative: allowed,
        remove: { administrator: allowed, representative: allowed },
        leave: { allowed: false, unlock_hint: null, reason_code: "owner_claim" },
        set_visibility: { allowed: false, unlock_hint: null, reason_code: "owner_claim" },
      },
      requires_password_to_invite: { administrator: true, representative: false },
      recovery: { status: "available", items: [] },
    } as unknown as ValidatorTeamResponse;
    api.getTeam.mockResolvedValue(payload);
    renderScreen();
    await members();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("link", { name: /permissions/i })).toBeNull();
  });
});

describe("Failed reads", () => {
  it.each([
    ["403 bcc_forbidden", apiError("bcc_forbidden", 403), "You don't have access to this team."],
    ["404 bcc_not_found", apiError("bcc_not_found", 404), "This page or team wasn't found."],
    ["404 rest_no_route", apiError("rest_no_route", 404), "This isn't available on the server yet."],
  ])("%s: its line, no Retry", async (_label, err, copy) => {
    api.getTeam.mockRejectedValue(err);
    renderScreen();
    expect(await screen.findByText(copy)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
    expect(screen.queryByText(RAW)).toBeNull();
  });

  it("a 503 offers a real Retry, never defaults or an empty roster", async () => {
    // The hook keeps one retry of its own, so the first two reads fail.
    api.getTeam
      .mockRejectedValueOnce(apiError("bcc_unavailable", 503))
      .mockRejectedValueOnce(apiError("bcc_unavailable", 503));
    api.getTeam.mockResolvedValue(team());
    renderScreen();
    const retry = await screen.findByRole("button", { name: /retry/i }, { timeout: 4000 });
    expect(screen.getByText("This team couldn't be read just now. Try again shortly.")).toBeInTheDocument();
    expect(screen.queryByText(MEMBER_COPY.empty)).toBeNull();
    fireEvent.click(retry);
    expect(await members()).toBeInTheDocument();
  });
});

describe("Security — staff-only data never reaches the team screen", () => {
  it("renders no evidence, history or wallet fields, and calls no other endpoint", async () => {
    const leaky = {
      ...team(),
      items: [
        {
          ...ADA_ADMIN,
          evidence_note: "EVIDENCE-NOTE-SENTINEL",
          evidence_ref: "https://evidence.example/EVIDENCE-REF-SENTINEL",
          history: [{ action: "HISTORY-SENTINEL" }],
          wallet_address: "cosmos1walletsentinelxyz",
        },
      ],
      evidence_note: "PAGE-EVIDENCE-SENTINEL",
      history: [{ id: 1, action: "linked", reason_label: "HISTORY-REASON-SENTINEL" }],
    } as unknown as ValidatorTeamResponse;
    api.getTeam.mockResolvedValue(leaky);
    renderScreen();
    await members();

    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/SENTINEL/);
    expect(text).not.toMatch(/cosmos1/);
    expect(screen.queryByText(/evidence/i)).toBeNull();
    expect(screen.queryByText(/history/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /copy/i })).toBeNull();

    expect(staffOnly.pageHistory).not.toHaveBeenCalled();
    expect(staffOnly.globalHistory).not.toHaveBeenCalled();
    expect(staffOnly.relationships).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    // Route 5 is the only read.
    expect(api.getTeam).toHaveBeenCalledTimes(1);
  });
});
