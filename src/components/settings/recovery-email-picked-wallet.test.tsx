/**
 * The wallet picked under "Sign with" is the one that signs. If the wallet
 * app is on another account, the form says so and nothing reaches the
 * server.
 *
 * The form, its hook and the signing step are real here; only the wallet
 * app and the server are stand-ins. (Polkadot's written forms:
 * lib/wallet/confirm-polkadot-key.test.ts, which needs Node.)
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LinkedWallet } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({
  connect: vi.fn(),
  sign: vi.fn(),
  nonce: vi.fn(),
  request: vi.fn(),
}));
vi.mock("@/lib/wallet/dispatch", async (original) => ({
  ...(await original<object>()),
  connectWallet: (...a: unknown[]) => h.connect(...a),
  signWalletChallenge: (...a: unknown[]) => h.sign(...a),
}));
vi.mock("@/lib/api/auth-endpoints", () => ({ getWalletNonce: h.nonce, linkWallet: vi.fn() }));
vi.mock("@/lib/api/account-endpoints", () => ({
  requestRecoveryEmail: h.request,
  verifyRecoveryEmail: vi.fn(),
}));
vi.mock("@/lib/api/wallets-endpoints", () => ({ getMyWallets: vi.fn(), unlinkWallet: vi.fn() }));
vi.mock("@/lib/auth/session-update", () => ({ updateSessionBearer: vi.fn() }));

const { RecoveryEmailForm } = await import("@/components/settings/RecoveryEmail");

const wallet = (id: number, chain_slug: string, chain_type: string, wallet_address: string) =>
  ({ id, chain_slug, chain_type, chain_name: "", wallet_address, verified: true }) as unknown as LinkedWallet;

const ETH_A = wallet(1, "ethereum", "evm", "0xaaaa00000000000000000000000000000000aaaa");
const ETH_B = wallet(2, "ethereum", "evm", "0xbbbb00000000000000000000000000000000bbbb");
const COSMOS = wallet(3, "cosmos", "cosmos", "cosmos1ownaddress");
const SOLANA = wallet(4, "solana", "solana", "So1anaOwnAddress");
const DOT = wallet(5, "polkadot", "polkadot", "1OwnStoredForm");

beforeEach(() => {
  vi.clearAllMocks();
  h.nonce.mockResolvedValue({ message: "sign me" });
  h.sign.mockResolvedValue({ signature: "sig", extra: {} });
  h.request.mockResolvedValue({ ok: true, email_masked: "m***@example.com", expires_in: 900 });
});
afterEach(cleanup);

/** Fill in the form and send it; `pick` is the wallet chosen in the list. */
function send(wallets: LinkedWallet[], pick?: LinkedWallet) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RecoveryEmailForm verifiedWallets={wallets} />
    </QueryClientProvider>,
  );
  if (pick !== undefined) {
    fireEvent.change(screen.getByLabelText("Sign with"), { target: { value: String(pick.id) } });
  }
  fireEvent.change(screen.getByLabelText("Recovery email"), { target: { value: "me@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Send code" }));
}

const sentFor = (address: string, chain_slug: string) => ({
  wallet_address: address,
  chain_slug,
  signature: "sig",
  email: "me@example.com",
});

async function expectSignedBy(w: LinkedWallet, address = w.wallet_address) {
  await waitFor(() => expect(h.request).toHaveBeenCalledTimes(1));
  expect(h.request).toHaveBeenCalledWith(expect.objectContaining(sentFor(address, w.chain_slug)));
  // The recovery route takes the ordinary challenge: no purpose.
  expect(h.nonce).toHaveBeenCalledWith({ chain_slug: w.chain_slug, wallet_address: address });
  expect(h.sign).toHaveBeenCalledWith(
    w.chain_slug,
    w.chain_type,
    expect.objectContaining({ address }),
    "sign me",
  );
}

async function expectWrongAccount(sentence: string) {
  expect(await screen.findByRole("alert")).toHaveTextContent(sentence);
  expect(h.nonce).not.toHaveBeenCalled();
  expect(h.sign).not.toHaveBeenCalled();
  expect(h.request).not.toHaveBeenCalled();
}

const switchTo = (short: string) =>
  `Your wallet is on a different account. Switch it to ${short} and try again.`;

describe("one wallet in the list", () => {
  it("signs when the wallet app is on it", async () => {
    h.connect.mockResolvedValue({ address: ETH_A.wallet_address });
    send([ETH_A]);
    await expectSignedBy(ETH_A);
  });

  it("another account: the sentence, and nothing is sent", async () => {
    h.connect.mockResolvedValue({ address: ETH_B.wallet_address });
    send([ETH_A]);
    await expectWrongAccount(switchTo("0xaaaa…aaaa"));
  });

  it("after switching the wallet, the same button works", async () => {
    h.connect.mockResolvedValueOnce({ address: ETH_B.wallet_address });
    send([ETH_A]);
    await screen.findByRole("alert");
    h.connect.mockResolvedValue({ address: ETH_A.wallet_address });
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    await expectSignedBy(ETH_A);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("two wallets of the same network", () => {
  it.each([
    ["first", ETH_A],
    ["second", ETH_B],
  ])("the %s one is picked and signs", async (_label, picked) => {
    h.connect.mockResolvedValue({ address: picked.wallet_address });
    send([ETH_A, ETH_B], picked);
    await expectSignedBy(picked);
  });

  it("the other one of the two is not accepted in its place", async () => {
    h.connect.mockResolvedValue({ address: ETH_A.wallet_address });
    send([ETH_A, ETH_B], ETH_B);
    await expectWrongAccount(switchTo("0xbbbb…bbbb"));
  });
});

describe("wallets of two networks", () => {
  it.each([
    ["Cosmos", COSMOS],
    ["Solana", SOLANA],
  ])("%s is picked: that network's wallet is asked, and signs", async (_label, picked) => {
    h.connect.mockResolvedValue({ address: picked.wallet_address });
    send([ETH_A, picked], picked);
    await expectSignedBy(picked);
    expect(h.connect).toHaveBeenCalledTimes(1);
    expect(h.connect).toHaveBeenCalledWith(picked.chain_slug, picked.chain_type);
  });

  it("another account on the picked network: the sentence, and nothing is sent", async () => {
    h.connect.mockResolvedValue({ address: "cosmos1someoneelse" });
    send([ETH_A, COSMOS], COSMOS);
    await expectWrongAccount(switchTo("cosmos…ress"));
  });
});

describe("a wallet that shows several accounts", () => {
  it("the picked one signs, although it isn't the first", async () => {
    h.connect.mockResolvedValue({
      address: "1Other",
      accounts: [{ address: "1Other", name: null }, { address: DOT.wallet_address, name: null }],
    });
    send([DOT]);
    await expectSignedBy(DOT);
  });
});
