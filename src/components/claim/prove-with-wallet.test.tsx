/**
 * The owner of a page that BCC linked, or that was proven with the node key,
 * adds the proof with the validator's own wallet. The steps are the claim
 * steps; the words and what counts as success are not.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type * as KeplrModule from "@/lib/wallet/keplr";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { handle: "sam" } }, status: "authenticated" }) }));

const connectKeplr = vi.fn();
const signKeplrChallenge = vi.fn();
vi.mock("@/lib/wallet/keplr", async (importActual) => {
  const actual = await importActual<typeof KeplrModule>();
  return {
    ...actual,
    isCosmosChain: () => true,
    connectKeplr: (...a: unknown[]) => connectKeplr(...a),
    signKeplrChallenge: (...a: unknown[]) => signKeplrChallenge(...a),
  };
});

const getWalletNonce = vi.fn();
const linkWallet = vi.fn();
vi.mock("@/lib/api/auth-endpoints", () => ({
  getWalletNonce: (...a: unknown[]) => getWalletNonce(...a),
  linkWallet: (...a: unknown[]) => linkWallet(...a),
}));

const getMyWallets = vi.fn();
vi.mock("@/lib/api/wallets-endpoints", () => ({
  getMyWallets: (...a: unknown[]) => getMyWallets(...a),
}));

const claimPage = vi.fn();
vi.mock("@/lib/api/pages-endpoints", () => ({
  claimPage: (...a: unknown[]) => claimPage(...a),
}));

const capture = vi.fn();
vi.mock("@/lib/analytics/posthog", async (importActual) => ({
  ...(await importActual<Record<string, unknown>>()),
  captureAnalyticsEvent: (...a: unknown[]) => capture(...a),
}));

import { ProveWalletCallout } from "@/components/claim/ProveWalletCallout";
import { BccApiError } from "@/lib/api/types";

const ADDRESS = "cosmos1operatoraddressxyz";
const TARGET = { entity_type: "validator" as const, entity_id: 42, chain_slug: "cosmos" };

beforeAll(() => {
  if (typeof window.matchMedia !== "function") {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: () => undefined, removeListener: () => undefined,
        addEventListener: () => undefined, removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
  }
});

beforeEach(() => {
  for (const m of [connectKeplr, signKeplrChallenge, getWalletNonce, linkWallet, getMyWallets, claimPage, capture, refresh]) {
    m.mockReset();
  }
  connectKeplr.mockResolvedValue({ address: ADDRESS, chainId: "cosmoshub-4", chainSlug: "cosmos" });
  getWalletNonce.mockResolvedValue({ message: "Sign this: nonce-123", nonce: "nonce-123", expires_at: "" });
  signKeplrChallenge.mockResolvedValue({ signature: "c2lnbmF0dXJl", pubKey: "cHViS2V5" });
  linkWallet.mockResolvedValue({ wallet_link_id: 9, chain_slug: "cosmos", chain_name: "Cosmos Hub", address: ADDRESS });
  getMyWallets.mockResolvedValue({ items: [] });
  claimPage.mockResolvedValue({ status: "verified" });
});
afterEach(cleanup);

function show(kind: "staff" | "node_key" = "staff", chain = "cosmos") {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProveWalletCallout pageId={7} pageName="Atlas Validator" target={{ ...TARGET, chain_slug: chain }} kind={kind} />
    </QueryClientProvider>,
  );
}
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const dialog = () => screen.getByRole("dialog", { name: "Prove this page with your wallet" });

async function sign() {
  show();
  press("PROVE WITH WALLET →");
  press("CONTINUE →");
  fireEvent.click(await screen.findByRole("button", { name: "SIGN MESSAGE" }));
}

describe("the box on the owner's own page", () => {
  it.each([
    ["staff" as const, "BCC linked this page to your account. Prove it with the validator's own wallet, and the badge changes to \"Wallet Verified\"."],
    ["node_key" as const, "You proved this page with the validator's node key. Prove it with the validator's own wallet as well, and the badge changes to \"Wallet Verified\"."],
  ])("%s: says how the page is proven now and what a wallet changes", (kind, sentence) => {
    show(kind);
    expect(screen.getByText(sentence)).toBeInTheDocument();
    expect(screen.getByText("ONLY YOU SEE THIS")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("isn't there on a network without a wallet of ours", () => {
    show("staff", "no-such-chain");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("ONLY YOU SEE THIS")).toBeNull();
  });
});

describe("proving with the wallet", () => {
  it("asks for the wallet and doesn't talk about claiming", () => {
    show();
    press("PROVE WITH WALLET →");
    expect(within(dialog()).getByRole("heading", { name: "Do you hold the wallet of Atlas Validator?" })).toHaveFocus();
    expect(dialog()).toHaveTextContent("the badge on the page changes to \"Wallet Verified\"");
    expect(dialog()).toHaveTextContent("Your member account @sam runs the page as before.");
    expect(dialog()).not.toHaveTextContent(/claim/i);
  });

  it("a matching wallet: says what changed, and the page is read again on closing", async () => {
    await sign();
    const heading = await screen.findByRole("heading", { name: "Atlas Validator is proven with your wallet." });
    // The focus moves just after the words appear.
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByRole("status")).toHaveTextContent(
      'The badge on the page now says "Wallet Verified". Keep this wallet on your account: the page depends on it now.',
    );
    expect(claimPage).toHaveBeenCalledWith({ id: 7, entity_type: "validator", entity_id: 42 });
    expect(dialog()).not.toHaveTextContent(/claim/i);
    expect(refresh).not.toHaveBeenCalled();
    press("BACK TO THE PAGE");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  // Not an error for the server: the page stays as it was.
  it("a wallet that doesn't match: says so, and offers another wallet", async () => {
    claimPage.mockResolvedValue({ status: "already_verified" });
    await sign();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This wallet doesn't match the validator's operator address, so the badge stays as it is. Switch to the validator's own wallet, then connect again.",
    );
    expect(screen.queryByText(/is proven with your wallet/)).toBeNull();
    const again = screen.getByRole("button", { name: "USE A DIFFERENT WALLET" });
    await waitFor(() => expect(again).toHaveFocus());
    connectKeplr.mockResolvedValue({ address: "cosmos1other", chainId: "cosmoshub-4", chainSlug: "cosmos" });
    claimPage.mockResolvedValue({ status: "verified" });
    fireEvent.click(again);
    fireEvent.click(await screen.findByRole("button", { name: "SIGN MESSAGE" }));
    expect(await screen.findByText("Atlas Validator is proven with your wallet.")).toBeInTheDocument();
  });

  it("a server that can't answer now: try again", async () => {
    claimPage.mockRejectedValueOnce(new BccApiError("bcc_rate_limited", "raw", 429, null));
    await sign();
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts");
    expect(screen.queryByText(/raw/)).toBeNull();
  });

  it("isn't counted as a claim", async () => {
    await sign();
    await screen.findByText("Atlas Validator is proven with your wallet.");
    expect(capture).not.toHaveBeenCalled();
  });
});
