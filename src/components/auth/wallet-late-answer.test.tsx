/**
 * Wallet sign-in and sign-up with the real wallet layer and a faked wallet:
 * a wallet that never answers gives the button back after 90 seconds, and an
 * answer that comes later, or after the page was left, signs nobody in and
 * creates no account. A Polkadot wallet with several accounts asks which one.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
const h = vi.hoisted(() => ({ nonce: vi.fn(), walletSignup: vi.fn(), signIn: vi.fn(), signRaw: vi.fn() }));
vi.mock("@/lib/api/auth-endpoints", () => ({
  getPublicWalletNonce: (...a: unknown[]) => h.nonce(...a),
  walletSignup: (...a: unknown[]) => h.walletSignup(...a),
}));
vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => h.signIn(...a) }));

import { WalletAuthButton } from "@/components/auth/WalletAuthButton";

const ONE = "1FirstAccountAddressAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const TWO = "1SecondAccountAddressBBBBBBBBBBBBBBBBBBBBBBBBBB";
const onSuccess = vi.fn();
const onStart = vi.fn();

function installWallet(accounts: Array<{ address: string; name?: string }>) {
  (window as unknown as Record<string, unknown>)["injectedWeb3"] = {
    "polkadot-js": {
      enable: async () => ({ accounts: { get: async () => accounts }, signer: { signRaw: h.signRaw } }),
    },
  };
}
const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
}
function show(mode: "login" | "signup") {
  return render(
    <WalletAuthButton mode={mode} confirmAgreement={() => true} handle="jo-welds" initialChainSlug="polkadot" onStart={onStart} onSuccess={onSuccess} />,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  h.nonce.mockResolvedValue({ message: "Sign this", nonce: "n", expires_at: "" });
  h.signRaw.mockResolvedValue({ signature: "0xsig" });
  h.walletSignup.mockResolvedValue({ ok: true });
  h.signIn.mockResolvedValue({ ok: true, error: null });
  installWallet([{ address: ONE }]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>)["injectedWeb3"];
});

/** The wallet keeps the signature request open; the test answers it later. */
function openRequest() {
  let answer: (v: { signature: string }) => void = () => undefined;
  h.signRaw.mockReturnValueOnce(new Promise((r) => (answer = r)));
  return () => answer({ signature: "0xlate" });
}

describe("a wallet that never answers", () => {
  it.each([
    ["login", "Sign in with wallet"],
    ["signup", "Sign up with wallet"],
  ] as const)("%s: the button comes back after 90 seconds; a late answer does nothing", async (mode, button) => {
    const answerLate = openRequest();
    show(mode);
    await press(button);
    expect(screen.getByRole("button", { name: "Waiting for wallet…" })).toBeDisabled();
    await wait(90_000);
    expect(screen.getByRole("alert")).toHaveTextContent("Your wallet didn't respond. Check its window, then try again.");
    expect(screen.getByRole("button", { name: button })).toBeEnabled();

    answerLate();
    await flush();
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.walletSignup).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("at a sign-up's second signature: the account stays created, only signing in is left", async () => {
    h.signRaw.mockResolvedValueOnce({ signature: "0xfirst" });
    const answerLate = openRequest();
    show("signup");
    await press("Sign up with wallet");
    await wait(90_000);
    expect(screen.getByText("Account created — sign in")).toBeInTheDocument();
    answerLate();
    await flush();
    expect(h.walletSignup).toHaveBeenCalledTimes(1);
    expect(h.signIn).not.toHaveBeenCalled();
  });
});

describe("the page was left while the wallet was still asking", () => {
  it.each(["login", "signup"] as const)("%s: approving afterwards does nothing", async (mode) => {
    const answerLate = openRequest();
    const { unmount } = show(mode);
    await press(mode === "login" ? "Sign in with wallet" : "Sign up with wallet");
    unmount();
    answerLate();
    await flush();
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.walletSignup).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("while it asks for the connection: nothing further is asked", async () => {
    let connect: () => void = () => undefined;
    const connecting = new Promise<void>((r) => (connect = r));
    (window as unknown as Record<string, unknown>)["injectedWeb3"] = {
      "polkadot-js": {
        enable: async () => {
          await connecting;
          return { accounts: { get: async () => [{ address: ONE }] }, signer: { signRaw: h.signRaw } };
        },
      },
    };
    const { unmount } = show("login");
    await press("Sign in with wallet");
    unmount();
    connect();
    await flush();
    expect(h.nonce).not.toHaveBeenCalled();
    expect(h.signRaw).not.toHaveBeenCalled();
  });

  it("while the account is being created: no second signature is asked", async () => {
    let created: (v: { ok: true }) => void = () => undefined;
    h.walletSignup.mockReturnValueOnce(new Promise((r) => (created = r)));
    const { unmount } = show("signup");
    await press("Sign up with wallet");
    expect(h.walletSignup).toHaveBeenCalledTimes(1);
    unmount();
    created({ ok: true });
    await flush();
    expect(h.signRaw).toHaveBeenCalledTimes(1);
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("at a sign-up's second signature: nobody is signed in", async () => {
    h.signRaw.mockResolvedValueOnce({ signature: "0xfirst" });
    const answerLate = openRequest();
    const { unmount } = show("signup");
    await press("Sign up with wallet");
    expect(h.walletSignup).toHaveBeenCalledTimes(1);
    unmount();
    answerLate();
    await flush();
    expect(h.signIn).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe("a Polkadot wallet with several accounts", () => {
  beforeEach(() => installWallet([{ address: ONE, name: "Daily" }, { address: TWO, name: "Savings" }]));

  it("sign-in: asks which one, then signs in with it", async () => {
    show("login");
    await press("Sign in with wallet");
    expect(screen.getByRole("group", { name: "Your wallet has 2 accounts. Pick the one to sign in with:" })).toBeInTheDocument();
    expect(h.nonce).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: /Daily/ }));

    fireEvent.click(screen.getByRole("radio", { name: /Savings/ }));
    await press("Sign in with this account");
    expect(h.nonce).toHaveBeenCalledWith({ chain_slug: "polkadot", wallet_address: TWO });
    expect(h.signRaw).toHaveBeenCalledWith(expect.objectContaining({ address: TWO }));
    expect(h.signIn).toHaveBeenCalledWith("wallet", expect.objectContaining({ wallet_address: TWO }));
    expect(onSuccess).toHaveBeenCalledTimes(1);
    // The second press goes on with the same start, so it isn't counted as one.
    expect(onStart.mock.calls).toEqual([[false], [true]]);
  });

  it("sign-up: the picked account is created and signed in with", async () => {
    show("signup");
    await press("Sign up with wallet");
    fireEvent.click(screen.getByRole("radio", { name: /Savings/ }));
    expect(screen.getByRole("group", { name: "Your wallet has 2 accounts. Pick the one to sign up with:" })).toBeInTheDocument();
    await press("Sign up with this account");
    expect(h.walletSignup).toHaveBeenCalledWith(expect.objectContaining({ wallet_address: TWO }));
    expect(h.signIn).toHaveBeenCalledWith("wallet", expect.objectContaining({ wallet_address: TWO }));
  });

  it("an account nobody linked: the list stays, so another one can be tried", async () => {
    h.signIn.mockResolvedValueOnce({ ok: false, error: "bcc_wallet_not_linked" });
    show("login");
    await press("Sign in with wallet");
    await press("Sign in with this account");
    expect(screen.getByRole("alert")).toHaveTextContent("No account is linked to this wallet.");
    fireEvent.click(screen.getByRole("radio", { name: /Savings/ }));
    await press("Sign in with this account");
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("another chain: the list goes, and the button starts over", async () => {
    show("login");
    await press("Sign in with wallet");
    fireEvent.change(screen.getByLabelText("Wallet chain"), { target: { value: "ethereum" } });
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("button", { name: "Sign in with wallet" })).toBeEnabled();

    fireEvent.change(screen.getByLabelText("Wallet chain"), { target: { value: "polkadot" } });
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("one account: no list, one press", async () => {
    installWallet([{ address: ONE }]);
    show("login");
    await press("Sign in with wallet");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
