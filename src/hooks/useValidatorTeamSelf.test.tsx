/**
 * What each of the member's own team writes refreshes (contract §4.37):
 * an accept refreshes the invites, that page's team, "my teams" and the
 * pages the member runs, which lists a team seat as well; a decline the
 * invites; leaving drops the team read it can no longer make and refreshes
 * "my teams" and the pages the member runs; an invite that changed under the
 * viewer (409, 404) refreshes the invites.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  useAcceptTeamInvite,
  useDeclineTeamInvite,
  useLeaveValidatorTeam,
  useSetValidatorTeamVisibility,
} from "@/hooks/useValidatorTeam";
import { BccApiError } from "@/lib/api/types";
import type { ValidatorTeamResponse } from "@/lib/api/types";

const api = vi.hoisted(() => ({ accept: vi.fn(), decline: vi.fn(), leave: vi.fn(), visibility: vi.fn() }));
vi.mock("@/lib/api/validator-team-endpoints", () => ({
  acceptTeamInvite: (...a: unknown[]) => api.accept(...a),
  declineTeamInvite: (...a: unknown[]) => api.decline(...a),
  leaveValidatorTeam: (...a: unknown[]) => api.leave(...a),
  getValidatorTeam: vi.fn(),
  getMyValidatorTeams: vi.fn(),
  getMyTeamInvites: vi.fn(),
  setValidatorTeamVisibility: (...a: unknown[]) => api.visibility(...a),
}));

const INVITES = ["me", "team-invites"];
const MY_TEAMS = ["me", "validator-teams"];
const MY_PAGES = ["me", "validator-pages", "claims"];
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

function apiError(code: string, status: number, data: Record<string, unknown> = {}) {
  return new BccApiError(code, "raw", status, { error: { code, message: "raw", status, data }, _meta: { version: "v1" } });
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
});

describe("accept", () => {
  it("refreshes the invites, that page's team, my teams and my pages", async () => {
    api.accept.mockResolvedValue({ membership: {} });
    const { result } = renderHook(() => useAcceptTeamInvite(), { wrapper: setup() });
    await result.current.mutateAsync({ membershipId: 301, pageId: 40 });
    expect(api.accept).toHaveBeenCalledWith(301);
    expect(invalidated).toEqual(expect.arrayContaining([INVITES, TEAM_40, MY_TEAMS, MY_PAGES]));
    expect(invalidated).toHaveLength(4);
  });

  it.each([["bcc_conflict", 409], ["bcc_not_found", 404]])("%s: only the invites refresh", async (code, status) => {
    api.accept.mockRejectedValue(apiError(code, status));
    const { result } = renderHook(() => useAcceptTeamInvite(), { wrapper: setup() });
    await expect(result.current.mutateAsync({ membershipId: 301, pageId: 40 })).rejects.toBeTruthy();
    expect(invalidated).toEqual([INVITES]);
  });

  it("an accept that was saved but whose answer got lost refreshes all four", async () => {
    api.accept.mockRejectedValue(apiError("bcc_unavailable", 503, { reason: "result_unavailable", committed: true }));
    const { result } = renderHook(() => useAcceptTeamInvite(), { wrapper: setup() });
    await expect(result.current.mutateAsync({ membershipId: 301, pageId: 40 })).rejects.toBeTruthy();
    expect(invalidated).toEqual([INVITES, TEAM_40, MY_TEAMS, MY_PAGES]);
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
  it("drops the cached team read without refetching it, and refreshes my teams and my pages", async () => {
    api.leave.mockResolvedValue({ left: true });
    const wrapper = setup();
    qc.setQueryData([...TEAM_40, "members"], { cached: true });
    const { result } = renderHook(() => useLeaveValidatorTeam(40), { wrapper });
    await result.current.mutateAsync();
    await waitFor(() => expect(qc.getQueryData([...TEAM_40, "members"])).toBeUndefined());
    expect(invalidated).toEqual([MY_TEAMS, MY_PAGES]);
  });

  it.each([
    ["a team that changed under the viewer (409)", apiError("bcc_conflict", 409)],
    ["a leave that was saved but whose answer got lost", apiError("bcc_unavailable", 503, { reason: "result_unavailable", committed: true })],
  ])("%s refreshes the team read, my teams and my pages", async (_what, error) => {
    api.leave.mockRejectedValue(error);
    const { result } = renderHook(() => useLeaveValidatorTeam(40), { wrapper: setup() });
    await expect(result.current.mutateAsync()).rejects.toBeTruthy();
    expect(invalidated).toEqual([TEAM_40, MY_TEAMS, MY_PAGES]);
  });

  it("a refused leave refreshes nothing", async () => {
    api.leave.mockRejectedValue(apiError("bcc_forbidden", 403));
    const { result } = renderHook(() => useLeaveValidatorTeam(40), { wrapper: setup() });
    await expect(result.current.mutateAsync()).rejects.toBeTruthy();
    expect(invalidated).toEqual([]);
  });
});

describe("visibility", () => {
  const cached = (shown: boolean | null): ValidatorTeamResponse =>
    ({
      page: { page_id: 40, title: "Example", slug: "example" },
      viewer: { role: "administrator", membership_id: 101, show_publicly: shown },
      can: {},
      items: [
        { membership_id: 101, show_publicly: shown },
        { membership_id: 102, show_publicly: false },
      ],
    }) as unknown as ValidatorTeamResponse;

  it("writes the SERVER's saved value into the viewer and their own roster row only", async () => {
    // The server saves `true` although `false` was asked: the cache takes the answer.
    api.visibility.mockResolvedValue({ show_publicly: true });
    const wrapper = setup();
    qc.setQueryData([...TEAM_40, "members"], cached(false));
    const { result } = renderHook(() => useSetValidatorTeamVisibility(40), { wrapper });
    await result.current.mutateAsync({ show_publicly: false });
    expect(api.visibility).toHaveBeenCalledWith(40, { show_publicly: false });
    const after = qc.getQueryData<ValidatorTeamResponse>([...TEAM_40, "members"]);
    expect(after?.viewer.show_publicly).toBe(true);
    expect(after?.items.map((m) => [m.membership_id, m.show_publicly])).toEqual([
      [101, true],
      [102, false],
    ]);
    expect(invalidated).toEqual([[...TEAM_40, "members"]]);
  });

  it("with nothing cached, writes nothing and still refreshes", async () => {
    api.visibility.mockResolvedValue({ show_publicly: true });
    const { result } = renderHook(() => useSetValidatorTeamVisibility(40), { wrapper: setup() });
    await result.current.mutateAsync({ show_publicly: true });
    expect(qc.getQueryData([...TEAM_40, "members"])).toBeUndefined();
    expect(invalidated).toEqual([[...TEAM_40, "members"]]);
  });

  it("a refused change writes nothing into the cache", async () => {
    api.visibility.mockRejectedValue(apiError("bcc_unavailable", 503));
    const wrapper = setup();
    qc.setQueryData([...TEAM_40, "members"], cached(false));
    const { result } = renderHook(() => useSetValidatorTeamVisibility(40), { wrapper });
    await expect(result.current.mutateAsync({ show_publicly: true })).rejects.toBeTruthy();
    expect(qc.getQueryData<ValidatorTeamResponse>([...TEAM_40, "members"])?.viewer.show_publicly).toBe(false);
    expect(invalidated).toEqual([]);
  });
});
