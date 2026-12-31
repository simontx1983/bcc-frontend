/**
 * The "Validator teams" menu entry: who sees it, and what it asks. The pages
 * the member runs come first; invitations are asked for only when that
 * answer is empty or failed, and both answers are kept for five minutes.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryClient } from "@/app/providers";
import { useAcceptTeamInvite, useLeaveValidatorTeam, useMyTeamInvites } from "@/hooks/useValidatorTeam";
import { useValidatorTeamsEntry } from "@/hooks/useValidatorTeamsEntry";
import { BccApiError } from "@/lib/api/types";

const teams = vi.hoisted(() => vi.fn());
const claims = vi.hoisted(() => vi.fn());
const invites = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  getMyValidatorTeams: (...a: unknown[]) => teams(...a),
  getMyTeamInvites: (...a: unknown[]) => invites(...a),
  acceptTeamInvite: () => Promise.resolve({ membership: {} }),
  leaveValidatorTeam: () => Promise.resolve({ left: true }),
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({ getMeValidatorPagesAsClient: (...a: unknown[]) => claims(...a) }));

const INVITE = { membership_id: 301, page: { page_id: 40, title: "A validator", slug: "a" }, role: "representative" };
const CLAIM = { claim_role: "operator", claim_status: "verified", page_id: 40 };
const SEAT = { claim_role: "representative", claim_status: "active", relationship: "team_member", page_id: 40 };
const invitesPage = (items: unknown[], next: string | null = null) => ({ items, pagination: { next_cursor: next, has_more: next !== null } });
const claimsPage = (items: unknown[]) => ({ items, total: items.length });
const refused = () => new BccApiError("bcc_forbidden", "private server detail", 403, null);
const failure = () => new BccApiError("bcc_unavailable", "private server detail", 503, null);

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
const ask = (enabled = true) => renderHook((on: boolean) => useValidatorTeamsEntry(on), { wrapper, initialProps: enabled });
const settle = (ms = 30) => act(() => new Promise<void>((done) => setTimeout(done, ms)));

beforeEach(() => {
  qc = new QueryClient();
  teams.mockReset();
  claims.mockReset().mockResolvedValue(claimsPage([]));
  invites.mockReset().mockResolvedValue(invitesPage([]));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("who sees the entry", () => {
  it.each([["holds a claim", CLAIM], ["has a team seat", SEAT]])("a member who %s, from one question", async (_who, row) => {
    claims.mockResolvedValue(claimsPage([row]));
    const { result } = ask();
    await waitFor(() => expect(result.current).toBe(true));
    await settle();
    expect(claims).toHaveBeenCalledTimes(1);
    expect(invites).not.toHaveBeenCalled();
  });

  it("a member whose only link is a waiting invitation", async () => {
    invites.mockResolvedValue(invitesPage([INVITE]));
    const { result } = ask();
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("a member with a waiting invitation, also when the first question fails", async () => {
    claims.mockRejectedValue(failure());
    invites.mockResolvedValue(invitesPage([INVITE]));
    const { result } = ask();
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("nobody else: two questions, then hidden", async () => {
    const { result } = ask();
    await waitFor(() => expect(invites).toHaveBeenCalledTimes(1));
    await settle();
    expect(result.current).toBe(false);
    expect(claims).toHaveBeenCalledTimes(1);
    expect(invites).toHaveBeenCalledTimes(1);
  });

  it("the teams list is never asked for", async () => {
    ask();
    await waitFor(() => expect(invites).toHaveBeenCalled());
    await settle();
    expect(teams).not.toHaveBeenCalled();
  });

  it("is never guessed: hidden while the answer is pending and when the invitations fail", async () => {
    claims.mockReturnValueOnce(new Promise(() => {}));
    expect(ask().result.current).toBe(false);
    expect(invites).not.toHaveBeenCalled();
    cleanup();

    qc = new QueryClient();
    invites.mockRejectedValue(refused());
    const { result } = ask();
    await waitFor(() => expect(invites).toHaveBeenCalled());
    await settle();
    expect(result.current).toBe(false);
  });

  it("asks nothing and shows nothing until it is enabled", async () => {
    claims.mockResolvedValue(claimsPage([CLAIM]));
    const { result } = ask(false);
    await settle();
    expect(claims).not.toHaveBeenCalled();
    expect(invites).not.toHaveBeenCalled();
    expect(result.current).toBe(false);
  });
});

describe("opening the menu again", () => {
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  /** With the app's own cache and its timers: a closed menu's answers can be dropped as well as go stale. */
  const openAgainAfter = async (ms: number) => {
    vi.useFakeTimers();
    qc = createQueryClient();
    const first = ask();
    await pass(50);
    expect(invites).toHaveBeenCalledTimes(1);
    first.unmount();
    await pass(ms);
    ask();
    await pass(50);
  };

  it("within five minutes asks nothing", async () => {
    await openAgainAfter(4 * 60_000);
    expect(claims).toHaveBeenCalledTimes(1);
    expect(invites).toHaveBeenCalledTimes(1);
  });

  it("after five minutes asks both again", async () => {
    await openAgainAfter(6 * 60_000);
    expect(claims).toHaveBeenCalledTimes(2);
    expect(invites).toHaveBeenCalledTimes(2);
  });

  it("the invites page still asks again after 15 seconds", async () => {
    await openAgainAfter(20_000);
    expect(invites).toHaveBeenCalledTimes(1);
    renderHook(() => useMyTeamInvites(), { wrapper });
    await pass(50);
    expect(invites).toHaveBeenCalledTimes(2);
  });
});

describe("after joining or leaving a team", () => {
  it("stays once the only invitation is accepted: the seat is read at once", async () => {
    invites.mockResolvedValue(invitesPage([INVITE]));
    const { result } = renderHook(() => ({ shown: useValidatorTeamsEntry(true), accept: useAcceptTeamInvite() }), { wrapper });
    await waitFor(() => expect(result.current.shown).toBe(true));
    invites.mockResolvedValue(invitesPage([]));
    claims.mockResolvedValue(claimsPage([SEAT]));
    await act(async () => { await result.current.accept.mutateAsync({ membershipId: 301, pageId: 40 }); });
    await waitFor(() => expect(claims).toHaveBeenCalledTimes(2));
    await settle();
    expect(result.current.shown).toBe(true);
  });

  it("goes once the member has left their only team", async () => {
    claims.mockResolvedValue(claimsPage([SEAT]));
    const { result } = renderHook(() => ({ shown: useValidatorTeamsEntry(true), leave: useLeaveValidatorTeam(40) }), { wrapper });
    await waitFor(() => expect(result.current.shown).toBe(true));
    claims.mockResolvedValue(claimsPage([]));
    await act(async () => { await result.current.leave.mutateAsync(); });
    await waitFor(() => expect(result.current.shown).toBe(false));
  });
});

describe("an empty invites page that has more", () => {
  it("is followed to the next page", async () => {
    invites.mockResolvedValueOnce(invitesPage([], "c2")).mockResolvedValueOnce(invitesPage([INVITE]));
    const { result } = ask();
    await waitFor(() => expect(result.current).toBe(true));
    expect(invites).toHaveBeenCalledTimes(2);
    expect(invites.mock.calls[1]?.[0]).toMatchObject({ cursor: "c2" });
  });

  it("is not asked for again and again when the next page fails", async () => {
    invites.mockResolvedValueOnce(invitesPage([], "c2")).mockImplementation(() => new Promise((_, reject) => setTimeout(() => reject(refused()), 20)));
    const { result } = ask();
    await waitFor(() => expect(invites).toHaveBeenCalledTimes(2));
    await settle(100);
    expect(invites).toHaveBeenCalledTimes(2);
    expect(result.current).toBe(false);
  });

  it("stops after ten empty pages", async () => {
    invites.mockImplementation(() => Promise.resolve(invitesPage([], "again")));
    const { result } = ask();
    await waitFor(() => expect(invites).toHaveBeenCalledTimes(10), { timeout: 3000 });
    await settle(50);
    expect(invites).toHaveBeenCalledTimes(10);
    expect(result.current).toBe(false);
  });
});
