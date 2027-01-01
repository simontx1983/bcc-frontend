/**
 * F-263 (M23) — a wallet sign-up that sent an email points at it when the
 * refusal may be about it, on /signup and in /login's prompt alike.
 *
 * `bcc_invalid_request` is the server refusing the address (its is_email is
 * stricter than the browser's type="email") or an expired signature request;
 * `bcc_conflict` is the email or the handle being taken. The code alone
 * doesn't say which, so the copy names the email without blaming it.
 *
 * The real component; only the wallet and the network are mocked.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as DispatchModule from "@/lib/wallet/dispatch";

// About the sign-up's answers, not GET /chains: the picker gets the whole
// signing catalog.
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const h = vi.hoisted(() => ({
  nonce: vi.fn(),
  walletSignup: vi.fn(),
  signIn: vi.fn(),
  connect: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("@/lib/api/auth-endpoints", () => ({
  getPublicWalletNonce: (...a: unknown[]) => h.nonce(...a),
  walletSignup: (...a: unknown[]) => h.walletSignup(...a),
}));
vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => h.signIn(...a) }));
vi.mock("@/lib/wallet/dispatch", async (importActual) => ({
  ...(await importActual<typeof DispatchModule>()),
  connectWallet: (...a: unknown[]) => h.connect(...a),
  signWalletChallenge: (...a: unknown[]) => h.sign(...a),
}));

const { WalletAuthButton } = await import("@/components/auth/WalletAuthButton");
const { BccApiError } = await import("@/lib/api/types");

const REFUSED = "Sign-up didn't go through. Try again. If it happens again, check the email above.";

beforeEach(() => {
  vi.clearAllMocks();
  h.connect.mockResolvedValue({ address: "0xabc", chainId: "" });
  h.nonce.mockResolvedValue({ message: "nonce-1", nonce: "n", expires_at: "" });
  h.sign.mockResolvedValue({ signature: "sig-1", extra: {} });
  h.walletSignup.mockRejectedValue(new BccApiError("bcc_invalid_request", "RAW SERVER TEXT", 400, null));
  h.signIn.mockResolvedValue({ ok: true, error: null });
});
afterEach(cleanup);

describe("WalletAuthButton — a refused sign-up that sent an email", () => {
  it("with an email sent: the line points at the email, never the server's words", async () => {
    render(<WalletAuthButton mode="signup" confirmAgreement={() => true} handle="jo-welds" email="jo@example.c" onSuccess={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with wallet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(REFUSED);
    expect(document.body.textContent).not.toContain("RAW SERVER TEXT");
    expect(screen.queryByText("Account created — sign in")).toBeNull();
  });

  it("control: with no email sent, the same code keeps its general line", async () => {
    render(<WalletAuthButton mode="signup" confirmAgreement={() => true} handle="jo-welds" onSuccess={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with wallet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wallet request was malformed. Try again.");
  });

  it("the signature request is refused, before any email is sent: the general line", async () => {
    h.nonce.mockRejectedValue(new BccApiError("bcc_invalid_request", "x", 400, null));
    render(<WalletAuthButton mode="signup" confirmAgreement={() => true} handle="jo-welds" email="jo@example.com" onSuccess={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with wallet" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Wallet request was malformed. Try again.");
    expect(h.walletSignup).not.toHaveBeenCalled();
  });

  it("a taken email or handle: with an email sent, the line names both", async () => {
    h.walletSignup.mockRejectedValue(new BccApiError("bcc_conflict", "x", 409, null));
    render(<WalletAuthButton mode="signup" confirmAgreement={() => true} handle="jo-welds" email="jo@example.com" onSuccess={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with wallet" }));
    expect((await screen.findByRole("alert")).textContent).toBe("That handle or email is already taken.");
  });

  it("control: with no email sent, a conflict can only be the handle", async () => {
    h.walletSignup.mockRejectedValue(new BccApiError("bcc_conflict", "x", 409, null));
    render(<WalletAuthButton mode="signup" confirmAgreement={() => true} handle="jo-welds" onSuccess={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with wallet" }));
    expect((await screen.findByRole("alert")).textContent).toBe("That handle is already taken.");
  });

  it("control: another refusal with an email sent keeps its own line", async () => {
    h.walletSignup.mockRejectedValue(new BccApiError("bcc_handle_reserved", "x", 422, null));
    render(<WalletAuthButton mode="signup" confirmAgreement={() => true} handle="jo-welds" email="jo@example.com" onSuccess={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign up with wallet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That handle is reserved.");
  });
});
