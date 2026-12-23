/**
 * B-06: the Backing roster's failed read is not "no backers".
 *
 * The empty invitation is a claim that nobody has vouched, so it shows only
 * after a read that succeeded with no rows: never while loading (the box is
 * there with no words, and no spinner) or after a failure. With nothing to show,
 * a failed read renders the failure line with a Retry; rows from an
 * earlier read stay through a failed refresh. Copy is keyed on the code.
 *
 * Real hook and QueryClient; only the endpoint module is mocked.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toAnonSeed } from "@/lib/api/anon-seed";
import { BccApiError } from "@/lib/api/types";
import type { AttestationRosterItem, AttestationRosterResponse } from "@/lib/api/types";
import type { AnonSeed } from "@/lib/api/anon-seed";

const api = vi.hoisted(() => ({ getAttestationRoster: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/components/identity/Avatar", () => ({ Avatar: () => null }));
vi.mock("@/lib/api/attestations-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getAttestationRoster: (...a: unknown[]) => api.getAttestationRoster(...a),
}));

const { AttestationRoster } = await import("@/components/profile/AttestationRoster");
const { ENDORSEMENTS_LOAD_FAILED_COPY, ENDORSEMENTS_UNAVAILABLE_COPY } = await import(
  "@/components/profile/EndorsementsGivenView"
);

const EMPTY = "This member has no vouches yet.";
const SERVER_TEXT = "RAW SERVER MESSAGE";
// The hook retries a failed read once, after about a second.
const AFTER_RETRY = { timeout: 4000 };

function row(id: number, name: string): AttestationRosterItem {
  return {
    id,
    kind: "vouch",
    attestor: {
      id: id + 100,
      handle: `attestor${id}`,
      display_name: name,
      avatar_url: "",
      reliability_standing: null,
      badges: [],
    } as AttestationRosterItem["attestor"],
    is_pre_consensus_pick: false,
    attestation_order: id,
    context_note: null,
    created_at: "2026-11-01T00:00:00Z",
    revoked_at: null,
  };
}

function roster(items: AttestationRosterItem[]): AttestationRosterResponse {
  return {
    items,
    summary: { vouch_count: items.length, stand_behind_count: 0 },
    pagination: { page: 1, per_page: 50, total_pages: 1, has_more: false },
  };
}

const fail = (code: string, status: number, data?: Record<string, unknown>) =>
  new BccApiError(code, SERVER_TEXT, status, {
    error: { code, message: SERVER_TEXT, status, ...(data !== undefined ? { data } : {}) },
    _meta: { version: "v1" },
  });

function mount(seed?: AnonSeed<AttestationRosterResponse>) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <AttestationRoster
        targetKind="user_profile"
        targetId={7}
        emptyState={{ body: EMPTY }}
        {...(seed !== undefined ? { seed } : {})}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.getAttestationRoster.mockReset();
});
afterEach(cleanup);

describe("Backing roster: a failed read is not 'no backers'", () => {
  it("while the first read is in flight, the tab's name alone and no spinner: nothing is known yet", () => {
    api.getAttestationRoster.mockReturnValue(new Promise(() => {}));
    const { container } = mount();
    expect(screen.queryByText(EMPTY)).toBeNull();
    expect(container.querySelector('[aria-busy="true"]')?.textContent?.trim()).toBe("Vouches");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a read that succeeds with no rows shows the empty invitation", async () => {
    api.getAttestationRoster.mockResolvedValue(roster([]));
    mount();
    await waitFor(() => expect(api.getAttestationRoster).toHaveBeenCalled());
    expect(await screen.findByText(EMPTY)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["503 bcc_unavailable", fail("bcc_unavailable", 503), ENDORSEMENTS_UNAVAILABLE_COPY],
    ["500", fail("bcc_internal_error", 500), ENDORSEMENTS_LOAD_FAILED_COPY],
  ])("%s with nothing to show: the failure line, never the empty invitation or the server's text", async (_l, err, copy) => {
    api.getAttestationRoster.mockRejectedValue(err);
    mount();
    expect(await screen.findByRole("alert", {}, AFTER_RETRY)).toHaveTextContent(copy);
    expect(screen.queryByText(EMPTY)).toBeNull();
    expect(screen.queryByText(SERVER_TEXT)).toBeNull();
  });

  it("Retry reads again, and the rows replace the failure", async () => {
    api.getAttestationRoster.mockRejectedValue(fail("bcc_unavailable", 503));
    mount();
    await screen.findByRole("alert", {}, AFTER_RETRY);
    const calls = api.getAttestationRoster.mock.calls.length;

    api.getAttestationRoster.mockResolvedValue(roster([row(1, "Ada Backer")]));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Ada Backer")).toBeInTheDocument();
    expect(api.getAttestationRoster.mock.calls.length).toBe(calls + 1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("rows from an earlier read stay on screen through a failed refresh", async () => {
    // A stale seed makes the client read again on mount; that read fails.
    api.getAttestationRoster.mockRejectedValue(fail("bcc_unavailable", 503));
    mount(toAnonSeed(roster([row(1, "Ada Backer")]), 0, 60));
    expect(screen.getByText("Ada Backer")).toBeInTheDocument();
    await waitFor(() => expect(api.getAttestationRoster).toHaveBeenCalledTimes(2), AFTER_RETRY);
    expect(screen.getByText("Ada Backer")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a private profile keeps its calm notice: no alert, no Retry", async () => {
    api.getAttestationRoster.mockRejectedValue(fail("bcc_forbidden", 403, { reason: "profile_private" }));
    mount();
    expect(await screen.findByText("Vouches are hidden.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });
});
