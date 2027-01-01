/**
 * What the window says to an owner who adds the wallet proof. They have the
 * page already: nothing in it speaks of a claim or offers the way by hand, and
 * on Solana it names the key that counts.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
const connectWallet = vi.fn();
vi.mock("@/lib/wallet/dispatch", async (actual) => ({
  ...(await actual<object>()),
  connectWallet: () => connectWallet(),
}));
const signChallenge = vi.fn();
const linkWallet = vi.fn();
vi.mock("@/lib/wallet/linkFlow", async (actual) => ({
  ...(await actual<object>()),
  signLinkChallenge: () => signChallenge(),
  linkOrConfirmOwnWallet: () => linkWallet(),
}));
const claimPage = vi.fn();
vi.mock("@/lib/api/pages-endpoints", () => ({ claimPage: (...a: unknown[]) => claimPage(...a) }));

import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { BccApiError } from "@/lib/api/types";

beforeEach(() => {
  connectWallet.mockReset().mockResolvedValue({ address: "SampleAddress1111" });
  signChallenge.mockReset().mockResolvedValue({ address: "SampleAddress1111", signature: "s", walletType: "phantom", extra: {} });
  linkWallet.mockReset().mockResolvedValue("linked");
  claimPage.mockReset().mockResolvedValue({ status: "verified" });
  window.matchMedia = ((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

const open = (chain_slug: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ClaimFlow
        purpose="prove"
        pageId={7}
        pageName="Atlas"
        target={{ entity_type: "validator", entity_id: 42, chain_slug }}
        onClose={() => undefined}
      />
    </QueryClientProvider>,
  );
const dialog = () => screen.getByRole("dialog");
const connect = () => fireEvent.click(screen.getByRole("button", { name: "CONTINUE →" }));
const sign = async () => {
  connect();
  return screen.findByRole("button", { name: "SIGN MESSAGE" });
};
const refused = (code: string, status: number, data: Record<string, unknown> | null = null) =>
  new BccApiError(code, "RAW", status, {
    error: { code, message: "RAW", status, ...(data === null ? {} : { data }) },
    _meta: { version: "1" },
  });
const speaksOfNoClaim = () => {
  expect(dialog()).not.toHaveTextContent(/claim/i);
  expect(screen.queryByRole("link")).toBeNull();
};

it("Solana: names the key that counts, before anything is connected and before signing", async () => {
  open("solana");
  expect(dialog()).toHaveTextContent(
    "On Solana, that wallet is the withdraw authority of your vote account. The identity key doesn't count. If you keep the withdraw authority offline, leave it there: you don't need this proof to run your page.",
  );
  speaksOfNoClaim();
  await sign();
  expect(dialog()).toHaveTextContent(
    "SampleAddress1111. We check on the chain whether this address is the withdraw authority of Atlas's vote account. If it is, the badge changes to \"Wallet Verified\".",
  );
  speaksOfNoClaim();
});

it("other chains: the operator key, and no word of a withdraw authority", async () => {
  open("cosmos");
  await sign();
  expect(dialog()).toHaveTextContent(
    "SampleAddress1111. We match this address against Atlas's on-chain operator key — if they match, the badge changes to \"Wallet Verified\".",
  );
  expect(dialog()).not.toHaveTextContent("withdraw authority");
  speaksOfNoClaim();
});

it.each([
  ["solana", "This wallet isn't the withdraw authority of this validator's vote account, so the badge stays as it is. Connect the wallet that is."],
  ["cosmos", "This wallet doesn't match the validator's operator address, so the badge stays as it is. Switch to the validator's own wallet, then connect again."],
])("%s, another wallet: the badge stays, and why", async (chain, words) => {
  claimPage.mockResolvedValue({ status: "already_verified" });
  open(chain);
  fireEvent.click(await sign());
  expect((await screen.findByRole("alert")).textContent).toBe(words);
  expect(screen.getByRole("button", { name: "USE A DIFFERENT WALLET" })).toBeEnabled();
  speaksOfNoClaim();
});

it.each([
  ["the chain can't be read", refused("bcc_unavailable", 503, { reason: "verification_unavailable" }), "We couldn't check this on the chain right now. Try again in a few minutes."],
  ["another outage", refused("bcc_unavailable", 503), "Couldn't finish the proof. Try again."],
  ["a request the server can't read", refused("bcc_invalid_request", 400), "Couldn't finish the proof. Try again."],
  ["the limit, with a time", refused("bcc_rate_limited", 429, { retry_after_seconds: 660 }), "Too many attempts. Try again in 11 minutes."],
])("%s: another try, and nothing by hand", async (_case, error, words) => {
  claimPage.mockRejectedValue(error);
  open("solana");
  fireEvent.click(await sign());
  expect((await screen.findByRole("alert")).textContent).toBe(words);
  expect(screen.getByRole("button", { name: "RETRY SIGNATURE" })).toBeEnabled();
  speaksOfNoClaim();
});

it("a wallet on another account", async () => {
  linkWallet.mockRejectedValue(refused("bcc_conflict", 409));
  open("cosmos");
  fireEvent.click(await sign());
  expect((await screen.findByRole("alert")).textContent).toBe(
    "This wallet is linked to a different BCC account, so it can't prove this page for you.",
  );
  expect(claimPage).not.toHaveBeenCalled();
  speaksOfNoClaim();
});

it.each(["connecting", "signing"])("the wallet doesn't answer while %s", async (when) => {
  const never = () => new Promise(() => undefined);
  if (when === "connecting") connectWallet.mockImplementation(never);
  else signChallenge.mockImplementation(never);
  open("cosmos");
  const button = when === "signing" ? await sign() : null;
  vi.useFakeTimers();
  if (button === null) connect();
  else fireEvent.click(button);
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  expect(screen.getByRole("status")).toHaveTextContent(
    "Still waiting on Keplr. Check its window. If you close this, approving in your wallet afterwards links and changes nothing — start again.",
  );
  speaksOfNoClaim();
});
