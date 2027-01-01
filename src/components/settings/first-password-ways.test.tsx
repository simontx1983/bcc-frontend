/**
 * Settings → Account for a member without a password: what the "Set a
 * password" box offers is walked to its end here, down to the page the button
 * opens. Only the server's answers are made up.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const OWN = "own@example.test";
const server = vi.hoisted(() => ({
  email: null as string | null,
  confirmed: null as boolean | null,
  resetMailReaches: false,
  wallet: false,
  addressFails: false,
}));
const requestRecoveryEmail = vi.hoisted(() => vi.fn<(body: unknown) => Promise<object>>(async () => ({ ok: true, email_masked: "o***@example.test" })));
const linkWallet = vi.hoisted(() => vi.fn<(body: unknown) => Promise<object>>(async () => ({ chain_slug: "ethereum", chain_name: "Ethereum" })));
const requestPasswordReset = vi.hoisted(() => vi.fn<(email: string) => Promise<void>>(async () => {}));
const resendVerification = vi.hoisted(() => vi.fn<(email: string) => Promise<void>>(async () => {}));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "7" } } }), getSession: vi.fn(), signOut: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { id: "7" } }) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/auth/session-update", () => ({ updateSessionBearer: async () => true }));
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  return { useWalletChainGroups: () => ({ data: groupedWalletChains() }) };
});
// Linking connects the wallet first, then has it sign.
vi.mock("@/lib/wallet/dispatch", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  connectWallet: async () => ({ address: "0xabc", chainId: "", source: "" }),
}));
vi.mock("@/lib/wallet/linkFlow", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  signLinkChallenge: async () => ({ address: "0xabc", signature: "s", walletType: "user", extra: {} }),
}));
// Adding an email signs with the linked wallet the member picked.
vi.mock("@/lib/wallet/confirmFlow", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  signWithLinkedWallet: async (picked: { wallet_address: string; chain_slug: string }) => ({
    wallet_address: picked.wallet_address,
    chain_slug: picked.chain_slug,
    signature: "s",
  }),
}));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));
vi.mock("@/components/onchain/CollectionStancePanel", () => ({ CollectionStancePanel: () => null }));
vi.mock("@/lib/api/wallets-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMyWallets: async () => ({
    items: server.wallet
      ? [{ id: 3, wallet_address: "0xabc", chain_slug: "ethereum", chain_name: "Ethereum", chain_type: "evm", wallet_type: "user", verified: true, is_primary: true, created_at: null, explorer_url: "", label: "" }]
      : [],
    recovery: {
      has_password: false,
      has_recovery_email: server.resetMailReaches,
      verified_wallet_count: server.wallet ? 1 : 0,
      email_confirmed: server.confirmed,
      // A wallet the member signed up with can add an email at once.
      available_at: null,
      available_reason: server.wallet ? "signup_wallet" : null,
    },
  }),
}));
vi.mock("@/lib/api/account-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMyAccountEmail: async () => {
    if (server.addressFails) throw new BccApiError("bcc_unavailable", "down", 503, null);
    return { email: server.email, email_confirmed: server.confirmed };
  },
  requestRecoveryEmail,
  verifyRecoveryEmail: async () => {
    Object.assign(server, { email: OWN, confirmed: true, resetMailReaches: true });
    return { ok: true, email: OWN, token: "t", expires_in: 60, token_type: "Bearer" };
  },
}));
vi.mock("@/lib/api/auth-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  linkWallet,
  requestPasswordReset,
  resendVerification,
  verifyEmail: async () => {
    // What the server does: the address is the account's own from now on.
    Object.assign(server, { confirmed: true, resetMailReaches: true });
    return { token: "t", expires_in: 60 };
  },
}));

import ForgotPasswordPage from "@/app/(auth)/forgot-password/page";
import { WalletsSection } from "@/components/settings/WalletsSection";
import { AccountSection } from "@/components/settings/profile/AccountSection";
import { DeleteAccountCard } from "@/components/settings/profile/DeleteAccountCard";
import { BccApiError } from "@/lib/api/types";

const passwordBox = () => screen.getByRole("heading", { name: "Set a password" }).closest("section") as HTMLElement;

function open(email: string | null, confirmed: boolean | null, resetMailReaches: boolean, wallet = false) {
  Object.assign(server, { email, confirmed, resetMailReaches, wallet, addressFails: false });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <AccountSection />
      <WalletsSection />
      <DeleteAccountCard />
    </QueryClientProvider>,
  );
  return { ...view, client };
}

async function getTheLinkByEmail() {
  const button = await within(passwordBox()).findByRole("link", { name: "Get the link" });
  expect(button).toHaveAttribute("href", "/forgot-password");
  cleanup();
  render(await ForgotPasswordPage());
  expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: OWN } });
  fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
  expect(await screen.findByText("Check your inbox")).toBeInTheDocument();
  expect(requestPasswordReset).toHaveBeenCalledExactlyOnceWith(OWN);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(cleanup);

it("a confirmed address: the button opens the page that mails the link", async () => {
  open(OWN, true, true);
  await screen.findByText("Your account has no password yet. To set one, get a link by email.");
  await getTheLinkByEmail();
});

it("an address that isn't confirmed: the button leads to the card, the code confirms it, then the link can be had", async () => {
  const { container } = open(OWN, false, false);
  await screen.findByText("Your account has no password yet. Confirm your email first, then you can set one.");
  const target = within(passwordBox()).getByRole("link", { name: "Confirm your email" }).getAttribute("href") ?? "";
  expect(container.querySelectorAll(target)).toHaveLength(1);
  const card = within(container.querySelector(target) as HTMLElement);

  fireEvent.click(card.getByRole("button", { name: "Send code" }));
  fireEvent.change(await screen.findByLabelText(/6-digit code/i), { target: { value: "123456" } });
  expect(resendVerification).toHaveBeenCalledExactlyOnceWith(OWN);
  fireEvent.click(screen.getByRole("button", { name: /^confirm/i }));

  await getTheLinkByEmail();
});

it("no address: the button leads to the form that links a wallet", async () => {
  const { container } = open(null, null, false);
  await screen.findByText(
    "There's no email on your account yet, and a password needs one. Link a wallet to add a second way to sign in.",
  );
  const target = within(passwordBox()).getByRole("link", { name: "Link a wallet" }).getAttribute("href") ?? "";
  // A link within the page moves the focus to a field.
  expect(container.querySelector(target)).toBe(screen.getByRole("combobox", { name: "Chain" }));

  fireEvent.click(screen.getByRole("button", { name: "Link wallet" }));
  await waitFor(() => expect(linkWallet).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ wallet_address: "0xabc" })));
  expect(await screen.findByText("Linked Ethereum wallet.")).toBeInTheDocument();
});

it("no address: changing the email and deleting the account name the wallet too, and when it can confirm", async () => {
  const { container } = open(null, null, false);
  fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
  await waitFor(() => expect(screen.getAllByText(/no password and no verified wallet/)).toHaveLength(2));
  for (const note of screen.getAllByText(/no password and no verified wallet/)) {
    // The server takes a wallet after 48 hours, and only one from before the sign-in.
    expect(note).toHaveTextContent(
      /^Your account has no password and no verified wallet to confirm with\. Link a wallet first\. You can use it to confirm two days later, after signing in again\.$/,
    );
    const target = container.querySelector(note.querySelector("a")?.getAttribute("href") ?? "");
    expect(target).toBe(screen.getByRole("combobox", { name: "Chain" }));
  }
  expect(screen.queryByText(/send a code/)).toBeNull();
});

describe("a member who signed up with a wallet", () => {
  const passwordFields = async () => {
    expect(await within(passwordBox()).findByLabelText("NEW PASSWORD")).toBeEnabled();
    expect(within(passwordBox()).queryByRole("link")).toBeNull();
  };

  it("no address: the button leads to the box that adds one now, then the password can be set", async () => {
    const { container } = open(null, null, false, true);
    const button = await screen.findByRole("link", { name: "Add your email" });
    expect(passwordBox()).toContainElement(button);
    // One place to add it: the other form would refuse a new wallet.
    expect(screen.queryByRole("heading", { name: "Change email" })).toBeNull();
    const target = container.querySelector<HTMLElement>(button.getAttribute("href") ?? "");
    // A link within the page moves the focus only to something focusable.
    expect(target).toHaveAttribute("tabindex", "-1");

    const box = within(target as HTMLElement);
    fireEvent.click(box.getByRole("button", { name: "Add recovery email" }));
    fireEvent.change(box.getByLabelText("Recovery email"), { target: { value: OWN } });
    fireEvent.click(box.getByRole("button", { name: "Send code" }));
    fireEvent.change(await box.findByLabelText("Verification code"), { target: { value: "123456" } });
    expect(requestRecoveryEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ email: OWN, wallet_address: "0xabc", chain_slug: "ethereum" }),
    );
    fireEvent.click(box.getByRole("button", { name: "Confirm" }));

    await passwordFields();
    expect(screen.getByRole("textbox", { name: /^email$/i })).toHaveValue(OWN);
    expect(container.querySelector("#recovery-email")).toBeNull();
  });

  it("an address was added, but reading it fails: nothing leads to the box that is gone", async () => {
    const { container, client } = open(null, null, false, true);
    await screen.findByRole("link", { name: "Add your email" });
    Object.assign(server, { email: OWN, confirmed: true, resetMailReaches: true, addressFails: true });
    await act(() => client.invalidateQueries());

    await passwordFields();
    expect(container.querySelector("#recovery-email")).toBeNull();
    expect(screen.queryByRole("link", { name: "Add your email" })).toBeNull();
    expect(screen.getByRole("textbox", { name: /^email$/i })).toHaveValue("");
  });

  it("an address that waits for its code: confirming it comes first, then the password can be set", async () => {
    const { container } = open(OWN, false, false, true);
    await screen.findByText("Your account has no password yet. Confirm your email first, then you can set one.");
    const target = within(passwordBox()).getByRole("link", { name: "Confirm your email" }).getAttribute("href") ?? "";
    const card = within(container.querySelector(target) as HTMLElement);
    fireEvent.click(card.getByRole("button", { name: "Send code" }));
    fireEvent.change(await screen.findByLabelText(/6-digit code/i), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /^confirm/i }));
    await passwordFields();
  });
});
