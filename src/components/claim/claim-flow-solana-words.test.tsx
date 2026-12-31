/**
 * What the claim window says about the key. On Solana only the withdraw
 * authority of the vote account counts, and many operators keep it
 * offline, so each text that asks for it also names the way by hand.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/wallet/dispatch", async (actual) => ({
  ...(await actual<object>()),
  connectWallet: () => Promise.resolve({ address: "SampleAddress1111" }),
}));
vi.mock("@/lib/wallet/linkFlow", async (actual) => ({
  ...(await actual<object>()),
  signLinkChallenge: () => Promise.resolve({ address: "SampleAddress1111", signature: "s", walletType: "phantom", extra: {} }),
  linkOrConfirmOwnWallet: () => linkWallet(),
}));
const linkWallet = vi.fn();
const claimPage = vi.fn();
vi.mock("@/lib/api/pages-endpoints", () => ({ claimPage: (...a: unknown[]) => claimPage(...a) }));

import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { BccApiError } from "@/lib/api/types";

beforeEach(() => {
  claimPage.mockReset();
  linkWallet.mockReset().mockResolvedValue("linked");
  window.matchMedia = ((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const open = (chain_slug: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ClaimFlow pageId={7} pageName="Atlas" target={{ entity_type: "validator", entity_id: 42, chain_slug }} onClose={() => undefined} />
    </QueryClientProvider>,
  );
const sign = async () => {
  fireEvent.click(screen.getByRole("button", { name: /I AM THE OPERATOR/ }));
  return screen.findByRole("button", { name: "SIGN MESSAGE" });
};
const refused = (code: string, status: number, data: Record<string, unknown> | null = null) =>
  new BccApiError(code, "RAW", status, {
    error: { code, message: "RAW", status, ...(data === null ? {} : { data }) },
    _meta: { version: "1" },
  });
const byHand = () => screen.getByRole("link", { name: /link the page by hand/ });

it("Solana: names the key and the way by hand before anything is connected", async () => {
  open("solana");
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "On Solana, that key is the withdraw authority of your vote account. The identity key doesn't count. If you keep the withdraw authority offline, leave it there: our team can link the page by hand",
  );
  expect(byHand()).toHaveAttribute("href", "/for-validators#by-hand");
  expect(byHand()).toHaveAttribute("target", "_blank");
  await sign();
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "SampleAddress1111. We check on the chain whether this address is the withdraw authority of Atlas's vote account. If it is, your account runs the page.",
  );
});

it("other chains keep their words", async () => {
  open("cosmos");
  expect(screen.getByRole("dialog")).not.toHaveTextContent("withdraw authority");
  await sign();
  expect(screen.getByRole("dialog")).toHaveTextContent("SampleAddress1111. We match this address against Atlas's on-chain operator key");
});

it.each([
  ["solana", "not the operator", refused("bcc_forbidden", 403), "This wallet isn't the withdraw authority of this validator's vote account. Connect the wallet that is. Or ask our team to link the page by hand (opens in a new tab)."],
  ["cosmos", "not the operator", refused("bcc_forbidden", 403), "This wallet doesn't match the validator's operator address. Switch to the operator account in your wallet, then connect again. Or ask our team to link the page by hand (opens in a new tab)."],
  ["solana", "the chain can't be read", refused("bcc_unavailable", 503, { reason: "verification_unavailable" }), "We couldn't check this on the chain right now. Try again in a few minutes. If it keeps happening, ask our team to link the page by hand (opens in a new tab)."],
  ["solana", "another outage", refused("bcc_unavailable", 503), "Couldn't complete the claim. Try again."],
  ["solana", "the limit, with a time", refused("bcc_rate_limited", 429, { retry_after_seconds: 660 }), "Too many attempts. Try again in 11 minutes."],
  ["cosmos", "the limit, without a time", refused("bcc_rate_limited", 429), "Too many attempts. Try again later."],
])("%s, %s", async (chain, _case, error, words) => {
  claimPage.mockRejectedValue(error);
  open(chain);
  fireEvent.click(await sign());
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe(words);
  const link = within(alert).queryByRole("link");
  if (words.includes("by hand")) {
    expect(link).toHaveAttribute("href", "/for-validators#by-hand");
    expect(link).toHaveAttribute("target", "_blank");
  } else {
    expect(link).toBeNull();
  }
});

it("a chain that can't be read still offers another try", async () => {
  claimPage.mockRejectedValue(refused("bcc_unavailable", 503, { reason: "verification_unavailable" }));
  open("solana");
  fireEvent.click(await sign());
  expect(await screen.findByRole("button", { name: "RETRY SIGNATURE" })).toBeEnabled();
});

it("a wallet on another account doesn't get the way by hand", async () => {
  linkWallet.mockRejectedValue(refused("bcc_conflict", 409));
  open("solana");
  fireEvent.click(await sign());
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("This wallet is linked to a different BCC account. Sign in with that account to claim.");
  expect(screen.queryByRole("link", { name: /by hand/ })).toBeNull();
  expect(claimPage).not.toHaveBeenCalled();
});
