/**
 * Settings → Account for a suspended member: the wallet list and what they may
 * still change stay (confirming the email, the password). Only the box that
 * asks for a recovery email goes, because the server refuses one.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ suspended: undefined as boolean | undefined, recovery: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "7", suspended: state.suspended } } }),
  getSession: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  return { useWalletChainGroups: () => ({ data: groupedWalletChains() }) };
});
vi.mock("@/components/onchain/CollectionStancePanel", () => ({ CollectionStancePanel: () => null }));
vi.mock("@/lib/api/account-endpoints", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getMyAccountEmail: async () => ({ email: "ada@example.com", email_confirmed: false }),
}));
vi.mock("@/lib/api/wallets-endpoints", () => ({
  getMyWallets: async () => ({
    items: [
      {
        id: 11,
        chain_slug: "base",
        chain_name: "Base",
        wallet_address: "0x1234567890abcdef1234567890abcdef12345678",
        wallet_type: "user",
        verified: true,
        is_primary: true,
        created_at: "2026-08-01 10:00:00",
        explorer_url: "",
      },
    ],
    recovery: { verified_wallet_count: 1, ...state.recovery },
  }),
  unlinkWallet: vi.fn(),
}));

import { WalletsSection } from "@/components/settings/WalletsSection";
import { AccountSection } from "@/components/settings/profile/AccountSection";

beforeAll(() => {
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

async function open(suspended: boolean | undefined, recovery: object) {
  state.suspended = suspended;
  state.recovery = recovery;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AccountSection />
      <WalletsSection />
    </QueryClientProvider>,
  );
  await screen.findByRole("button", { name: "Copy Base wallet address" });
}

const NO_EMAIL = { has_recovery_email: false, has_password: false, email_confirmed: null };

it.each([
  ["suspended", true, false],
  ["not suspended", false, true],
  ["not known", undefined, true],
] as const)("%s: the recovery box", async (_case, suspended, shown) => {
  await open(suspended, NO_EMAIL);
  expect(screen.queryAllByText("ACCOUNT RECOVERY")).toHaveLength(shown ? 1 : 0);
  expect(screen.queryAllByRole("button", { name: "Add recovery email" })).toHaveLength(shown ? 1 : 0);
});

it("a suspended member keeps the wallet list, the first password and the link form", async () => {
  await open(true, NO_EMAIL);
  expect(screen.getByRole("button", { name: "Unlink" })).toBeEnabled();
  expect(screen.getByRole("button", { name: /^link wallet/i })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Set a password" })).toBeInTheDocument();
});

it("a suspended member can still confirm the email and change the password", async () => {
  await open(true, { has_recovery_email: true, has_password: true, email_confirmed: false });
  const card = (await screen.findByRole("heading", { name: "Confirm your email" })).closest("section");
  expect(within(card as HTMLElement).getByRole("button", { name: "Send code" })).toBeEnabled();
  expect(screen.getByRole("heading", { name: "Change password" })).toBeInTheDocument();
});
