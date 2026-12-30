/**
 * Settings → Account shows the member their own email address
 * (GET /me/account/email). It fills the "Change email" field when it
 * arrives, never replaces what the member typed, and is forgotten when the
 * page is left.
 */

import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as WalletsModule from "@/hooks/useWallets";
import type * as AccountEndpointsModule from "@/lib/api/account-endpoints";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const wallets = vi.hoisted(() => ({ data: undefined as unknown, isLoading: false }));
vi.mock("@/hooks/useWallets", async (importOriginal) => ({
  ...(await importOriginal<typeof WalletsModule>()),
  useMyWallets: () => wallets,
}));
const getMyAccountEmail = vi.fn();
vi.mock("@/lib/api/account-endpoints", async (importOriginal) => ({
  ...(await importOriginal<typeof AccountEndpointsModule>()),
  getMyAccountEmail: () => getMyAccountEmail(),
}));

import { AccountSection } from "@/components/settings/profile/AccountSection";
import { DeleteAccountCard } from "@/components/settings/profile/DeleteAccountCard";
import { ACCOUNT_EMAIL_QUERY_KEY } from "@/hooks/useAccount";
import { BccApiError } from "@/lib/api/types";

const OWN = "own@example.test";
const answer = (email: string | null, confirmed: boolean | null) => ({
  email,
  email_confirmed: confirmed,
});

let client: QueryClient;
const mount = () =>
  render(
    <QueryClientProvider client={client}>
      <AccountSection />
    </QueryClientProvider>,
  );
const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: /^email$/i });
const settled = () => act(async () => { await vi.advanceTimersByTimeAsync(20); });

async function leaveAndComeBack(afterMs: number) {
  await act(async () => {
    focusManager.setFocused(false);
    await vi.advanceTimersByTimeAsync(afterMs);
    focusManager.setFocused(true);
    await vi.advanceTimersByTimeAsync(20);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  getMyAccountEmail.mockReset().mockResolvedValue(answer(OWN, true));
  wallets.data = undefined;
  client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false, refetchOnWindowFocus: false } },
  });
});
afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  vi.useRealTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("the Change email field", () => {
  it("is empty until the address arrives, then shows it, with nothing to save", async () => {
    let arrive: (a: unknown) => void = () => {};
    getMyAccountEmail.mockReturnValue(new Promise((r) => { arrive = r; }));
    mount();
    expect(field().value).toBe("");
    arrive(answer(OWN, true));
    await waitFor(() => expect(field().value).toBe(OWN));
    expect(screen.getByRole("button", { name: "Send code" })).toBeDisabled();
  });

  it("keeps what the member typed when the address arrives late", async () => {
    let arrive: (a: unknown) => void = () => {};
    getMyAccountEmail.mockReturnValue(new Promise((r) => { arrive = r; }));
    mount();
    fireEvent.change(field(), { target: { value: "new@exam" } });
    arrive(answer(OWN, true));
    await waitFor(() => expect(client.getQueryData(ACCOUNT_EMAIL_QUERY_KEY)).toBeTruthy());
    expect(field().value).toBe("new@exam");
  });

  it("keeps the field empty when the member emptied it", async () => {
    mount();
    await waitFor(() => expect(field().value).toBe(OWN));
    fireEvent.change(field(), { target: { value: "" } });
    await leaveAndComeBack(61_000);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(2);
    expect(field().value).toBe("");
  });

  it.each([
    ["an account without an address", () => Promise.resolve(answer(null, null))],
    ["a failed read", () => Promise.reject(new BccApiError("bcc_unavailable", "RAW", 503, null))],
    ["a server without the route", () => Promise.reject(new BccApiError("rest_no_route", "RAW", 404, null))],
  ])("%s leaves the form as it was: empty, and a new address can be typed", async (_l, read) => {
    getMyAccountEmail.mockImplementation(read);
    mount();
    await settled();
    expect(field().value).toBe("");
    expect(screen.queryByText(/RAW/)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Confirm your email" })).toBeNull();
    fireEvent.change(field(), { target: { value: "new@example.test" } });
    expect(field().value).toBe("new@example.test");
  });
});

describe("the Confirm your email card", () => {
  it("names the address that waits for its code", async () => {
    getMyAccountEmail.mockResolvedValue(answer(OWN, false));
    mount();
    expect(await screen.findByText(`We'll send the code to ${OWN}.`)).toBeInTheDocument();
  });

  it("stays away for a confirmed address", async () => {
    mount();
    await waitFor(() => expect(field().value).toBe(OWN));
    expect(screen.queryByRole("heading", { name: "Confirm your email" })).toBeNull();
  });
});

describe("no password and no wallet: the words that send the member to that card", () => {
  const NOTE = /Your account has no password and no verified wallet to confirm with/;
  const linksToCard = (root: HTMLElement) => root.querySelectorAll('a[href="#confirm-email"]').length;
  beforeEach(() => {
    wallets.data = {
      items: [],
      recovery: { has_password: false, has_recovery_email: false, verified_wallet_count: 0 },
    };
  });

  it("appear together with the card, on one read of the address", async () => {
    let arrive: (a: unknown) => void = () => {};
    getMyAccountEmail.mockReturnValue(new Promise((r) => { arrive = r; }));
    const { container } = mount();
    expect(screen.getAllByText(NOTE)).toHaveLength(2);
    expect(linksToCard(container)).toBe(0);

    arrive(answer(OWN, false));
    await waitFor(() => expect(linksToCard(container)).toBe(2));
    expect(container.querySelector("#confirm-email")).toHaveTextContent(/^Confirm your email/);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the address couldn't be read", () => Promise.reject(new BccApiError("bcc_unavailable", "RAW", 503, null))],
    ["the server can't tell", () => Promise.resolve(answer(OWN, null))],
    ["there is no address to name", () => Promise.resolve(answer("", false))],
  ])("have no link when %s, as the card isn't there", async (_l, read) => {
    getMyAccountEmail.mockImplementation(read);
    const { container } = mount();
    await settled();
    expect(container.querySelector("#confirm-email")).toBeNull();
    expect(linksToCard(container)).toBe(0);
    expect(screen.getAllByText(NOTE)[0]).toHaveTextContent(/Set a password first, then come back\.$/);
  });

  it("never ask for the address themselves", async () => {
    render(
      <QueryClientProvider client={client}>
        <DeleteAccountCard />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    expect(screen.getByText(NOTE)).toBeInTheDocument();
    await leaveAndComeBack(61_000);
    expect(getMyAccountEmail).not.toHaveBeenCalled();
  });

  it("don't keep the address after the page is left", async () => {
    getMyAccountEmail.mockResolvedValue(answer(OWN, false));
    const view = mount();
    await waitFor(() => expect(linksToCard(view.container)).toBe(2));
    view.unmount();
    await settled();
    expect(client.getQueryCache().find({ queryKey: ACCOUNT_EMAIL_QUERY_KEY })).toBeUndefined();
  });
});

describe("reading again", () => {
  it("coming back to the tab asks at most once a minute, and shows an address changed elsewhere", async () => {
    mount();
    await waitFor(() => expect(field().value).toBe(OWN));
    await leaveAndComeBack(30_000);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(1);

    getMyAccountEmail.mockResolvedValue(answer("other@example.test", true));
    await leaveAndComeBack(31_000);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(field().value).toBe("other@example.test"));

    await leaveAndComeBack(1_000);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(2);
  });

  it("asks a failing server no more often than that", async () => {
    getMyAccountEmail.mockRejectedValue(new BccApiError("bcc_unavailable", "RAW", 503, null));
    mount();
    await settled();
    await leaveAndComeBack(1_000);
    await leaveAndComeBack(1_000);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(1);
    await leaveAndComeBack(61_000);
    expect(getMyAccountEmail).toHaveBeenCalledTimes(2);
  });
});

describe("the address stays on this page", () => {
  it("is forgotten when the page is left, and never put in the browser's storage", async () => {
    const view = mount();
    await waitFor(() => expect(field().value).toBe(OWN));
    const stored = JSON.stringify([{ ...window.localStorage }, { ...window.sessionStorage }]);
    expect(stored).not.toContain(OWN);
    view.unmount();
    await settled();
    expect(client.getQueryCache().find({ queryKey: ACCOUNT_EMAIL_QUERY_KEY })).toBeUndefined();
    expect(window.location.href).not.toContain("own");
  });
});
