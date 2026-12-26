import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useLeaveValidatorTeam } from "@/hooks/useValidatorTeam";
import { useValidatorTeamsEntry } from "@/hooks/useValidatorTeamsEntry";
import { BccApiError } from "@/lib/api/types";

const teams = vi.hoisted(() => vi.fn());
const claims = vi.hoisted(() => vi.fn());
const invites = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  getMyValidatorTeams: (...a: unknown[]) => teams(...a),
  getMyTeamInvites: (...a: unknown[]) => invites(...a),
  leaveValidatorTeam: () => Promise.resolve({ left: true }),
}));
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({ getMeValidatorPagesAsClient: (...a: unknown[]) => claims(...a) }));

const TEAM = { membership_id: 7, page: { page_id: 40, title: "A validator", slug: "a" }, role: "representative" };
const INVITE = { membership_id: 301, page: { page_id: 40, title: "A validator", slug: "a" }, role: "representative" };
const CLAIM = { claim_role: "operator", claim_status: "verified", page_id: 40 };
const SEAT = { claim_role: "representative", claim_status: "active", relationship: "team_member", page_id: 40 };
const teamsPage = (items: unknown[], next: string | null = null) => ({ items, pagination: { next_cursor: next, has_more: next !== null } });
const claimsPage = (items: unknown[]) => ({ items, total: items.length });
const failure = () => new BccApiError("bcc_unavailable", "private server detail", 503, null);

function ask(enabled: boolean) {
  const qc = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return renderHook(() => useValidatorTeamsEntry(enabled), { wrapper });
}

afterEach(cleanup);

beforeEach(() => {
  teams.mockReset();
  claims.mockReset();
  invites.mockReset();
  // Every test starts with no invitation; the invite tests say otherwise.
  invites.mockResolvedValue(teamsPage([]));
});

describe("the Validator teams menu entry", () => {
  it("shows for a member who holds a claim and has no team", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([CLAIM]));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("shows for a member on an active team and holds no claim", async () => {
    teams.mockResolvedValue(teamsPage([TEAM]));
    claims.mockResolvedValue(claimsPage([]));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("goes once the member has left their only team, whose seat is a row in both lists", async () => {
    teams.mockResolvedValue(teamsPage([TEAM]));
    claims.mockResolvedValue(claimsPage([SEAT]));
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => ({ shown: useValidatorTeamsEntry(true), leave: useLeaveValidatorTeam(40) }), { wrapper });
    await waitFor(() => expect(claims).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.shown).toBe(true));
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    await act(async () => { await result.current.leave.mutateAsync(); });
    await waitFor(() => expect(result.current.shown).toBe(false));
  });

  it("stays hidden for a member with neither, once both reads have answered", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    const { result } = ask(true);
    await waitFor(() => expect(teams).toHaveBeenCalled());
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(result.current).toBe(false);
  });

  it("is never guessed: hidden while the reads are pending and when one fails and the other has nothing", async () => {
    teams.mockReturnValue(new Promise(() => {}));
    claims.mockReturnValue(new Promise(() => {}));
    expect(ask(true).result.current).toBe(false);

    teams.mockRejectedValue(failure());
    claims.mockResolvedValue(claimsPage([]));
    const { result } = ask(true);
    await waitFor(() => expect(claims).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(result.current).toBe(false);
  });

  it("one failing read does not hide an entry the other read proves", async () => {
    teams.mockRejectedValue(failure());
    claims.mockResolvedValue(claimsPage([CLAIM]));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("shows for a member whose only link is a waiting invite", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    invites.mockResolvedValue(teamsPage([INVITE]));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("a first invites page that is empty but has more is followed to the next page", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    invites.mockResolvedValueOnce(teamsPage([], "c2")).mockResolvedValueOnce(teamsPage([INVITE]));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
    expect(invites).toHaveBeenCalledTimes(2);
    expect(invites.mock.calls[1]?.[0]).toMatchObject({ cursor: "c2" });
  });

  it("a failing invites read hides nothing the other reads prove, and shows nothing by itself", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    invites.mockRejectedValue(failure());
    const { result } = ask(true);
    await waitFor(() => expect(invites).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(result.current).toBe(false);

    claims.mockResolvedValue(claimsPage([CLAIM]));
    const second = ask(true);
    await waitFor(() => expect(second.result.current).toBe(true));
  });

  it("does not keep retrying when a next invites page fails", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    invites.mockResolvedValueOnce(teamsPage([], "c2")).mockImplementation(() => new Promise((_, reject) => setTimeout(() => reject(new BccApiError("bcc_forbidden", "private server detail", 403, null)), 20)));
    const { result } = ask(true);
    await waitFor(() => expect(invites).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 100));
    expect(invites).toHaveBeenCalledTimes(2);
    expect(result.current).toBe(false);
  });

  it("stops after a bounded number of empty invites pages", async () => {
    teams.mockResolvedValue(teamsPage([]));
    claims.mockResolvedValue(claimsPage([]));
    invites.mockImplementation(() => Promise.resolve(teamsPage([], "again")));
    const { result } = ask(true);
    await waitFor(() => expect(invites).toHaveBeenCalledTimes(10), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 50));
    expect(invites).toHaveBeenCalledTimes(10);
    expect(result.current).toBe(false);
  });

  it("the two lists follow independently, each bounded", async () => {
    claims.mockResolvedValue(claimsPage([]));
    teams.mockImplementation(() => Promise.resolve(teamsPage([], "again")));
    invites.mockImplementation(() => Promise.resolve(teamsPage([], "again")));
    const { result } = ask(true);
    await waitFor(() => expect(teams).toHaveBeenCalledTimes(10), { timeout: 4000 });
    await waitFor(() => expect(invites).toHaveBeenCalledTimes(10), { timeout: 4000 });
    await new Promise((r) => setTimeout(r, 50));
    expect(teams).toHaveBeenCalledTimes(10);
    expect(invites).toHaveBeenCalledTimes(10);
    expect(result.current).toBe(false);
  });

  it("once a claim has shown the entry, empty lists are not followed further", async () => {
    // The lists answer after the claim, so the claim has already shown the entry.
    const later = (page: unknown) => () => new Promise((resolve) => setTimeout(() => resolve(page), 40));
    claims.mockResolvedValue(claimsPage([CLAIM]));
    teams.mockImplementation(later(teamsPage([], "c2")));
    invites.mockImplementation(later(teamsPage([], "c2")));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
    await new Promise((r) => setTimeout(r, 150));
    expect(teams).toHaveBeenCalledTimes(1);
    expect(invites).toHaveBeenCalledTimes(1);
  });

  it("a first teams page that is empty but has more is followed to the next page", async () => {
    teams.mockResolvedValueOnce(teamsPage([], "c2")).mockResolvedValueOnce(teamsPage([TEAM]));
    claims.mockResolvedValue(claimsPage([]));
    const { result } = ask(true);
    await waitFor(() => expect(result.current).toBe(true));
    expect(teams).toHaveBeenCalledTimes(2);
    expect(teams.mock.calls[1]?.[0]).toMatchObject({ cursor: "c2" });
  });

  it("does not keep retrying when the next page fails", async () => {
    teams.mockResolvedValueOnce(teamsPage([], "c2")).mockImplementation(() => new Promise((_, reject) => setTimeout(() => reject(new BccApiError("bcc_forbidden", "private server detail", 403, null)), 20)));
    claims.mockResolvedValue(claimsPage([]));
    const { result } = ask(true);
    await waitFor(() => expect(teams).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 100));
    expect(teams).toHaveBeenCalledTimes(2);
    expect(result.current).toBe(false);
  });

  it("stops after a bounded number of empty pages", async () => {
    teams.mockImplementation(() => Promise.resolve(teamsPage([], "again")));
    claims.mockResolvedValue(claimsPage([]));
    const { result } = ask(true);
    await waitFor(() => expect(teams).toHaveBeenCalledTimes(10), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 50));
    expect(teams).toHaveBeenCalledTimes(10);
    expect(result.current).toBe(false);
  });

  it("asks nothing and shows nothing until it is enabled", async () => {
    teams.mockResolvedValue(teamsPage([TEAM]));
    claims.mockResolvedValue(claimsPage([CLAIM]));
    const { result } = ask(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(teams).not.toHaveBeenCalled();
    expect(claims).not.toHaveBeenCalled();
    expect(invites).not.toHaveBeenCalled();
    expect(result.current).toBe(false);
  });
});
