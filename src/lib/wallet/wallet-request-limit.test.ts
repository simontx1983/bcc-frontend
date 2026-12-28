/**
 * Every request to a wallet ends after 90 seconds (lib/wallet/request-limit),
 * because some wallets leave a dismissed request open and never answer it.
 * The limit sits in the shared connect and sign functions, so every screen
 * has it. An answer that comes later is ignored, and asks for nothing more.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { connectWallet, humanizeWalletProviderError, signWalletChallenge } from "@/lib/wallet/dispatch";

const TEXT = "Your wallet didn't respond. Check its window, then try again.";
const never = () => new Promise<never>(() => undefined);
const win = window as unknown as Record<string, unknown>;

/** Runs the 90 seconds and returns what the call ended with. */
async function afterLimit(call: Promise<unknown>): Promise<unknown> {
  let ended: unknown = "still open";
  call.then(() => (ended = "answered"), (err: unknown) => (ended = err));
  await vi.advanceTimersByTimeAsync(89_999);
  expect(ended).toBe("still open");
  await vi.advanceTimersByTimeAsync(1);
  return ended;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  for (const key of ["ethereum", "solana", "keplr", "injectedWeb3"]) delete win[key];
});

describe("connecting ends after 90 seconds", () => {
  it.each([
    ["ethereum", "evm", () => (win["ethereum"] = { request: never })],
    ["solana", "solana", () => (win["solana"] = { connect: never })],
    ["cosmos", "cosmos", () => (win["keplr"] = { enable: never })],
    ["polkadot", "polkadot", () => (win["injectedWeb3"] = { "polkadot-js": { enable: never } })],
  ] as const)("%s", async (slug, type, install) => {
    install();
    expect(humanizeWalletProviderError(await afterLimit(connectWallet(slug, type)))).toBe(TEXT);
  });
});

describe("signing ends after 90 seconds", () => {
  it.each([
    ["ethereum", "evm", () => (win["ethereum"] = { request: never })],
    ["solana", "solana", () => (win["solana"] = { signMessage: never })],
    ["cosmos", "cosmos", () => (win["keplr"] = { signArbitrary: never })],
    [
      "polkadot",
      "polkadot",
      () => (win["injectedWeb3"] = { "polkadot-js": { enable: async () => ({ signer: { signRaw: never } }) } }),
    ],
  ] as const)("%s", async (slug, type, install) => {
    install();
    const connection = { address: "a", chainId: "", source: type === "polkadot" ? "polkadot-js" : "" };
    const call = signWalletChallenge(slug, type, connection, "Sign this");
    expect(humanizeWalletProviderError(await afterLimit(call))).toBe(TEXT);
  });
});

describe("an answer in time, and one that is late", () => {
  it("in time: the connection, and no timer is left behind", async () => {
    win["solana"] = { connect: async () => ({ publicKey: { toString: () => "So1" } }) };
    await expect(connectWallet("solana", "solana")).resolves.toMatchObject({ address: "So1" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("the wallet's own refusal keeps its own words", async () => {
    win["ethereum"] = { request: () => Promise.reject({ code: 4001 }) };
    const ended = await connectWallet("ethereum", "evm").catch((err: unknown) => err);
    expect(humanizeWalletProviderError(ended)).toBe("You declined the wallet connection.");
  });

  it("late: MetaMask is not asked to switch the network afterwards", async () => {
    let approve: (v: string[]) => void = () => undefined;
    const request = vi.fn(({ method }: { method: string }) =>
      method === "eth_requestAccounts" ? new Promise<string[]>((r) => (approve = r)) : Promise.resolve(null),
    );
    win["ethereum"] = { request };
    await afterLimit(connectWallet("ethereum", "evm"));
    approve(["0xabc"]);
    await vi.advanceTimersByTimeAsync(0);
    expect(request.mock.calls.map(([a]) => a.method)).not.toContain("wallet_switchEthereumChain");
  });
});
