/**
 * The settings "link a wallet" chain picker and GET /chains: the same
 * narrowing, and the same fallback, as the sign-in picker
 * (components/auth/wallet-chains-server-list.test.tsx). The real
 * WalletsSection and hooks; the endpoint and the wallet-link machinery are
 * stubbed (the seams wallets-link-form-reduced-motion.test.tsx uses).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as DispatchModule from "@/lib/wallet/dispatch";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
const h = vi.hoisted(() => ({ getChains: vi.fn(), connectWallet: vi.fn(), signLinkChallenge: vi.fn(), linkWallet: vi.fn() }));
vi.mock("@/lib/api/auth-endpoints", () => ({ linkWallet: (...a: unknown[]) => h.linkWallet(...a) }));
vi.mock("@/lib/api/chains-endpoints", () => ({ getChains: (...a: unknown[]) => h.getChains(...a) }));
vi.mock("@/lib/wallet/linkFlow", () => ({
  signLinkChallenge: (...a: unknown[]) => h.signLinkChallenge(...a),
  humanizeLinkError: () => "Wallet unavailable.",
}));
vi.mock("@/lib/wallet/dispatch", async (importActual) => ({
  ...(await importActual<typeof DispatchModule>()),
  connectWallet: (...a: unknown[]) => h.connectWallet(...a),
}));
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
vi.mock("@/hooks/useRecoveryEmail", () => ({
  useRequestRecoveryEmail: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }),
  useVerifyRecoveryEmail: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }),
}));

import { WalletsSection } from "@/components/settings/WalletsSection";
import { CHAINS_QUERY_KEY } from "@/hooks/useChains";
import { BccApiError } from "@/lib/api/types";
import { WALLET_CHAIN_CATALOG } from "@/lib/wallet/chain-catalog";

const ALL = WALLET_CHAIN_CATALOG.map((c) => c.slug);
const record = (slug: string) => ({
  id: 1, slug, name: slug, chain_type: "evm", chain_id_hex: null, explorer_url: null, native_token: null, icon_url: null,
});

let client: QueryClient;
function renderSection() {
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <WalletsSection />
    </QueryClientProvider>,
  );
}
const select = () => screen.getByRole("combobox", { name: "Chain" }) as HTMLSelectElement;
const offered = () => Array.from(select().querySelectorAll("option")).map((o) => o.value);
const settled = () => waitFor(() => expect(client.getQueryState(CHAINS_QUERY_KEY)?.fetchStatus).toBe("idle"));

beforeAll(() => {
  // jsdom has no matchMedia; the section reads prefers-reduced-motion.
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
});

beforeEach(() => {
  vi.clearAllMocks();
  h.connectWallet.mockResolvedValue({ address: "0xabc", chainId: "", source: "" });
  h.signLinkChallenge.mockResolvedValue({ address: "0xabc", signature: "sig", walletType: "metamask", extra: {} });
  h.linkWallet.mockResolvedValue({ chain_slug: "ethereum", chain_name: "Ethereum" });
});
afterEach(cleanup);

describe("WalletsSection — the link form's chain list and GET /chains", () => {
  it("pending: the whole signing catalog", () => {
    h.getChains.mockReturnValue(new Promise(() => {}));
    renderSection();
    expect(offered()).toEqual(ALL);
  });

  it("answered: a chain the server did not enable is not offered, and none is added", async () => {
    h.getChains.mockResolvedValue([...ALL.filter((s) => s !== "optimism").map(record), record("near")]);
    renderSection();
    await waitFor(() => expect(offered()).not.toContain("optimism"));
    expect(offered()).toEqual(ALL.filter((s) => s !== "optimism"));
  });

  it("a 429 leaves the whole catalog", async () => {
    h.getChains.mockRejectedValue(new BccApiError("bcc_rate_limited", "Too many requests.", 429, null));
    renderSection();
    await settled();
    expect(client.getQueryState(CHAINS_QUERY_KEY)?.status).toBe("error");
    expect(offered()).toEqual(ALL);
  });

  it("a chain turned off after it was picked is not linked: the first option is used", async () => {
    h.getChains.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(ALL.filter((s) => s !== "polygon").map(record)), 20)));
    renderSection();
    fireEvent.change(select(), { target: { value: "polygon" } });
    expect(select().value).toBe("polygon");
    await waitFor(() => expect(offered()).not.toContain("polygon"));
    expect(select().value).toBe("ethereum");
    fireEvent.click(screen.getByRole("button", { name: /^link/i }));
    await waitFor(() => expect(h.linkWallet).toHaveBeenCalledTimes(1));
    expect(h.connectWallet.mock.calls).toEqual([["ethereum", "evm"]]);
    expect(h.signLinkChallenge.mock.calls).toEqual([["ethereum", "evm", expect.objectContaining({ address: "0xabc" })]]);
  });
});
