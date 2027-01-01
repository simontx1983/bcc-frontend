/**
 * E-249: the server answers `bcc_conflict` both for "another account has
 * this address" and for "your account has an email already". The site may
 * not read the message, so both recovery-email steps ask the server for
 * the member's own account once more and then raise their own code.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const api = vi.hoisted(() => ({
  request: vi.fn(),
  verify: vi.fn(),
  getMyWallets: vi.fn(),
}));
vi.mock("@/lib/api/account-endpoints", () => ({
  requestRecoveryEmail: (b: unknown) => api.request(b),
  verifyRecoveryEmail: (b: unknown) => api.verify(b),
}));
vi.mock("@/lib/api/wallets-endpoints", () => ({
  getMyWallets: () => api.getMyWallets(),
  unlinkWallet: vi.fn(),
}));
vi.mock("@/lib/auth/session-update", () => ({ updateSessionBearer: vi.fn() }));
vi.mock("@/lib/wallet/confirmFlow", () => ({
  signWithLinkedWallet: vi.fn(async () => ({ wallet_address: "0xabc", chain_slug: "ethereum", signature: "0xs" })),
}));

const { BccApiError } = await import("@/lib/api/types");
const { MY_WALLETS_QUERY_KEY } = await import("@/hooks/useWallets");
const { useRequestRecoveryEmail, useVerifyRecoveryEmail } = await import("@/hooks/useRecoveryEmail");

const conflict = () => new BccApiError("bcc_conflict", "raw server prose", 409, null);
const account = (hasEmail: boolean) => ({
  items: [],
  recovery: { has_recovery_email: hasEmail, verified_wallet_count: 1 },
});

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  // What this tab read earlier: no email yet, and still counted as recent.
  client.setQueryData(MY_WALLETS_QUERY_KEY, account(false));
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

async function errorOfRequest(): Promise<unknown> {
  const { result } = renderHook(() => useRequestRecoveryEmail(), { wrapper });
  return act(() =>
    result.current
      .mutateAsync({ chainSlug: "ethereum", chainType: "evm", address: "0xabc", email: "me@example.com" })
      .then(() => null, (e: unknown) => e),
  );
}
async function errorOfVerify(): Promise<unknown> {
  const { result } = renderHook(() => useVerifyRecoveryEmail(), { wrapper });
  return act(() => result.current.mutateAsync("123456").then(() => null, (e: unknown) => e));
}

describe.each([
  ["Send code", api.request, errorOfRequest],
  ["Confirm", api.verify, errorOfVerify],
])("%s refused with bcc_conflict", (_label, endpoint, run) => {
  it("the account has an email: its own code, read from the server and not from the tab", async () => {
    endpoint.mockRejectedValue(conflict());
    api.getMyWallets.mockResolvedValue(account(true));
    expect(await run()).toMatchObject({ code: "bcc_recovery_email_exists", status: 409 });
    expect(api.getMyWallets).toHaveBeenCalledTimes(1);
  });

  it("the account has none: another account has the address, the refusal stays", async () => {
    const err = conflict();
    endpoint.mockRejectedValue(err);
    api.getMyWallets.mockResolvedValue(account(false));
    expect(await run()).toBe(err);
  });

  it("an answer without the recovery part: the refusal stays", async () => {
    const err = conflict();
    endpoint.mockRejectedValue(err);
    api.getMyWallets.mockResolvedValue({ items: [] });
    expect(await run()).toBe(err);
  });

  it("the second read fails: the refusal stays", async () => {
    const err = conflict();
    endpoint.mockRejectedValue(err);
    api.getMyWallets.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await run()).toBe(err);
  });

  it("any other refusal is passed on without a second read", async () => {
    const err = new BccApiError("bcc_rate_limited", "raw server prose", 429, null);
    endpoint.mockRejectedValue(err);
    expect(await run()).toBe(err);
    expect(api.getMyWallets).not.toHaveBeenCalled();
  });
});
