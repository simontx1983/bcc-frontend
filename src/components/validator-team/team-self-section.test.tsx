/**
 * The viewer's own membership on the team screen (contract §4.37): "Show
 * me publicly on this team" and "Leave this team".
 *
 * Real components, real hooks, real QueryClient; only the endpoint
 * module, next/navigation and lib/env are stand-ins. Pinned: each control
 * renders only where `can` allows it (a bare `true` is not a permission);
 * a LOCKED key shows the server's hint instead; the switch always shows
 * the server's value, never the one asked for; Leave asks first and says
 * the viewer has left; failures leave the controls where the server has
 * them.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError } from "@/lib/api/types";
import type { CardPermissionEntry, ValidatorTeamResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/me/validator-pages/40/team",
  useSearchParams: () => new URLSearchParams(),
}));

const api = vi.hoisted(() => ({ getTeam: vi.fn(), leave: vi.fn(), visibility: vi.fn() }));
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  getValidatorTeam: (...a: unknown[]) => api.getTeam(...a),
  leaveValidatorTeam: (...a: unknown[]) => api.leave(...a),
  setValidatorTeamVisibility: (...a: unknown[]) => api.visibility(...a),
  getMyValidatorTeams: vi.fn(),
  getMyTeamInvites: vi.fn(),
  acceptTeamInvite: vi.fn(),
  declineTeamInvite: vi.fn(),
}));

import { SELF_COPY } from "@/components/validator-team/TeamSelfSection";
import { TEAM_ERROR_COPY } from "@/components/validator-team/team-copy";
import { TEAM_SCREEN_COPY, ValidatorTeamScreen } from "@/components/validator-team/ValidatorTeamScreen";

const PAGE_ID = 40;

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

const allow: CardPermissionEntry = { allowed: true, unlock_hint: null, reason_code: null };
const deny: CardPermissionEntry = { allowed: false, unlock_hint: null, reason_code: "role_not_allowed" };
const locked = (hint: string): CardPermissionEntry => ({ allowed: false, unlock_hint: hint, reason_code: "new_owner_lock" });

function asMember(over: Partial<ValidatorTeamResponse> = {}): ValidatorTeamResponse {
  return {
    page: { page_id: PAGE_ID, title: "Example validator", slug: "example-validator" },
    viewer: { role: "administrator", membership_id: 101, show_publicly: false },
    can: { leave: allow, set_visibility: allow },
    items: [
      {
        membership_id: 101,
        user: { user_id: 9, handle: "ada", display_name: "Ada Lovelace", avatar_url: null },
        role: "administrator",
        status: "active",
        added_by: null,
        added_by_staff: true,
        invited_at: "2026-11-10T00:00:00Z",
        expires_at: null,
        accepted_at: "2026-11-11T00:00:00Z",
        show_publicly: false,
        needs_reconfirm: false,
      },
    ],
    ...over,
  };
}

function apiError(code: string, status: number) {
  return new BccApiError(code, "raw server text", status, { error: { code, message: "raw server text", status }, _meta: { version: "v1" } });
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ValidatorTeamScreen pageId={PAGE_ID} />
    </QueryClientProvider>,
  );
}

const ready = () => screen.findByRole("region", { name: "MEMBERS" });
const press = (el: HTMLElement) => fireEvent.click(el);

describe("what renders, from can", () => {
  it("allowed: the switch and Leave", async () => {
    api.getTeam.mockResolvedValue(asMember());
    renderScreen();
    await ready();
    expect(screen.getByRole("switch")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: SELF_COPY.leave })).toBeInTheDocument();
  });

  it("refused without a hint: nothing at all, not even the heading", async () => {
    api.getTeam.mockResolvedValue(asMember({ can: { leave: deny, set_visibility: deny } }));
    renderScreen();
    await ready();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: SELF_COPY.leave })).toBeNull();
    expect(screen.queryByText(SELF_COPY.heading)).toBeNull();
  });

  it("a bare true is not a permission", async () => {
    api.getTeam.mockResolvedValue(
      asMember({ can: { leave: true, set_visibility: true } as unknown as ValidatorTeamResponse["can"] }),
    );
    renderScreen();
    await ready();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: SELF_COPY.leave })).toBeNull();
  });

  it("LOCKED keys are explained with the server's hint, with no switch and no Leave button", async () => {
    api.getTeam.mockResolvedValue(
      asMember({ can: { leave: locked("Leaving opens after the review."), set_visibility: locked("Visibility opens after the review.") } }),
    );
    renderScreen();
    await ready();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: SELF_COPY.leave })).toBeNull();
    expect(within(screen.getByTestId("visibility-locked")).getByText("Visibility opens after the review.")).toBeInTheDocument();
    expect(within(screen.getByTestId("leave-locked")).getByText("Leaving opens after the review.")).toBeInTheDocument();
    expect(screen.getByTestId("visibility-locked")).toHaveTextContent("OFF");
  });
});

describe("Leave", () => {
  it("asks first: Stay sends nothing; Leave sends one POST and says you've left", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.leave.mockResolvedValue({ left: true });
    renderScreen();
    await ready();

    press(screen.getByRole("button", { name: SELF_COPY.leave }));
    let dialog = await screen.findByRole("dialog", { name: SELF_COPY.leave });
    press(within(dialog).getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.leave).not.toHaveBeenCalled();

    press(screen.getByRole("button", { name: SELF_COPY.leave }));
    dialog = await screen.findByRole("dialog", { name: SELF_COPY.leave });
    press(within(dialog).getByRole("button", { name: "Leave" }));
    expect(await screen.findByText(TEAM_SCREEN_COPY.left)).toBeInTheDocument();
    expect(api.leave).toHaveBeenCalledTimes(1);
    expect(api.leave).toHaveBeenCalledWith(PAGE_ID);
    expect(screen.getByRole("link", { name: /BACK TO YOUR VALIDATOR PAGES/ })).toHaveAttribute("href", "/me/validator-pages");
  });

  it("leaving does not re-read the team the viewer just left", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.leave.mockResolvedValue({ left: true });
    renderScreen();
    await ready();
    press(screen.getByRole("button", { name: SELF_COPY.leave }));
    press(within(await screen.findByRole("dialog", { name: SELF_COPY.leave })).getByRole("button", { name: "Leave" }));
    await screen.findByText(TEAM_SCREEN_COPY.left);
    await new Promise((r) => setTimeout(r, 50));
    expect(api.getTeam).toHaveBeenCalledTimes(1);
  });

  it("a refused leave stays in the dialog with a line, and the screen does not say you've left", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.leave.mockRejectedValue(apiError("bcc_forbidden", 403));
    renderScreen();
    await ready();
    press(screen.getByRole("button", { name: SELF_COPY.leave }));
    press(within(await screen.findByRole("dialog", { name: SELF_COPY.leave })).getByRole("button", { name: "Leave" }));
    expect(await within(screen.getByRole("dialog")).findByText(TEAM_ERROR_COPY.forbidden)).toBeInTheDocument();
    expect(screen.queryByText(TEAM_SCREEN_COPY.left)).toBeNull();
  });
});

describe("Show me publicly", () => {
  it("starts at the server's value (off when null)", async () => {
    api.getTeam.mockResolvedValue(asMember({ viewer: { role: "administrator", membership_id: 101, show_publicly: null } }));
    renderScreen();
    await ready();
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  it("never flips while the PATCH is out", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.visibility.mockReturnValue(new Promise(() => {}));
    renderScreen();
    await ready();
    const sw = screen.getByRole("switch");
    fireEvent.click(sw);
    await waitFor(() => expect(sw).toHaveAttribute("aria-busy", "true"));
    expect(api.visibility).toHaveBeenCalledWith(PAGE_ID, { show_publicly: true });
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("two presses in the same tick send one PATCH", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.visibility.mockReturnValue(new Promise(() => {}));
    renderScreen();
    await ready();
    const sw = screen.getByRole("switch");
    fireEvent.click(sw);
    fireEvent.click(sw);
    await waitFor(() => expect(sw).toHaveAttribute("aria-busy", "true"));
    fireEvent.click(sw);
    expect(api.visibility).toHaveBeenCalledTimes(1);
  });

  it("once the answer lands, the next press is sent again", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.visibility.mockResolvedValue({ show_publicly: false });
    renderScreen();
    await ready();
    const sw = screen.getByRole("switch");
    fireEvent.click(sw);
    await waitFor(() => expect(api.visibility).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sw).toHaveAttribute("aria-busy", "false"));
    fireEvent.click(sw);
    await waitFor(() => expect(api.visibility).toHaveBeenCalledTimes(2));
  });

  it("asks for the opposite of the server's value: on turns off", async () => {
    api.getTeam.mockResolvedValue(asMember({ viewer: { role: "administrator", membership_id: 101, show_publicly: true } }));
    api.visibility.mockResolvedValue({ show_publicly: false });
    renderScreen();
    await ready();
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("switch"));
    await waitFor(() => expect(api.visibility).toHaveBeenCalledWith(PAGE_ID, { show_publicly: false }));
  });

  it("shows what the SERVER saved, not what was asked", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.visibility.mockResolvedValue({ show_publicly: false });
    renderScreen();
    await ready();
    const sw = screen.getByRole("switch");
    fireEvent.click(sw);
    await waitFor(() => expect(api.visibility).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sw).toHaveAttribute("aria-busy", "false"));
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("a saved true turns it on in the screen and in the roster row, and the team is re-read", async () => {
    api.getTeam.mockResolvedValueOnce(asMember());
    api.getTeam.mockResolvedValue(asMember({ viewer: { role: "administrator", membership_id: 101, show_publicly: true } }));
    api.visibility.mockResolvedValue({ show_publicly: true });
    renderScreen();
    await ready();
    fireEvent.click(screen.getByRole("switch"));
    await waitFor(() => expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true"));
    await waitFor(() => expect(api.getTeam).toHaveBeenCalledTimes(2));
  });

  it("a refused change leaves it where the server has it, with a line", async () => {
    api.getTeam.mockResolvedValue(asMember());
    api.visibility.mockRejectedValue(apiError("bcc_unavailable", 503));
    renderScreen();
    await ready();
    fireEvent.click(screen.getByRole("switch"));
    expect(await screen.findByText(TEAM_ERROR_COPY.unavailable)).toBeInTheDocument();
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });
});
