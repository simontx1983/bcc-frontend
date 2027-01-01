/**
 * The two Refresh actions on the account tab (F-324 sweep, item 3):
 *
 *   - GitHub card → POST /github/refresh. Offered ONLY while the status says
 *     connected, only on the GitHub card (never X), and a failure says what
 *     the member can do about it.
 *   - Wallets section → POST /nft-selections/refresh ("Refresh holdings").
 *     Throttled by the server to 3 a minute, so a 429 has its own line.
 *
 * Real hooks and components over mocked endpoint modules, so what is pinned
 * is the wiring: which call fires, what the card says in each state, and
 * that a success invalidates what depends on it.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getGitHubStatus: vi.fn(),
  getXStatus: vi.fn(),
  refreshGitHub: vi.fn(),
  refreshNftHoldings: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
vi.mock("@/lib/api/oauth-endpoints", () => ({
  getGitHubStatus: api.getGitHubStatus,
  getXStatus: api.getXStatus,
  refreshGitHub: api.refreshGitHub,
  getGitHubAuthUrl: vi.fn(),
  getXAuthUrl: vi.fn(),
  disconnectGitHub: vi.fn(),
  disconnectX: vi.fn(),
  verifyXShare: vi.fn(),
}));
vi.mock("@/lib/api/nft-selections-endpoints", () => ({
  refreshNftHoldings: api.refreshNftHoldings,
  getNftPicker: vi.fn(),
  listNftSelections: vi.fn(),
  saveNftSelection: vi.fn(),
  deleteNftSelection: vi.fn(),
  reorderNftSelections: vi.fn(),
}));

import { ConnectionsSection } from "@/components/settings/ConnectionsSection";
import {
  RefreshHoldingsControl,
  humanizeRefreshHoldingsError,
} from "@/components/settings/RefreshHoldingsControl";
import { NFT_PICKER_QUERY_KEY_ROOT } from "@/hooks/useNftSelections";
import { BccApiError } from "@/lib/api/types";

const GITHUB_CONNECTED = {
  connected: true,
  username: "octo",
  verified_at: "2026-11-01T00:00:00Z",
  last_synced: null,
  followers: 3,
  repos: 4,
  orgs: 1,
};

function client() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function renderWith(ui: React.ReactElement, qc: QueryClient = client()) {
  return { qc, ...render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>) };
}

function apiError(code: string, status: number) {
  return new BccApiError(code, "server words", status, null);
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  api.getXStatus.mockResolvedValue({ connected: false });
  api.getGitHubStatus.mockResolvedValue(GITHUB_CONNECTED);
});
afterEach(cleanup);

describe("GitHub card: Refresh", () => {
  it("is offered while connected, calls the route once, and says it worked", async () => {
    api.refreshGitHub.mockResolvedValue({
      refreshed: true,
      username: "octo",
      trust_boost: 1,
      fraud_reduction: 1,
    });
    renderWith(<ConnectionsSection />);

    fireEvent.click(await screen.findByRole("button", { name: "Refresh GitHub details" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("GitHub details updated."));
    expect(api.refreshGitHub).toHaveBeenCalledTimes(1);
    // The server-side weights in the response are never shown.
    expect(document.body.textContent).not.toMatch(/trust_boost|fraud_reduction/);
  });

  it("re-reads the connection status after a successful refresh", async () => {
    api.refreshGitHub.mockResolvedValue({
      refreshed: true,
      username: "octo",
      trust_boost: 0,
      fraud_reduction: 0,
    });
    renderWith(<ConnectionsSection />);
    await screen.findByRole("button", { name: "Refresh GitHub details" });
    const before = api.getGitHubStatus.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Refresh GitHub details" }));

    await waitFor(() => expect(api.getGitHubStatus.mock.calls.length).toBeGreaterThan(before));
  });

  it("is absent when GitHub is not connected", async () => {
    api.getGitHubStatus.mockResolvedValue({ connected: false });
    renderWith(<ConnectionsSection />);
    await screen.findByRole("button", { name: "Connect GitHub" });
    expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
  });

  it("is absent while the status is loading and when it could not be read", async () => {
    let reject: (e: unknown) => void = () => {};
    api.getGitHubStatus.mockReturnValue(new Promise((_r, rej) => (reject = rej)));
    renderWith(<ConnectionsSection />);
    expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();

    await act(async () => reject(apiError("bcc_internal", 500)));
    await screen.findAllByText(/couldn.t check this connection/i);
    expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
  });

  it("is never on the X card, even when X is connected", async () => {
    api.getXStatus.mockResolvedValue({
      connected: true,
      username: "xuser",
      verified_at: null,
      last_synced: null,
    });
    renderWith(<ConnectionsSection />);
    await screen.findByRole("button", { name: "Refresh GitHub details" });
    await screen.findByText(/@xuser/);
    expect(screen.getAllByRole("button", { name: /Refresh/ })).toHaveLength(1);
  });

  it("locks itself and Disconnect while the refresh is in flight", async () => {
    let resolve: (v: unknown) => void = () => {};
    api.refreshGitHub.mockReturnValue(new Promise((r) => (resolve = r)));
    renderWith(<ConnectionsSection />);
    fireEvent.click(await screen.findByRole("button", { name: "Refresh GitHub details" }));

    // The accessible name follows the visible text while it works.
    const busy = await screen.findByRole("button", { name: "Refreshing GitHub details" });
    expect(busy.textContent).toBe("Refreshing…");
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Disconnect" }) as HTMLButtonElement).disabled).toBe(true);

    await act(async () =>
      resolve({ refreshed: true, username: "octo", trust_boost: 0, fraud_reduction: 0 }),
    );
  });

  it("a double press is one request", async () => {
    let resolve: (v: unknown) => void = () => {};
    api.refreshGitHub.mockReturnValue(new Promise((r) => (resolve = r)));
    renderWith(<ConnectionsSection />);
    const button = await screen.findByRole("button", { name: "Refresh GitHub details" });
    // Both presses inside one act: no re-render, so no disabled button, in between.
    act(() => {
      button.click();
      button.click();
    });

    await screen.findByText("Refreshing…");
    expect(api.refreshGitHub).toHaveBeenCalledTimes(1);

    await act(async () =>
      resolve({ refreshed: true, username: "octo", trust_boost: 0, fraud_reduction: 0 }),
    );
  });

  it("a second press after the first has settled is a second request", async () => {
    api.refreshGitHub.mockResolvedValue({
      refreshed: true,
      username: "octo",
      trust_boost: 0,
      fraud_reduction: 0,
    });
    renderWith(<ConnectionsSection />);
    fireEvent.click(await screen.findByRole("button", { name: "Refresh GitHub details" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("GitHub details updated."));

    fireEvent.click(await screen.findByRole("button", { name: "Refresh GitHub details" }));

    await waitFor(() => expect(api.refreshGitHub).toHaveBeenCalledTimes(2));
  });

  it("a press after a failed refresh is a second request too", async () => {
    api.refreshGitHub.mockRejectedValue(apiError("bcc_internal", 500));
    renderWith(<ConnectionsSection />);
    fireEvent.click(await screen.findByRole("button", { name: "Refresh GitHub details" }));
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Refresh GitHub details" }));

    await waitFor(() => expect(api.refreshGitHub).toHaveBeenCalledTimes(2));
  });

  it("a failure says what to do, and clears the success line", async () => {
    api.refreshGitHub.mockRejectedValue(apiError("bcc_internal", 500));
    renderWith(<ConnectionsSection />);
    fireEvent.click(await screen.findByRole("button", { name: "Refresh GitHub details" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/Disconnect and connect GitHub again/);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("GitHub card: the counts read right at 1", () => {
  const line = () => screen.getByText(/repos?\s·/).textContent?.replace(/\s+/g, " ").trim();

  it.each([
    [{ repos: 1, followers: 1, orgs: 1 }, "1 repo · 1 follower · 1 org"],
    [{ repos: 4, followers: 3, orgs: 2 }, "4 repos · 3 followers · 2 orgs"],
    [{ repos: 0, followers: 0, orgs: 0 }, "0 repos · 0 followers · 0 orgs"],
  ])("%j → %s", async (counts, expected) => {
    api.getGitHubStatus.mockResolvedValue({ ...GITHUB_CONNECTED, ...counts });
    renderWith(<ConnectionsSection />);
    await screen.findByText(/Linked as/);
    expect(line()).toBe(expected);
  });
});

describe("Refresh holdings", () => {
  it("calls the route once, says it worked, and invalidates the picker snapshots", async () => {
    api.refreshNftHoldings.mockResolvedValue({ items: [] });
    const qc = client();
    qc.setQueryData([...NFT_PICKER_QUERY_KEY_ROOT, "cached"], { items: [] });
    renderWith(<RefreshHoldingsControl />, qc);

    fireEvent.click(screen.getByRole("button", { name: "Refresh holdings" }));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Holdings refreshed."));
    expect(api.refreshNftHoldings).toHaveBeenCalledTimes(1);
    expect(
      qc.getQueryState([...NFT_PICKER_QUERY_KEY_ROOT, "cached"])?.isInvalidated,
    ).toBe(true);
  });

  it("a 429 gets its own line, not the generic failure", async () => {
    api.refreshNftHoldings.mockRejectedValue(apiError("bcc_rate_limited", 429));
    renderWith(<RefreshHoldingsControl />);
    fireEvent.click(screen.getByRole("button", { name: "Refresh holdings" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "Holdings were refreshed a moment ago. You can refresh again in a minute.",
    );
  });

  it("any other failure says to try again shortly, and does not claim success", async () => {
    api.refreshNftHoldings.mockRejectedValue(apiError("bcc_internal", 500));
    renderWith(<RefreshHoldingsControl />);
    fireEvent.click(screen.getByRole("button", { name: "Refresh holdings" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("We couldn't refresh your holdings. Try again shortly.");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("locks the button while in flight, so one press is one request", async () => {
    let resolve: (v: unknown) => void = () => {};
    api.refreshNftHoldings.mockReturnValue(new Promise((r) => (resolve = r)));
    renderWith(<RefreshHoldingsControl />);
    const button = screen.getByRole("button", { name: "Refresh holdings" });
    act(() => {
      button.click();
      button.click();
    });

    const busy = await screen.findByRole("button", { name: "Refreshing…" });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    expect(api.refreshNftHoldings).toHaveBeenCalledTimes(1);

    await act(async () => resolve({ items: [] }));
  });

  it("a second press clears the previous outcome before it starts", async () => {
    api.refreshNftHoldings.mockRejectedValueOnce(apiError("bcc_rate_limited", 429));
    renderWith(<RefreshHoldingsControl />);
    fireEvent.click(screen.getByRole("button", { name: "Refresh holdings" }));
    await screen.findByRole("alert");

    let resolve: (v: unknown) => void = () => {};
    api.refreshNftHoldings.mockReturnValue(new Promise((r) => (resolve = r)));
    fireEvent.click(screen.getByRole("button", { name: "Refresh holdings" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());

    await act(async () => resolve({ items: [] }));
  });

  it("maps every code through humanizeRefreshHoldingsError", () => {
    expect(humanizeRefreshHoldingsError(apiError("bcc_rate_limited", 429))).toMatch(/again in a minute/);
    expect(humanizeRefreshHoldingsError(apiError("bcc_unauthorized", 401))).toBe("Sign in first.");
    expect(humanizeRefreshHoldingsError(new Error("network"))).toMatch(/Try again shortly/);
  });
});
