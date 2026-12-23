/**
 * useMyWallets({ recheckEmailOnReturn }) — coming back to the tab.
 *
 * The link in the verification email confirms the address in a tab of its
 * own. Onboarding, in the first tab, must learn that when the member comes
 * back, or it goes on asking for a code that is already used. The app-wide
 * default never refetches on focus, so without the option nothing is read.
 */

import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getMyWallets = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/wallets-endpoints", () => ({
  getMyWallets: () => getMyWallets(),
  unlinkWallet: vi.fn(),
}));

const { useMyWallets } = await import("@/hooks/useWallets");

const answer = (has: boolean) => ({
  items: [],
  recovery: { has_recovery_email: has, verified_wallet_count: 0 },
});

/** The app's own defaults (app/providers.tsx) that matter here. */
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
let client: QueryClient;

async function leaveAndComeBack() {
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await Promise.resolve();
  });
}

beforeEach(() => {
  getMyWallets.mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false, refetchOnWindowFocus: false } },
  });
});
afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
});

describe("returning to the tab", () => {
  it("an unconfirmed email is checked again at once, and then left alone", async () => {
    getMyWallets.mockResolvedValueOnce(answer(false)).mockResolvedValue(answer(true));
    const { result } = renderHook(() => useMyWallets(true, { recheckEmailOnReturn: true }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data?.recovery.has_recovery_email).toBe(false));

    await leaveAndComeBack();
    await waitFor(() => expect(result.current.data?.recovery.has_recovery_email).toBe(true));
    expect(getMyWallets).toHaveBeenCalledTimes(2);

    await leaveAndComeBack();
    expect(getMyWallets).toHaveBeenCalledTimes(2);
  });

  it("every other user of the hook reads nothing more, as before", async () => {
    getMyWallets.mockResolvedValue(answer(false));
    const { result } = renderHook(() => useMyWallets(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await leaveAndComeBack();
    expect(getMyWallets).toHaveBeenCalledTimes(1);
  });
});
