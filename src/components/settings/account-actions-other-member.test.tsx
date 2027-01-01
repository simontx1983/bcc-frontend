/**
 * The browser is signed in as somebody else, and this tab hasn't been told.
 * What the member reads after pressing an account action here, and that
 * nothing was sent and no wallet was asked for a signature.
 *
 * Real screens, real requests; the network, next-auth and the wallet are
 * faked. (Which requests ask for the check: typed-text-same-member.test.ts.)
 */

import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

import type * as KeplrModule from "@/lib/wallet/keplr";

const seen = vi.hoisted(() => ({ sign: vi.fn(), wallets: [] as unknown[], signedInAs: "8" }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/settings",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({
  signOut: vi.fn(),
  useSession: () => ({ status: "authenticated", data: { user: { id: "7" } } }),
  getSession: async () => ({
    user: { id: seen.signedInAs },
    bccSignIn: "live",
    bccToken: `token-${seen.signedInAs}`,
    bccTokenExpiresAt: Date.now() + 10_000_000,
  }),
}));
vi.mock("@/lib/wallet/keplr", async (importActual) => ({
  ...(await importActual<typeof KeplrModule>()),
  isCosmosChain: () => true,
  connectKeplr: async () => ({ address: "cosmos1abc", chainId: "cosmoshub-4", chainSlug: "cosmos" }),
  signKeplrChallenge: seen.sign,
}));
vi.mock("@/components/onchain/CollectionStancePanel", () => ({ CollectionStancePanel: () => null }));
vi.mock("@/components/groups/GroupTransferOwnership", () => ({ GroupTransferOwnership: () => null }));

import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { GroupMembershipStrip } from "@/components/groups/GroupMembershipStrip";
import { ConnectionsSection } from "@/components/settings/ConnectionsSection";
import { SessionsRevokeSection } from "@/components/settings/SessionsRevokeSection";
import { WalletsSection } from "@/components/settings/WalletsSection";
import { AccountSection } from "@/components/settings/profile/AccountSection";
import { DeleteAccountCard } from "@/components/settings/profile/DeleteAccountCard";
import type { GroupDetailResponse } from "@/lib/api/types";
import { __resetSessionIdentityForTests, noteEstablishedViewer } from "@/lib/auth/session-identity";

/** Everything that went out except what the screens read to show themselves. */
let sent: string[];
let connected: boolean;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(Element.prototype, "scrollIntoView", { value: () => {}, writable: true, configurable: true });
});
beforeEach(() => {
  noteEstablishedViewer("7");
  seen.signedInAs = "8";
  seen.sign.mockReset();
  seen.wallets = [
    {
      id: 11, chain_slug: "cosmos", chain_name: "Cosmos Hub", wallet_address: "cosmos1abcdefghijklmnop",
      verified: true, is_primary: true, created_at: "2026-08-01 10:00:00", explorer_url: "",
    },
  ];
  sent = [];
  connected = false;
  vi.stubGlobal("fetch", async (input: unknown, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? "GET";
    const isChains = method === "GET" && /\/chains(\?|$)/.test(url);
    const isWallets = method === "GET" && url.endsWith("/bcc/v1/wallets");
    const isStatus = method === "GET" && /\/(x|github)\/status$/.test(url);
    if (!isChains && !isWallets && !isStatus) sent.push(`${method} ${url}`);
    if (method === "GET" && url.endsWith("/me/account/email")) {
      const owner = new Headers(init.headers).get("authorization") === "Bearer token-7" ? "seven" : "eight";
      return new Response(
        JSON.stringify({ data: { email: `${owner}@example.test`, email_confirmed: true }, _meta: {} }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    const wallets = { items: seen.wallets, recovery: { has_password: true, has_recovery_email: true } };
    return new Response(
      JSON.stringify({ success: true, data: isChains ? [] : isStatus ? { ...ACCOUNT, connected } : wallets, _meta: {} }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  });
});
afterEach(() => {
  cleanup();
  __resetSessionIdentityForTests();
  vi.unstubAllGlobals();
});

const ACCOUNT = { username: "octo", verified_at: null, last_synced: null, followers: 0, repos: 0, orgs: 0 };

function show(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole("button", { name }));

async function reads(words: string) {
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
  expect(sent).toEqual([]);
  expect(seen.sign).not.toHaveBeenCalled();
}

it("the page of the member before never asks for the new member's email address", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    seen.signedInAs = "7";
    show(<AccountSection />);
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: /^email$/i });
    await waitFor(() => expect(field.value).toBe("seven@example.test"));
    expect(sent).toHaveLength(1);

    // Another tab signs in as member 8; this one is looked at again.
    seen.signedInAs = "8";
    await act(async () => {
      focusManager.setFocused(false);
      await vi.advanceTimersByTimeAsync(61_000);
      focusManager.setFocused(true);
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(sent).toHaveLength(1);
    expect(field.value).toBe("seven@example.test");
  } finally {
    focusManager.setFocused(undefined);
    vi.useRealTimers();
  }
});

it("signing out everywhere", async () => {
  show(<SessionsRevokeSection />);
  await press("Sign out everywhere…");
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Sign out everywhere" }));
  await reads("Couldn't sign out everywhere. Try again.");
});

it("deleting the account: the form stays, ready for another try", async () => {
  show(<DeleteAccountCard />);
  await press(/Delete my account/);
  fireEvent.change(screen.getByLabelText(/TYPE DELETE TO CONFIRM/), { target: { value: "DELETE" } });
  fireEvent.change(await screen.findByLabelText(/CURRENT PASSWORD/), { target: { value: "hunter2hunter2" } });
  await press("Delete forever");
  await reads("Something went wrong. Try again.");
  expect(screen.getByRole("button", { name: "Delete forever" })).toBeEnabled();
});

it("unlinking a wallet", async () => {
  show(<WalletsSection />);
  await press(/^Unlink/);
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Unlink wallet" }));
  await reads("Couldn't unlink. Try again.");
});

it("linking a wallet while joining a community: stopped before the wallet asks for a signature", async () => {
  seen.wallets = [];
  show(
    <GroupMembershipStrip
      group={{
        id: 42,
        name: "Sample Collection",
        type: "nft",
        chain_tag: "cosmos",
        collection_stats: { min_balance_display: "1 NFT" },
        viewer_membership: { is_member: false, joined_at: null, status: "none" },
        permissions: {
          can_leave: { allowed: false, unlock_hint: null, reason_code: "not_member" },
          can_join: { allowed: true, unlock_hint: null, reason_code: "verify_on_join" },
          can_request_join: { allowed: false, unlock_hint: null, reason_code: "not_applicable" },
          can_read_feed: { allowed: true, unlock_hint: null, reason_code: null },
        },
      } as unknown as GroupDetailResponse}
    />,
  );
  await press(/connect/i);
  await reads("Couldn't link the wallet. Try again.");
});

it("claiming a page: stopped before the wallet asks for a signature", async () => {
  show(
    <ClaimFlow
      pageId={7}
      pageName="Atlas Validator"
      target={{ entity_type: "validator", entity_id: 42, chain_slug: "cosmos" }}
      onClose={vi.fn()}
    />,
  );
  await press(/I AM THE OPERATOR/);
  await press(/sign/i);
  await reads("Couldn't verify the wallet. Try again.");
});

it.each(["X", "GitHub"] as const)("connecting %s: the page is not left", async (name) => {
  show(<ConnectionsSection />);
  await press(`Connect ${name}`);
  await reads(`${name} request failed. Try again.`);
});

it.each([["X", 0], ["GitHub", 1]] as const)("disconnecting %s", async (name, place) => {
  connected = true;
  show(<ConnectionsSection />);
  await waitFor(() => expect(screen.getAllByRole("button", { name: "Disconnect" })).toHaveLength(2));
  fireEvent.click(screen.getAllByRole("button", { name: "Disconnect" })[place] as HTMLElement);
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Disconnect" }));
  await reads(`${name} request failed. Try again.`);
});
