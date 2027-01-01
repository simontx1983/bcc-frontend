import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * Wallet link/unlink and recovery-email verify refresh "the user
 * view-model" so wallet badges update. They invalidated ["users"], but
 * useUser keys on ["user", handle], so the profile/author card kept the
 * stale badges until its staleTime ran out. These pin that the useUser
 * entry is actually marked invalid.
 */

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "unauthenticated", data: null }),
  getSession: async () => null,
}));

const unlinkWallet = vi.fn();
const linkWallet = vi.fn();
const verifyRecoveryEmail = vi.fn();
const runLinkFlow = vi.fn();
vi.mock("@/lib/api/wallets-endpoints", () => ({
  getMyWallets: vi.fn(),
  unlinkWallet: (...a: unknown[]) => unlinkWallet(...a),
}));
vi.mock("@/lib/api/auth-endpoints", () => ({
  linkWallet: (...a: unknown[]) => linkWallet(...a),
}));
vi.mock("@/lib/api/account-endpoints", () => ({
  requestRecoveryEmail: vi.fn(),
  verifyRecoveryEmail: (...a: unknown[]) => verifyRecoveryEmail(...a),
}));
vi.mock("@/lib/wallet/linkFlow", () => ({
  runLinkFlow: (...a: unknown[]) => runLinkFlow(...a),
}));

import { useLinkWalletMutation, useUnlinkWallet } from "@/hooks/useWallets";
import { useVerifyRecoveryEmail } from "@/hooks/useRecoveryEmail";

const USER_KEY = ["user", "anvil"];

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(USER_KEY, { handle: "anvil" });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const userInvalidated = () => qc.getQueryState(USER_KEY)?.isInvalidated ?? false;
  return { qc, wrapper, userInvalidated };
}

describe("wallet mutations refresh the useUser cache", () => {
  it("useUnlinkWallet invalidates ['user', handle]", async () => {
    unlinkWallet.mockResolvedValue({ ok: true });
    const { wrapper, userInvalidated } = setup();
    const { result } = renderHook(() => useUnlinkWallet(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(5);
    });

    expect(userInvalidated()).toBe(true);
  });

  // Removing a wallet ends the claims that rest on it (server side).
  it("useUnlinkWallet refreshes the pages the member runs", async () => {
    unlinkWallet.mockResolvedValue({ ok: true });
    const { qc, wrapper } = setup();
    const key = ["me", "validator-pages", "claims"];
    qc.setQueryData(key, { items: [{ claim_role: "operator", page_id: 7 }], total: 1 });
    const { result } = renderHook(() => useUnlinkWallet(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(5);
    });

    expect(qc.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it("useLinkWalletMutation invalidates ['user', handle]", async () => {
    runLinkFlow.mockResolvedValue({ address: "0xabc", signature: "sig", walletType: "evm", extra: {} });
    linkWallet.mockResolvedValue({ chain_slug: "ethereum", chain_name: "Ethereum" });
    const { wrapper, userInvalidated } = setup();
    const { result } = renderHook(() => useLinkWalletMutation(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ chainSlug: "ethereum", chainType: "evm" });
    });

    expect(userInvalidated()).toBe(true);
  });

  // The member's wallets, and everything the server builds from them.
  const AFTER_A_WALLET_CHANGE = [
    ["me", "wallets"],
    ["user"],
    ["users"],
    ["onchain", "nft-picker"],
    ["onchain", "nft-selections"],
    ["collection-stances", "panel"],
  ];

  it.each([
    ["linking", AFTER_A_WALLET_CHANGE],
    ["removing", [...AFTER_A_WALLET_CHANGE, ["me", "validator-pages", "claims"]]],
  ])("%s a wallet marks each list stale, and each only once", async (change, expected) => {
    runLinkFlow.mockResolvedValue({ address: "0xabc", signature: "sig", walletType: "evm", extra: {} });
    linkWallet.mockResolvedValue({ chain_slug: "ethereum", chain_name: "Ethereum" });
    unlinkWallet.mockResolvedValue({ ok: true });
    const { qc, wrapper } = setup();
    const marked = vi.spyOn(qc, "invalidateQueries");
    const { result } = renderHook(() => ({ link: useLinkWalletMutation(), remove: useUnlinkWallet() }), { wrapper });

    await act(async () => {
      if (change === "linking") await result.current.link.mutateAsync({ chainSlug: "ethereum", chainType: "evm" });
      else await result.current.remove.mutateAsync(5);
    });

    const keys = marked.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
    expect(keys.sort()).toEqual(expected.map((key) => JSON.stringify(key)).sort());
  });

  it("useVerifyRecoveryEmail invalidates ['user', handle]", async () => {
    verifyRecoveryEmail.mockResolvedValue({ ok: true });
    const { wrapper, userInvalidated } = setup();
    const { result } = renderHook(() => useVerifyRecoveryEmail(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync("123456");
    });

    expect(userInvalidated()).toBe(true);
  });

  // The shared function itself is run in nft-window-keeps-its-list.test.tsx.
  it.each(["src/components/settings/WalletsSection.tsx", "src/components/claim/ClaimFlow.tsx"])(
    "the inline link flow in %s reads everything built from the wallets again",
    (file) => {
      const source = readFileSync(resolve(process.cwd(), file), "utf-8");
      expect(source).toMatch(
        /queryKey: MY_WALLETS_QUERY_KEY \}\);\s+refreshAfterWalletChange\(queryClient\);/,
      );
    },
  );
});
