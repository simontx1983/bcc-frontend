/**
 * Settings → Wallets, "Link new wallet", with the real wallet layer and a
 * faked Polkadot wallet: several accounts ask which one, and a wallet that
 * never answers gives the button back after 90 seconds. An answer that comes
 * later links nothing.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "7" } }, status: "authenticated" }) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
const h = vi.hoisted(() => ({ nonce: vi.fn(), linkWallet: vi.fn(), signRaw: vi.fn() }));
vi.mock("@/lib/api/auth-endpoints", () => ({
  getWalletNonce: (...a: unknown[]) => h.nonce(...a),
  linkWallet: (...a: unknown[]) => h.linkWallet(...a),
}));
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});
vi.mock("@/components/onchain/CollectionStancePanel", () => ({ CollectionStancePanel: () => null }));
vi.mock("@/hooks/useWallets", () => ({
  MY_WALLETS_QUERY_KEY: ["bcc", "me", "wallets"],
  useMyWallets: () => ({
    data: { items: [], recovery: { has_recovery_email: true, verified_wallet_count: 0 } },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useUnlinkWallet: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
}));

import { WalletsSection } from "@/components/settings/WalletsSection";

const ONE = "1FirstAccountAddressAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const TWO = "1SecondAccountAddressBBBBBBBBBBBBBBBBBBBBBBBBBB";

function installWallet(accounts: Array<{ address: string; name?: string }>) {
  (window as unknown as Record<string, unknown>)["injectedWeb3"] = {
    "polkadot-js": {
      enable: async () => ({ accounts: { get: async () => accounts }, signer: { signRaw: h.signRaw } }),
    },
  };
}
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  await wait(0);
}
const chain = (value: string) => fireEvent.change(screen.getByLabelText("Chain"), { target: { value } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  h.nonce.mockResolvedValue({ message: "Sign this", nonce: "n", expires_at: "" });
  h.signRaw.mockResolvedValue({ signature: "0xsig" });
  h.linkWallet.mockResolvedValue({ chain_slug: "polkadot", chain_name: "Polkadot" });
  installWallet([{ address: ONE, name: "Daily" }, { address: TWO, name: "Savings" }]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WalletsSection />
    </QueryClientProvider>,
  );
  chain("polkadot");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>)["injectedWeb3"];
});

describe("several accounts", () => {
  it("asks which one, links it, and starts over for the next", async () => {
    await press("Link wallet");
    expect(screen.getByRole("group", { name: "Your wallet has 2 accounts. Pick the one to link:" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Link wallet" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: /Daily/ }));
    expect(h.nonce).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("radio", { name: /Savings/ }));
    await press("Link this account");
    expect(h.nonce).toHaveBeenCalledWith({ chain_slug: "polkadot", wallet_address: TWO });
    expect(h.signRaw).toHaveBeenCalledWith(expect.objectContaining({ address: TWO }));
    expect(h.linkWallet).toHaveBeenCalledWith(expect.objectContaining({ wallet_address: TWO, wallet_type: "polkadot" }));
    expect(screen.getByText("Linked Polkadot wallet.")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("button", { name: "Link wallet" })).toBeEnabled();
  });

  it("another chain: the list goes", async () => {
    await press("Link wallet");
    chain("ethereum");
    expect(screen.queryByRole("radio")).toBeNull();
    chain("polkadot");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("button", { name: "Link wallet" })).toBeEnabled();
  });

  it("one account: no list, one press", async () => {
    installWallet([{ address: ONE }]);
    await press("Link wallet");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(h.linkWallet).toHaveBeenCalledWith(expect.objectContaining({ wallet_address: ONE }));
  });
});

describe("a wallet that never answers", () => {
  it("gives the button back after 90 seconds; a late answer links nothing", async () => {
    installWallet([{ address: ONE }]);
    let answer: (v: { signature: string }) => void = () => undefined;
    h.signRaw.mockReturnValueOnce(new Promise((r) => (answer = r)));
    await press("Link wallet");
    expect(screen.getByRole("button", { name: "Waiting for wallet…" })).toBeDisabled();
    await wait(90_000);
    expect(screen.getByRole("alert")).toHaveTextContent("Your wallet didn't respond. Check its window, then try again.");
    expect(screen.getByRole("button", { name: "Link wallet" })).toBeEnabled();
    answer({ signature: "0xlate" });
    await wait(0);
    expect(h.linkWallet).not.toHaveBeenCalled();
  });
});
