import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useValidatorTeamsEntry } from "@/hooks/useValidatorTeamsEntry";
import { BccApiError } from "@/lib/api/types";

const teams = vi.hoisted(() => vi.fn());
const claims = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/validator-team-endpoints", () => ({ getMyValidatorTeams: (...a: unknown[]) => teams(...a) }));
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({ getMeValidatorPagesAsClient: (...a: unknown[]) => claims(...a) }));

const TEAM = { membership_id: 7, page: { page_id: 40, title: "A validator", slug: "a" }, role: "representative" };
const CLAIM = { claim_role: "operator", claim_status: "verified", page_id: 40 };
const teamsPage = (items: unknown[]) => ({ items, pagination: { next_cursor: null, has_more: false } });
const claimsPage = (items: unknown[]) => ({ items, total: items.length });
const failure = () => new BccApiError("bcc_unavailable", "private server detail", 503, null);

function ask(enabled: boolean) {
  const qc = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return renderHook(() => useValidatorTeamsEntry(enabled), { wrapper });
}

beforeEach(() => {
  teams.mockReset();
  claims.mockReset();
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

  it("asks nothing and shows nothing until it is enabled", async () => {
    teams.mockResolvedValue(teamsPage([TEAM]));
    claims.mockResolvedValue(claimsPage([CLAIM]));
    const { result } = ask(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(teams).not.toHaveBeenCalled();
    expect(claims).not.toHaveBeenCalled();
    expect(result.current).toBe(false);
  });
});
