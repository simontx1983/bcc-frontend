/**
 * Google didn't work, the visitor is back on /login?error=…, and now takes
 * the wallet. NextAuth's client sends the page's own address along and reads
 * `error` out of the answer, so an old error in the address made a wallet
 * sign-in that worked look like a failed one.
 *
 * NextAuth's client and server are the real ones here. Only the wallet and
 * our API are replaced.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type * as Dispatch from "@/lib/wallet/dispatch";
import { nextAuthBrowser } from "@/test-support/next-auth-server";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const h = vi.hoisted(() => ({ replace: vi.fn(), login: vi.fn(), connect: vi.fn(), refusal: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: h.replace, push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});
vi.mock("@/components/auth/WalletSignupPrompt", () => ({ WalletSignupPrompt: () => <p>Sign-up prompt</p> }));
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  loginWithIdentifier: h.login,
  getPublicWalletNonce: async () => ({ message: "sign this", nonce: null }),
}));
vi.mock("@/lib/wallet/dispatch", async (importOriginal) => ({
  ...(await importOriginal<typeof Dispatch>()),
  connectWallet: h.connect,
  signWalletChallenge: async () => ({ signature: "s", extra: {} }),
}));

const { LoginPageClient } = await import("@/app/(auth)/login/LoginPageClient");

const OPTIONS: NextAuthOptions = {
  secret: "test",
  session: { strategy: "jwt" },
  jwt: { encode: async () => "token", decode: async () => null },
  pages: { signIn: "/login", error: "/auth-error" },
  logger: { error: () => {}, warn: () => {}, debug: () => {} },
  providers: [CredentialsProvider({
    id: "wallet", name: "wallet", credentials: {},
    authorize: async () => {
      if (h.refusal !== "") throw new Error(h.refusal);
      return { id: "7", handle: "jo", bccToken: "t", bccTokenExpiresAt: 0, inGoodStanding: true };
    },
  })],
};
const REASON = "Something went wrong completing that sign-in. Please try again.";

let server: ReturnType<typeof nextAuthBrowser>;

beforeEach(() => {
  process.env["NEXTAUTH_URL"] = window.location.origin;
  h.replace.mockReset();
  h.login.mockReset();
  h.connect.mockReset().mockResolvedValue({ address: "0xabc", chainId: "" });
  h.refusal = "";
  server = nextAuthBrowser(OPTIONS);
  vi.stubGlobal("fetch", (address: string, init?: RequestInit) => server.fetch(address, init));
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openLogin(query: string) {
  window.history.replaceState(null, "", `/login${query}`);
  render(<LoginPageClient />);
}
function clickWallet() {
  fireEvent.click(screen.getByRole("button", { name: "Sign in with wallet" }));
}
const signedIn = () => Object.keys(server.cookies).some((name) => name.includes("session-token"));

it.each([
  ["", "/"],
  ["?callbackUrl=%2Fhalls", "/halls"],
  ["?error=OAuthCallback", "/"],
  ["?error=", "/"],
  ["?callbackUrl=%2Fhalls&error=OAuthCallback", "/halls"],
])("a wallet sign-in that works on /login%s goes to %s", async (query, target) => {
  openLogin(query);
  clickWallet();
  await waitFor(() => expect(h.replace).toHaveBeenCalledWith(target));
  expect(signedIn()).toBe(true);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("the reason stays on the page after its code has left the address", () => {
  openLogin("?callbackUrl=%2Fhalls&error=OAuthCallback#top");
  expect(screen.getByRole("alert").textContent).toBe(REASON);
  expect(document.activeElement).toBe(screen.getByRole("alert"));
  expect(window.location.href).toBe(`${window.location.origin}/login?callbackUrl=%2Fhalls#top`);
});

it("a wallet sign-in that fails shows its own reason only", async () => {
  h.refusal = "bcc_something_else";
  openLogin("?error=OAuthCallback");
  clickWallet();
  await screen.findByText(/Wallet sign-in failed/);
  expect(screen.queryByText(REASON)).toBeNull();
  expect(h.replace).not.toHaveBeenCalled();
  expect(signedIn()).toBe(false);
});

it("a wallet without an account still leads to the sign-up", async () => {
  h.refusal = "bcc_wallet_not_linked";
  openLogin("?error=OAuthCallback");
  clickWallet();
  await screen.findByText("Sign-up prompt");
});

it("Google failed, then the wallet fails, then the password: each try starts without Google's reason", async () => {
  h.refusal = "bcc_something_else";
  let walletAnswers: (connection: { address: string; chainId: string }) => void = () => {};
  h.connect.mockReturnValue(new Promise((resolve) => { walletAnswers = resolve; }));
  openLogin("?callbackUrl=%2Fhalls&error=OAuthCallback");
  expect(screen.getByText(REASON)).toBeTruthy();

  clickWallet();
  expect(screen.queryByText(REASON)).toBeNull(); // the wallet hasn't answered yet
  walletAnswers({ address: "0xabc", chainId: "" });
  await screen.findByText(/Wallet sign-in failed/);

  h.login.mockResolvedValue({ status: "2fa_required", challenge_token: "c" });
  fireEvent.change(screen.getByLabelText("Email or handle"), { target: { value: "jo" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
  fireEvent.submit(screen.getByLabelText("Password").closest("form")!);
  await waitFor(() => expect(h.replace).toHaveBeenCalledWith("/login/two-factor?callbackUrl=%2Fhalls"));
  expect(screen.queryByText(REASON)).toBeNull();
});

it("the wallet works after it failed once", async () => {
  h.refusal = "bcc_something_else";
  openLogin("?callbackUrl=%2Fhalls&error=OAuthCallback");
  clickWallet();
  await screen.findByText(/Wallet sign-in failed/);
  h.refusal = "";
  clickWallet();
  await waitFor(() => expect(h.replace).toHaveBeenCalledWith("/halls"));
  expect(screen.queryByRole("alert")).toBeNull();
});
