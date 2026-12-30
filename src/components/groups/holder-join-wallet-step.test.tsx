/**
 * Joining an NFT collection's community from its page, wallet step included:
 * the join box (NftJoinBox), one sentence and one button for each state.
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
  /** The page's query, e.g. "wallet=another" from a card's refusal. */
  query: "",
  /** What useMyWallets answers; null while it is loading or failed. */
  wallets: null as { verified: boolean; chain_slug: string }[] | null,
}));

vi.mock("@/lib/api/client", () => ({ bccFetchAsClient: calls.join, bccFetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: calls.refresh }),
  usePathname: () => "/communities/sample-collection",
  useSearchParams: () => new URLSearchParams(calls.query),
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: null }) }));
vi.mock("@/hooks/useWallets", async () => {
  const { useState } = await import("react");
  return {
  useMyWallets: () =>
    calls.wallets === null ? { isSuccess: false } : { isSuccess: true, data: { items: calls.wallets } },
  // Pending and error follow the wallet, as the real mutation's do.
  useLinkWalletMutation: () => {
    const [state, setState] = useState<{ isPending: boolean; error: unknown }>({ isPending: false, error: null });
    return {
      ...state,
      reset: () => setState({ isPending: false, error: null }),
      mutateAsync: async (chain: unknown) => {
        setState({ isPending: true, error: null });
        try {
          const linked = await calls.link(chain);
          setState({ isPending: false, error: null });
          return linked;
        } catch (error) {
          setState({ isPending: false, error });
          throw error;
        }
      },
    };
  },
  };
});
vi.mock("@/components/groups/GroupTransferOwnership", () => ({ GroupTransferOwnership: () => null }));
vi.mock("@/lib/wallet/linkFlow", () => ({ humanizeLinkError: () => "link failed" }));
vi.mock("@/lib/wallet/dispatch", () => ({ walletInstallUrl: () => null }));

import { GroupMembershipStrip } from "@/components/groups/GroupMembershipStrip";

const ON_CHAIN: FakeWallet = { verified: true, chain_slug: "cosmos" };

function holderGroup(over: object = {}): GroupDetailResponse {
  return {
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
    ...over,
  } as unknown as GroupDetailResponse;
}

function refusal(reason_code: string, min_balance = 1): BccApiError {
  const code = "bcc_permission_denied";
  return new BccApiError(code, "raw", 403, { error: { code, message: "raw", status: 403, data: { reason_code, min_balance } } } as never);
}

function show(over: object = {}) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GroupMembershipStrip group={holderGroup(over)} />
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
  calls.query = "";
});
afterEach(cleanup);

const DENIED = (reason_code: string, unlock_hint: string) => ({
  can_leave: { allowed: false, unlock_hint: null, reason_code: "not_member" },
  can_join: { allowed: false, unlock_hint, reason_code },
  can_request_join: { allowed: false, unlock_hint: null, reason_code: "not_applicable" },
  can_read_feed: { allowed: true, unlock_hint: null, reason_code: null },
});
const NOT_FOUND = "We didn’t find an NFT from this collection in your linked wallets. Is it in another wallet? Connect that one.";

describe("joining an NFT collection's community (verify_on_join)", () => {
  it.each([
    ["no wallet linked", []],
    ["a wallet on another chain only", [{ verified: true, chain_slug: "ethereum" }]],
    ["an unverified wallet only", [{ verified: false, chain_slug: "cosmos" }]],
  ])("%s: connects a wallet on the collection's chain, then joins", async (_case, wallets) => {
    calls.wallets = wallets;
    show();
    expect(buttons()).toEqual(["CONNECT WALLET & JOIN"]);
    expect(
      screen.getByText("Own 1 NFT from this collection to join. Connect your Cosmos Hub wallet and we’ll check it."),
    ).toBeInTheDocument();

    press("CONNECT WALLET & JOIN");

    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.link).toHaveBeenCalledExactlyOnceWith({ chainSlug: "cosmos", chainType: "cosmos" });
    expect(calls.join).toHaveBeenCalledExactlyOnceWith("me/holder-groups/42/join", { method: "POST" });
    expect(calls.link.mock.invocationCallOrder[0]).toBeLessThan(calls.join.mock.invocationCallOrder[0]!);
  });

  it("a cancelled wallet request joins nothing", async () => {
    calls.wallets = [];
    calls.link.mockRejectedValue(new Error("cancelled"));
    show();
    press("CONNECT WALLET & JOIN");
    // The cancel has arrived when it is said; a join would have started by then.
    expect(await screen.findByRole("alert")).toHaveTextContent("link failed");
    expect(calls.link).toHaveBeenCalledTimes(1);
    expect(calls.join).not.toHaveBeenCalled();
    expect(calls.refresh).not.toHaveBeenCalled();
  });

  it("a linked wallet joins with one press and is never asked for again", async () => {
    show();
    // Opening the page moves nobody: only an answer takes the focus.
    expect(document.body).toHaveFocus();
    expect(buttons()).toEqual(["JOIN"]);
    expect(screen.getByText("Own 1 NFT from this collection to join. We check the wallets you linked.")).toBeInTheDocument();
    press("JOIN");
    // The check can still say no: nothing claims membership before the refresh.
    expect(screen.getByText("NOT A MEMBER")).toBeInTheDocument();
    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.join).toHaveBeenCalledTimes(1);
    expect(calls.link).not.toHaveBeenCalled();
  });

  it("while the server checks: says so, and a second press sends nothing", async () => {
    calls.join.mockReturnValue(new Promise(() => {}));
    show();
    press("JOIN");
    const button = await screen.findByRole("button", { name: "CHECKING YOUR WALLETS…" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    expect(screen.getByText("This can take a few seconds.")).toBeInTheDocument();
    fireEvent.click(button);
    // A mutation starts a moment after its press: give a second one time to.
    await new Promise((done) => setTimeout(done, 20));
    expect(calls.join).toHaveBeenCalledTimes(1);
  });

  it("wallets that can't be read don't stand in the way of the check", () => {
    calls.wallets = null;
    show();
    expect(buttons()).toEqual(["JOIN"]);
  });

  it("a collection on a chain no wallet connects to here: JOIN alone, before and after the answer", async () => {
    calls.wallets = [];
    calls.join.mockRejectedValue(refusal("not_eligible"));
    show({ chain_tag: "not-a-wallet-chain" });
    expect(buttons()).toEqual(["JOIN"]);
    press("JOIN");
    // Nobody is asked for a wallet they can't connect.
    expect(await screen.findByRole("alert")).toHaveTextContent(/^We didn’t find an NFT from this collection in your linked wallets\.$/);
    expect(buttons()).toEqual(["JOIN"]);
  });

  it("the NFT is in a second wallet: connects that one and joins", async () => {
    calls.join.mockRejectedValueOnce(refusal("not_eligible"));
    show();
    press("JOIN");
    expect(await screen.findByRole("alert")).toHaveTextContent(NOT_FOUND);
    expect(screen.getByText("You can still read about the collection and its public posts here.")).toBeInTheDocument();
    expect(buttons()).toEqual(["CONNECT ANOTHER WALLET"]);
    expect(calls.refresh).not.toHaveBeenCalled();

    press("CONNECT ANOTHER WALLET");

    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.link).toHaveBeenCalledExactlyOnceWith({ chainSlug: "cosmos", chainType: "cosmos" });
    expect(calls.join).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("cancelling the second wallet keeps the answer and the way to try it", async () => {
    calls.join.mockRejectedValueOnce(refusal("not_eligible"));
    calls.link.mockRejectedValue(new Error("cancelled"));
    show();
    press("JOIN");
    await screen.findByRole("alert");
    press("CONNECT ANOTHER WALLET");
    // Until the cancel arrives the button says "WAITING FOR WALLET…".
    await waitFor(() => expect(buttons()).toEqual(["CONNECT ANOTHER WALLET"]));
    expect(screen.getByText("link failed")).toBeInTheDocument();
    expect(calls.link).toHaveBeenCalledTimes(1);
    expect(screen.getByText(NOT_FOUND)).toBeInTheDocument();
  });

  it("a collection that asks for more than one says how many", async () => {
    calls.join.mockRejectedValue(refusal("not_eligible", 2));
    show({ collection_stats: { min_balance_display: "2 NFTs" } });
    expect(screen.getByText(/^Own 2 NFTs from this collection to join\./)).toBeInTheDocument();
    press("JOIN");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You need 2 NFTs from this collection, and we didn’t find that many in your linked wallets. Are they in another wallet? Connect that one.",
    );
  });

  it("the check failed: nothing about owning, and the same press again", async () => {
    calls.join.mockRejectedValueOnce(new BccApiError("bcc_upstream_unavailable", "raw", 503, null));
    show();
    press("JOIN");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn’t check your wallets just now. Try again.",
    );
    expect(buttons()).toEqual(["TRY AGAIN"]);
    press("TRY AGAIN");
    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.link).not.toHaveBeenCalled();
  });

  it("a moderator's removal offers nothing: no wallet changes it", async () => {
    calls.join.mockRejectedValue(refusal("opt_out_active"));
    show();
    press("JOIN");
    const answer = await screen.findByRole("alert");
    expect(answer).toHaveTextContent("A moderator removed you from this community.");
    expect(screen.queryAllByRole("button")).toEqual([]);
    // The pressed button is gone: the sentence takes its focus, a moment after it shows.
    await waitFor(() => expect(answer).toHaveFocus());
  });

  it("a community that isn't fully set up: says so, with no button and no wallet asked for", async () => {
    // The server's own sentence promises that staff were told; it never shows.
    calls.join.mockRejectedValue(new BccApiError("bcc_gate_not_configured", "An administrator has been notified.", 503, null));
    show();
    press("JOIN");
    const answer = await screen.findByRole("alert");
    expect(answer.textContent).toBe("This community isn't fully set up yet, so nobody can join it right now.");
    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(answer).toHaveFocus();
    expect(calls.link).not.toHaveBeenCalled();
    expect(calls.refresh).not.toHaveBeenCalled();
  });

  it("a removal the page already knows is said without a button", () => {
    show({ permissions: DENIED("removed", "A moderator removed you from this community.") });
    expect(screen.getByText("A moderator removed you from this community.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  it("a conflict re-reads the page, as its line says", async () => {
    calls.join.mockRejectedValue(new BccApiError("bcc_conflict", "raw", 409, null));
    show();
    press("JOIN");
    expect(await screen.findByRole("alert")).toHaveTextContent("Showing the latest");
    expect(calls.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("arriving from a card whose check found nothing (?wallet=another)", () => {
  it("offers both: the linked wallets again, and another one", async () => {
    calls.query = "wallet=another";
    show();
    expect(buttons()).toEqual(["JOIN", "CONNECT ANOTHER WALLET"]);
    press("CONNECT ANOTHER WALLET");
    await waitFor(() => expect(calls.refresh).toHaveBeenCalledTimes(1));
    expect(calls.link).toHaveBeenCalledTimes(1);
    expect(calls.link.mock.invocationCallOrder[0]).toBeLessThan(calls.join.mock.invocationCallOrder[0]!);
  });

  /** As a member does it: the button has the focus when it is pressed. */
  const pressAnother = () => {
    const button = screen.getByRole("button", { name: "CONNECT ANOTHER WALLET" });
    button.focus();
    fireEvent.click(button);
    return button;
  };

  it("keeps the pressed button and its focus while the wallet is open, and after a cancel", async () => {
    calls.query = "wallet=another";
    let cancel: (why: Error) => void = () => {};
    calls.link.mockReturnValue(new Promise((_, reject) => (cancel = reject)));
    show();
    const button = pressAnother();
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    expect(button).toBeInTheDocument();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    await new Promise((done) => setTimeout(done, 20));
    expect(calls.link).toHaveBeenCalledTimes(1);

    cancel(new Error("cancelled"));
    expect(await screen.findByRole("alert")).toHaveTextContent("link failed");
    expect(button).toHaveAttribute("aria-disabled", "false");
    expect(button).toHaveFocus();
    expect(calls.join).not.toHaveBeenCalled();
  });

  it.each([
    ["nothing found there either", refusal("not_eligible"), "alert"],
    ["the check failed", new BccApiError("bcc_upstream_unavailable", "raw", 503, null), "alert"],
    ["too many tries", new BccApiError("bcc_rate_limited", "raw", 429, null), "button"],
  ])("%s: the focus is on the answer or stays on the button, never on the page", async (_what, err, where) => {
    calls.query = "wallet=another";
    calls.join.mockRejectedValue(err);
    show();
    const button = pressAnother();
    const answer = await screen.findByRole("alert");
    if (where === "button") expect(button).toHaveFocus();
    else await waitFor(() => expect(answer).toHaveFocus());
  });

  it("not twice: with no wallet on the chain there is only the first one to connect", () => {
    calls.query = "wallet=another";
    calls.wallets = [];
    show();
    expect(buttons()).toEqual(["CONNECT WALLET & JOIN"]);
  });
});

describe("signed out", () => {
  it("says what it takes and leads to sign-in and back, with nothing sent", () => {
    show({ viewer_membership: null, permissions: DENIED("auth_required", "Sign in to join.") });
    expect(screen.getByText("Own 1 NFT from this collection to join. Sign in first.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SIGN IN TO JOIN" })).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent("/communities/sample-collection")),
    );
    expect(calls.join).not.toHaveBeenCalled();
  });
});
