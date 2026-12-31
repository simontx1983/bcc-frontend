/**
 * The wallet chain picker and GET /chains (contract §4).
 *
 * The picker is the client's signing catalog NARROWED by the server's
 * enabled list, and sign-in must never depend on that list: while it
 * loads, and when it errors, is slow or answers 429, the whole catalog is
 * offered and sign-in works. A chain the server did not enable is not
 * offered; one it enables that this client cannot sign for never appears.
 *
 * The real WalletAuthButton and the real hooks; only the endpoint, the
 * wallet and the network seams are mocked (as wallet-initial-chain.test.tsx).
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as DispatchModule from "@/lib/wallet/dispatch";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({
  getChains: vi.fn(),
  nonce: vi.fn(),
  signIn: vi.fn(),
  connect: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("@/lib/api/chains-endpoints", () => ({ getChains: (...a: unknown[]) => h.getChains(...a) }));
vi.mock("@/lib/api/auth-endpoints", () => ({
  getPublicWalletNonce: (...a: unknown[]) => h.nonce(...a),
  walletSignup: vi.fn(),
}));
vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => h.signIn(...a) }));
vi.mock("@/lib/wallet/dispatch", async (importActual) => ({
  ...(await importActual<typeof DispatchModule>()),
  connectWallet: (...a: unknown[]) => h.connect(...a),
  signWalletChallenge: (...a: unknown[]) => h.sign(...a),
}));

const { WalletAuthButton } = await import("@/components/auth/WalletAuthButton");
const { BccApiError } = await import("@/lib/api/types");
const { WALLET_CHAIN_CATALOG } = await import("@/lib/wallet/chain-catalog");
const { CHAINS_QUERY_KEY } = await import("@/hooks/useChains");

const ALL = WALLET_CHAIN_CATALOG.map((c) => c.slug);
const record = (slug: string, chain_type = "evm") => ({
  id: 1,
  slug,
  name: slug,
  chain_type,
  chain_id_hex: null,
  explorer_url: null,
  native_token: null,
  icon_url: null,
});

let client: QueryClient;
function renderButton(props: Partial<React.ComponentProps<typeof WalletAuthButton>> = {}) {
  client = new QueryClient({
    // No backoff: the hook's one retry runs at once.
    defaultOptions: { queries: { retryDelay: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <WalletAuthButton mode="login" onSuccess={() => {}} {...props} />
    </QueryClientProvider>,
  );
}
const select = () => screen.getByLabelText("Wallet chain") as HTMLSelectElement;
const offered = () => Array.from(select().querySelectorAll("option")).map((o) => o.value);
const settled = () => waitFor(() => expect(client.getQueryState(CHAINS_QUERY_KEY)?.fetchStatus).toBe("idle"));

beforeEach(() => {
  vi.clearAllMocks();
  h.connect.mockResolvedValue({ address: "0xabc", chainId: "" });
  h.nonce.mockResolvedValue({ message: "nonce-1", nonce: "n", expires_at: "" });
  h.sign.mockResolvedValue({ signature: "sig-1", extra: {} });
  h.signIn.mockResolvedValue({ ok: false, error: "bcc_wallet_not_linked" });
});
afterEach(cleanup);

describe("WalletAuthButton — the chain list and GET /chains", () => {
  it("while the server list is pending, the whole signing catalog is offered", () => {
    h.getChains.mockReturnValue(new Promise(() => {}));
    renderButton();
    expect(offered()).toEqual(ALL);
  });

  it("once the server answers, a chain it did not enable is not offered", async () => {
    h.getChains.mockResolvedValue(ALL.filter((s) => s !== "bsc").map((s) => record(s)));
    renderButton();
    await waitFor(() => expect(offered()).not.toContain("bsc"));
    expect(offered()).toEqual(ALL.filter((s) => s !== "bsc"));
  });

  it("a chain the server enables but this client cannot sign for is never offered", async () => {
    h.getChains.mockResolvedValue([...ALL.map((s) => record(s)), record("near", "near"), record("bitcoin", "utxo")]);
    renderButton();
    await settled();
    expect(offered()).toEqual(ALL);
    expect(offered()).not.toContain("near");
    expect(offered()).not.toContain("bitcoin");
  });

  it("the labels stay local: the server's name changes nothing", async () => {
    h.getChains.mockResolvedValue(ALL.map((s) => ({ ...record(s), name: "SERVER NAME" })));
    renderButton();
    await settled();
    expect(within(select()).getByRole("option", { name: "Cosmos Hub" })).toBeInTheDocument();
    expect(within(select()).queryByText("SERVER NAME")).toBeNull();
  });

  it("a 429 leaves the whole catalog, and sign-in still connects on the default chain", async () => {
    h.getChains.mockRejectedValue(new BccApiError("bcc_rate_limited", "Too many requests.", 429, null));
    renderButton();
    await settled();
    expect(client.getQueryState(CHAINS_QUERY_KEY)?.status).toBe("error");
    expect(offered()).toEqual(ALL);

    fireEvent.click(screen.getByRole("button", { name: "Sign in with wallet" }));
    await waitFor(() => expect(h.connect).toHaveBeenCalledTimes(1));
    expect(h.connect).toHaveBeenCalledWith("ethereum", expect.anything());
  });

  it("a network failure leaves the whole catalog too", async () => {
    h.getChains.mockRejectedValue(new TypeError("Failed to fetch"));
    renderButton();
    await settled();
    expect(offered()).toEqual(ALL);
  });

  it("an empty answer leaves the whole catalog", async () => {
    h.getChains.mockResolvedValue([]);
    renderButton();
    await settled();
    expect(offered()).toEqual(ALL);
  });

  it("a chain the server turns off after it was picked is not signed for", async () => {
    h.getChains.mockResolvedValue(ALL.filter((s) => s !== "base").map((s) => record(s)));
    renderButton({ initialChainSlug: "base" });
    await waitFor(() => expect(offered()).not.toContain("base"));
    expect(select().value).toBe("ethereum");

    fireEvent.click(screen.getByRole("button", { name: "Sign in with wallet" }));
    await waitFor(() => expect(h.connect).toHaveBeenCalledTimes(1));
    expect(h.connect).toHaveBeenCalledWith("ethereum", expect.anything());
  });

  it("group names have no style of their own, like the same list in Settings", () => {
    h.getChains.mockReturnValue(new Promise(() => {}));
    renderButton();
    const groups = Array.from(select().querySelectorAll("optgroup"));
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups) {
      expect(group.label).not.toBe("");
      expect(group.hasAttribute("style")).toBe(false);
      expect(group.hasAttribute("class")).toBe(false);
    }
  });

  it("THORChain signs as Cosmos whatever the server's chain_type says", async () => {
    h.getChains.mockResolvedValue(ALL.map((s) => record(s, s === "thorchain" ? "thorchain" : "evm")));
    renderButton();
    await settled();
    fireEvent.change(select(), { target: { value: "thorchain" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in with wallet" }));
    await waitFor(() => expect(h.connect).toHaveBeenCalledTimes(1));
    expect(h.connect).toHaveBeenCalledWith("thorchain", "cosmos");
  });
});
