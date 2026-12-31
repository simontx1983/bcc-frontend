/**
 * Settings → Account for a member with neither a password nor a verified
 * wallet: what the "Set a password" box offers is walked to its end here,
 * down to the page the button opens. Only the server's answers are made up.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({
  email: null as string | null,
  confirmed: null as boolean | null,
  resetMailReaches: false,
}));
const linkWallet = vi.hoisted(() => vi.fn(async (_body: unknown) => ({ chain_slug: "ethereum", chain_name: "Ethereum" })));
const requestPasswordReset = vi.hoisted(() => vi.fn(async (_email: string) => {}));
const resendVerification = vi.hoisted(() => vi.fn(async (_email: string) => {}));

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
vi.mock("@/lib/wallet/linkFlow", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  runLinkFlow: async () => ({ address: "0xabc", signature: "s", walletType: "user", extra: {} }),
}));
vi.mock("@/lib/analytics/posthog", () => ({ captureAnalyticsEvent: vi.fn() }));
vi.mock("@/components/onchain/CollectionStancePanel", () => ({ CollectionStancePanel: () => null }));
vi.mock("@/lib/api/wallets-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMyWallets: async () => ({
    items: [],
    recovery: {
      has_password: false,
      has_recovery_email: server.resetMailReaches,
      verified_wallet_count: 0,
      email_confirmed: server.confirmed,
    },
  }),
}));
vi.mock("@/lib/api/account-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMyAccountEmail: async () => ({ email: server.email, email_confirmed: server.confirmed }),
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

const OWN = "own@example.test";
const passwordBox = () => screen.getByRole("heading", { name: "Set a password" }).closest("section") as HTMLElement;

function open(email: string | null, confirmed: boolean | null, resetMailReaches: boolean) {
  Object.assign(server, { email, confirmed, resetMailReaches });
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AccountSection />
      <WalletsSection />
    </QueryClientProvider>,
  );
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
