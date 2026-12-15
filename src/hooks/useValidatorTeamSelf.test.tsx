/**
 * What each of the member's own team writes refreshes (contract §4.37):
 * an accept refreshes the invites, that page's team and "my teams"; a
 * decline the invites; leaving drops the team read it can no longer make
 * and refreshes "my teams"; an invite that changed under the viewer (409,
 * 404) refreshes the invites.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAcceptTeamInvite, useDeclineTeamInvite, useLeaveValidatorTeam } from "@/hooks/useValidatorTeam";
import { BccApiError } from "@/lib/api/types";

const api = vi.hoisted(() => ({ accept: vi.fn(), decline: vi.fn(), leave: vi.fn() }));
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  acceptTeamInvite: (...a: unknown[]) => api.accept(...a),
  declineTeamInvite: (...a: unknown[]) => api.decline(...a),
  leaveValidatorTeam: (...a: unknown[]) => api.leave(...a),
  getValidatorTeam: vi.fn(),
  getMyValidatorTeams: vi.fn(),
  getMyTeamInvites: vi.fn(),
  setValidatorTeamVisibility: vi.fn(),
}));

const INVITES = ["me", "team-invites"];
const MY_TEAMS = ["me", "validator-teams"];
const TEAM_40 = ["me", "validator-team", 40];

let qc: QueryClient;
let invalidated: unknown[][];

function setup() {
  qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  invalidated = [];
  vi.spyOn(qc, "invalidateQueries").mockImplementation(((filters: { queryKey?: unknown[] }) => {
    invalidated.push(filters.queryKey ?? []);
    return Promise.resolve();
  }) as never);
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  }
  return Wrapper;
}

function apiError(code: string, status: number) {
  return new BccApiError(code, "raw", status, { error: { code, message: "raw", status }, _meta: { version: "v1" } });
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
});

describe("accept", () => {
  it("refreshes the invites, that page's team and my teams", async () => {
    api.accept.mockResolvedValue({ membership: {} });
    const { result } = renderHook(() => useAcceptTeamInvite(), { wrapper: setup() });
    await result.current.mutateAsync({ membershipId: 301, pageId: 40 });
    expect(api.accept).toHaveBeenCalledWith(301);
    expect(invalidated).toEqual(expect.arrayContaining([INVITES, TEAM_40, MY_TEAMS]));
    expect(invalidated).toHaveLength(3);
  });

  it.each([["bcc_conflict", 409], ["bcc_not_found", 404]])("%s: only the invites refresh", async (code, status) => {
    api.accept.mockRejectedValue(apiError(code, status));
    const { result } = renderHook(() => useAcceptTeamInvite(), { wrapper: setup() });
    await expect(result.current.mutateAsync({ membershipId: 301, pageId: 40 })).rejects.toBeTruthy();
    expect(invalidated).toEqual([INVITES]);
  });

  it("a server error refreshes nothing", async () => {
    api.accept.mockRejectedValue(apiError("bcc_unavailable", 503));
    const { result } = renderHook(() => useAcceptTeamInvite(), { wrapper: setup() });
    await expect(result.current.mutateAsync({ membershipId: 301, pageId: 40 })).rejects.toBeTruthy();
    expect(invalidated).toEqual([]);
  });
});

describe("decline", () => {
  it("refreshes the invites only", async () => {
    api.decline.mockResolvedValue({ declined: true });
    const { result } = renderHook(() => useDeclineTeamInvite(), { wrapper: setup() });
    await result.current.mutateAsync(302);
    expect(api.decline).toHaveBeenCalledWith(302);
    expect(invalidated).toEqual([INVITES]);
  });

  it("an invite that is no longer pending refreshes the invites", async () => {
    api.decline.mockRejectedValue(apiError("bcc_conflict", 409));
    const { result } = renderHook(() => useDeclineTeamInvite(), { wrapper: setup() });
    await expect(result.current.mutateAsync(302)).rejects.toBeTruthy();
    expect(invalidated).toEqual([INVITES]);
  });
});

describe("leave", () => {
  it("drops the cached team read without refetching it, and refreshes my teams", async () => {
    api.leave.mockResolvedValue({ left: true });
    const wrapper = setup();
    qc.setQueryData([...TEAM_40, "members"], { cached: true });
    const { result } = renderHook(() => useLeaveValidatorTeam(40), { wrapper });
    await result.current.mutateAsync();
    await waitFor(() => expect(qc.getQueryData([...TEAM_40, "members"])).toBeUndefined());
    expect(invalidated).toEqual([MY_TEAMS]);
  });

  it("a team that changed under the viewer (409) refreshes the team read", async () => {
    api.leave.mockRejectedValue(apiError("bcc_conflict", 409));
    const { result } = renderHook(() => useLeaveValidatorTeam(40), { wrapper: setup() });
    await expect(result.current.mutateAsync()).rejects.toBeTruthy();
    expect(invalidated).toEqual([TEAM_40]);
  });
});
