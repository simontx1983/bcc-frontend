/**
 * Joining an NFT holder group from its page, wallet step included.
 *
 * The server answers every signed-in non-member with `verify_on_join`
 * (allowed; §4.7.5, F-359): it has not looked at a wallet yet. The strip read
 * "allowed" as "may simply join" and showed a bare JOIN, so a member with no
 * linked wallet was refused with no way to connect one, and so was a member
 * whose NFT is in a second wallet. Both paths are pinned here, and the third:
 * a linked wallet joins with one press and is never asked for again.
 *
 * Only the API client and the wallet layer are faked. Fixtures only.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type GroupDetailResponse } from "@/lib/api/types";

interface FakeWallet { verified: boolean; chain_slug: string }

const calls = vi.hoisted(() => ({
  join: vi.fn(),
  link: vi.fn(),
  refresh: vi.fn(),
  /** What useMyWallets answers; null while it is loading or failed. */
  wallets: null as { verified: boolean; chain_slug: string }[] | null,
}));

vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: calls.join, bccFetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: calls.refresh }),
  usePathname: () => "/communities/sample-collection",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: null }) }));
vi.mock("@/hooks/useWallets", () => ({
  useMyWallets: () =>
    calls.wallets === null ? { isSuccess: false } : { isSuccess: true, data: { items: calls.wallets } },
  useLinkWalletMutation: () => ({ isPending: false, error: null, reset: vi.fn(), mutateAsync: calls.link }),
}));
vi.mock("@/components/groups/GroupTransferOwnership", () => ({ GroupTransferOwnership: () => null }));
vi.mock("@/lib/wallet/linkFlow", () => ({ humanizeLinkError: () => "link failed" }));

import { GroupMembershipStrip } from "@/components/groups/GroupMembershipStrip";

const ON_CHAIN: FakeWallet = { verified: true, chain_slug: "cosmos" };

function holderGroup(): GroupDetailResponse {
  return {
    id: 42,
    name: "Sample Collection",
    type: "nft",
    chain_tag: "cosmos",
    viewer_membership: { is_member: false, joined_at: null, status: "none" },
    permissions: {
      can_leave: { allowed: false, unlock_hint: null, reason_code: "not_member" },
      can_join: { allowed: true, unlock_hint: null, reason_code: "verify_on_join" },
      can_request_join: { allowed: false, unlock_hint: null, reason_code: "not_applicable" },
      can_read_feed: { allowed: true, unlock_hint: null, reason_code: null },
    },
  } as unknown as GroupDetailResponse;
}

function refusal(reason_code: string): BccApiError {
  const code = "bcc_permission_denied";
  return new BccApiError(code, "raw", 403, { error: { code, message: "raw", status: 403, data: { reason_code } } } as never);
}

function show() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GroupMembershipStrip group={holderGroup()} />
    </QueryClientProvider>,
  );
}

const buttons = () => screen.getAllByRole("button").map((b) => b.textContent);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  calls.join.mockReset().mockResolvedValue({ joined: true });
  calls.link.mockReset().mockResolvedValue({});
  calls.refresh.mockReset();
  calls.wallets = [ON_CHAIN];
});
afterEach(cleanup);

describe("joining an NFT holder group (verify_on_join)", () => {
  it.each([
    ["no wallet linked", []],
    ["a wallet on another chain only", [{ verified: true, chain_slug: "ethereum" }]],
    ["an unverified wallet only", [{ verified: false, chain_slug: "cosmos" }]],
  ])("%s: connects a wallet on the group's chain, then joins", async (_case, wallets) => {
    calls.wallets = wallets;
    show();
    expect(buttons()).toEqual(["CONNECT WALLET & VERIFY"]);
    expect(screen.getByText("Connect a Cosmos Hub wallet to verify you hold this NFT.")).toBeInTheDocument();

    press("CONNECT WALLET & VERIFY");

    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.link).toHaveBeenCalledExactlyOnceWith({ chainSlug: "cosmos", chainType: "cosmos" });
    expect(calls.join).toHaveBeenCalledExactlyOnceWith("me/holder-groups/42/join", { method: "POST" });
    expect(calls.link.mock.invocationCallOrder[0]).toBeLessThan(calls.join.mock.invocationCallOrder[0]!);
  });

  it("a cancelled wallet request joins nothing", async () => {
    calls.wallets = [];
    calls.link.mockRejectedValue(new Error("cancelled"));
    show();
    press("CONNECT WALLET & VERIFY");
    await waitFor(() => expect(calls.link).toHaveBeenCalled());
    await Promise.resolve();
    expect(calls.join).not.toHaveBeenCalled();
    expect(calls.refresh).not.toHaveBeenCalled();
  });

  it("a linked wallet joins with one press and is never asked for again", async () => {
    show();
    expect(buttons()).toEqual(["CHECK & JOIN"]);
    press("CHECK & JOIN");
    // The check can still say no: nothing claims membership before the refresh.
    expect(screen.getByText("NOT A MEMBER")).toBeInTheDocument();
    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.join).toHaveBeenCalledTimes(1);
    expect(calls.link).not.toHaveBeenCalled();
  });

  it("wallets that can't be read don't stand in the way of the check", () => {
    calls.wallets = null;
    show();
    expect(buttons()).toEqual(["CHECK & JOIN"]);
  });

  it("the NFT is in a second wallet: connects that one and joins", async () => {
    calls.join.mockRejectedValueOnce(refusal("not_eligible"));
    show();
    press("CHECK & JOIN");
    expect(await screen.findByRole("alert")).toHaveTextContent("You can't join this group right now.");
    expect(calls.refresh).not.toHaveBeenCalled();

    press("CONNECT ANOTHER WALLET");

    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.link).toHaveBeenCalledExactlyOnceWith({ chainSlug: "cosmos", chainType: "cosmos" });
    expect(calls.join).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a moderator's removal offers no other wallet: it would change nothing", async () => {
    calls.join.mockRejectedValue(refusal("opt_out_active"));
    show();
    press("CHECK & JOIN");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(buttons()).toEqual(["CHECK & JOIN"]);
  });

  it("a conflict re-reads the page, as its line says", async () => {
    calls.join.mockRejectedValue(new BccApiError("bcc_conflict", "raw", 409, null));
    show();
    press("CHECK & JOIN");
    expect(await screen.findByRole("alert")).toHaveTextContent("Showing the latest");
    expect(calls.refresh).toHaveBeenCalledTimes(1);
  });
});
