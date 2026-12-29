/**
 * F-552: whether a validator page can be claimed is the SERVER's answer.
 *
 * Contract F-515: `claim_target.claimable` (+ `unclaimable_hint`, server
 * copy naming the chain) and `permissions.can_claim` (reason_code
 * `not_claimable`, checked first). The client chain allowlist
 * (lib/wallet/claim-support) is gone. An older backend sends neither
 * field, and then the claim route decides, as before.
 *
 * Hints are rendered verbatim: the Solana one is about to name a contact
 * address, so nothing here hard-codes chain copy.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));

import type * as KeplrModule from "@/lib/wallet/keplr";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/v/atlas",
}));
const session = vi.hoisted(() => ({ data: null as { user: { handle: string } } | null }));
vi.mock("next-auth/react", () => ({ useSession: () => session }));
const endSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/session-boundary", () => ({ endSession }));
const connectKeplr = vi.fn();
const signKeplrChallenge = vi.fn();
vi.mock("@/lib/wallet/keplr", async (importActual) => {
  const actual = await importActual<typeof KeplrModule>();
  return {
    ...actual,
    isCosmosChain: () => true,
    connectKeplr: (...a: unknown[]) => connectKeplr(...a),
    signKeplrChallenge: (...a: unknown[]) => signKeplrChallenge(...a),
  };
});
const getWalletNonce = vi.fn();
const linkWallet = vi.fn();
vi.mock("@/lib/api/auth-endpoints", () => ({
  getWalletNonce: (...a: unknown[]) => getWalletNonce(...a),
  linkWallet: (...a: unknown[]) => linkWallet(...a),
}));
const getMyWallets = vi.fn();
vi.mock("@/lib/api/wallets-endpoints", () => ({ getMyWallets: (...a: unknown[]) => getMyWallets(...a) }));
const claimPage = vi.fn();
vi.mock("@/lib/api/pages-endpoints", () => ({ claimPage: (...a: unknown[]) => claimPage(...a) }));

import { ClaimCallout } from "@/components/claim/ClaimCallout";
import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { claimabilityOf, NO_WALLET_FOR_CHAIN_COPY, UNCLAIMABLE_FALLBACK_COPY } from "@/components/claim/claimability";
import { BccApiError, type CardClaimTarget, type CardPermissionEntry } from "@/lib/api/types";

const HINT = "Solana validator pages can't be claimed yet. Email ops@example.test to have yours verified by hand.";
const COSMOS: CardClaimTarget = { entity_type: "validator", entity_id: 42, chain_slug: "cosmos" };
const UNCLAIMABLE: CardClaimTarget = {
  entity_type: "validator", entity_id: 43, chain_slug: "solana",
  claimable: false, unclaimable_reason_code: "solana_unsupported", unclaimable_hint: HINT,
};
// The server says claimable, but this frontend has no wallet for kujira
// (it is not in WALLET_CHAIN_CATALOG): RA2's M1 on #384.
const KUJIRA: CardClaimTarget = { entity_type: "validator", entity_id: 44, chain_slug: "kujira", claimable: true, unclaimable_hint: null };
const entry = (allowed: boolean, reason_code: string | null, unlock_hint: string | null): CardPermissionEntry =>
  ({ allowed, reason_code, unlock_hint }) as CardPermissionEntry;

beforeAll(() => {
  if (typeof window.matchMedia !== "function") {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: () => undefined, removeListener: () => undefined,
        addEventListener: () => undefined, removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
  }
});
beforeEach(() => {
  session.data = null;
  for (const m of [endSession, connectKeplr, signKeplrChallenge, getWalletNonce, linkWallet, getMyWallets, claimPage]) m.mockReset();
  connectKeplr.mockResolvedValue({ address: "cosmos1abc", chainId: "cosmoshub-4", chainSlug: "cosmos" });
  getWalletNonce.mockResolvedValue({ message: "Sign this", nonce: "n", expires_at: "" });
  signKeplrChallenge.mockResolvedValue({ signature: "c2ln", pubKey: "cHVi" });
  linkWallet.mockResolvedValue({ wallet_link_id: 9, chain_slug: "cosmos", chain_name: "Cosmos Hub", address: "cosmos1abc" });
  getMyWallets.mockResolvedValue({ items: [] });
});
afterEach(() => cleanup());

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("claimabilityOf", () => {
  it("an older backend (no fields) leaves it to the claim route", () => {
    expect(claimabilityOf(COSMOS)).toEqual({ claimable: true, hint: null });
  });
  it("claimable: true is claimable", () => {
    expect(claimabilityOf({ ...COSMOS, claimable: true, unclaimable_hint: null })).toEqual({ claimable: true, hint: null });
  });
  it("claimable: false carries the server's hint, verbatim", () => {
    expect(claimabilityOf(UNCLAIMABLE)).toEqual({ claimable: false, hint: HINT });
  });
  it("can_claim not_claimable wins, even if claim_target is older", () => {
    expect(claimabilityOf(COSMOS, entry(false, "not_claimable", HINT))).toEqual({ claimable: false, hint: HINT });
  });
  it("no usable hint from the server falls back to one generic line", () => {
    expect(claimabilityOf({ ...COSMOS, claimable: false, unclaimable_hint: null }).hint).toBe(UNCLAIMABLE_FALLBACK_COPY);
    expect(claimabilityOf({ ...COSMOS, claimable: false, unclaimable_hint: "  " }).hint).toBe(UNCLAIMABLE_FALLBACK_COPY);
  });
  it("other can_claim refusals don't make the PAGE unclaimable", () => {
    expect(claimabilityOf(COSMOS, entry(false, "suspended", "Your account is suspended…")).claimable).toBe(true);
  });
});

describe("ClaimCallout renders the server's answer", () => {
  it("an unclaimable page shows the server's hint verbatim, and no claim button", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={UNCLAIMABLE} viewerAuthed canClaim={entry(false, "not_claimable", HINT)} />);
    expect(screen.getByText(HINT)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CLAIM THIS PAGE/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /SIGN IN TO CLAIM/ })).toBeNull();
  });

  it("can_claim not_claimable alone (an older claim_target) still blocks, with its hint", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={COSMOS} viewerAuthed canClaim={entry(false, "not_claimable", HINT)} />);
    expect(screen.getByText(HINT)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CLAIM THIS PAGE/ })).toBeNull();
    // Read as unclaimable (not as a member-level refusal): the kicker says so.
    expect(screen.getByText("UNCLAIMED · CLAIMING NOT OPEN YET")).toBeInTheDocument();
  });

  it("S7: an unclaimable page's kicker doesn't ask 'is this yours?'", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={UNCLAIMABLE} viewerAuthed />);
    expect(screen.getByText("UNCLAIMED · CLAIMING NOT OPEN YET")).toBeInTheDocument();
    expect(screen.queryByText(/IS THIS YOURS/)).toBeNull();
  });

  it("a claimable page keeps 'is this yours?'", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed />);
    expect(screen.getByText("UNCLAIMED · IS THIS YOURS?")).toBeInTheDocument();
  });

  it("an older backend (no fields) still offers the claim", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={COSMOS} viewerAuthed />);
    expect(screen.getByRole("button", { name: /CLAIM THIS PAGE/ })).toBeInTheDocument();
  });

  it("claimable for a signed-out visitor: sign in to claim", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed={false} canClaim={entry(false, "signin_required", "Sign in to claim this page.")} />);
    expect(screen.getByRole("link", { name: /SIGN IN TO CLAIM/ })).toBeInTheDocument();
  });

  it("signed out: SIGN IN TO CLAIM is the only claim control, the newcomers' line is text (blind review 2026-12-08)", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed={false} canClaim={entry(false, "signin_required", "Sign in to claim this page.")} />);
    const controls = [...screen.queryAllByRole("link"), ...screen.queryAllByRole("button")];
    expect(controls.map((c) => c.textContent)).toEqual(["SIGN IN TO CLAIM →", "Learn more about claiming"]);
    expect(controls[0]).toHaveAttribute("href", `/login?callbackUrl=${encodeURIComponent("/v/atlas")}`);
    expect(screen.getByText(/New here\? Create a free account from the sign-in page/)).toBeInTheDocument();
  });

  it("a suspended member gets the server's line instead of the button", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed canClaim={entry(false, "suspended", "Your account is suspended, so you cannot claim pages.")} />);
    expect(screen.getByText("Your account is suspended, so you cannot claim pages.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /CLAIM THIS PAGE/ })).toBeNull();
  });

  it("M1: claimable, but no wallet for the chain (kujira): no claim button, an honest line", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={KUJIRA} viewerAuthed canClaim={entry(true, null, null)} />);
    expect(screen.queryByRole("button", { name: /CLAIM THIS PAGE/ })).toBeNull();
    expect(screen.getByText(NO_WALLET_FOR_CHAIN_COPY)).toBeInTheDocument();
    expect(screen.getByText("UNCLAIMED · CLAIMING NOT OPEN YET")).toBeInTheDocument();
    expect(screen.queryByText(/IS THIS YOURS/)).toBeNull();
  });

  it("M1: signed out on a chain with no wallet gets no sign-in-to-claim link", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={KUJIRA} viewerAuthed={false} canClaim={entry(false, "signin_required", "Sign in to claim this page.")} />);
    expect(screen.queryByRole("link", { name: /SIGN IN TO CLAIM/ })).toBeNull();
    expect(screen.getByText(NO_WALLET_FOR_CHAIN_COPY)).toBeInTheDocument();
  });

  it("M1: when the server says no, its hint wins over the no-wallet line", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...KUJIRA, claimable: false, unclaimable_hint: HINT }} viewerAuthed />);
    expect(screen.getByText(HINT)).toBeInTheDocument();
    expect(screen.queryByText(NO_WALLET_FOR_CHAIN_COPY)).toBeNull();
    expect(screen.getByText(/^You don't have to claim it\. Your page stays up either way\. Questions\?/)).toBeInTheDocument();
  });

  it("can_claim not_applicable renders nothing", () => {
    const { container } = wrap(<ClaimCallout pageId={7} pageName="Atlas" target={COSMOS} viewerAuthed canClaim={entry(false, "not_applicable", null)} />);
    expect(container.textContent).toBe("");
  });
});

async function flush() {
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
}

describe("ClaimFlow and not_claimable", () => {
  it("an unclaimable page stops at the wallet step with the hint, and asks no wallet", async () => {
    wrap(<ClaimFlow pageId={7} pageName="Atlas" target={{ ...UNCLAIMABLE, chain_slug: "cosmos" }} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /I AM THE OPERATOR/ }));
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent(HINT);
    expect(connectKeplr).not.toHaveBeenCalled();
  });

  it("M1: a claimable page on a chain with no wallet stops with the no-wallet line", async () => {
    wrap(<ClaimFlow pageId={7} pageName="Atlas" target={KUJIRA} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /I AM THE OPERATOR/ }));
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent(NO_WALLET_FOR_CHAIN_COPY);
    expect(screen.getByRole("alert")).not.toHaveTextContent(UNCLAIMABLE_FALLBACK_COPY);
    expect(connectKeplr).not.toHaveBeenCalled();
  });

  it("the claim route's not_claimable is FINAL: no other wallet, no retry", async () => {
    claimPage.mockRejectedValue(
      new BccApiError("bcc_forbidden", "RAW SERVER TEXT", 403, {
        error: { code: "bcc_forbidden", message: "RAW SERVER TEXT", data: { reason: "not_claimable", unclaimable_reason_code: "operator_unprovable" } },
      } as never),
    );
    wrap(<ClaimFlow pageId={7} pageName="Atlas" target={COSMOS} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /I AM THE OPERATOR/ }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "SIGN MESSAGE" }));
    await flush();
    await flush();
    // The card had no hint (an older card), so the generic line, never the error's text.
    expect(screen.getByRole("alert")).toHaveTextContent(UNCLAIMABLE_FALLBACK_COPY);
    expect(screen.getByRole("alert")).not.toHaveTextContent("RAW SERVER TEXT");
    expect(screen.queryByRole("button", { name: "USE A DIFFERENT WALLET" })).toBeNull();
    expect(screen.getByRole("button", { name: "CLOSE" })).toBeInTheDocument();
  });
});

describe("ClaimCallout makes the page's one claim offer (owner's wording, 2026-12-16)", () => {
  const GROUP_OFFER =
    "The operator hasn't verified this page yet. Do you run Atlas? You can claim this page, describe it in your own words and open a private group for the people who stake with you.";
  const PLAIN_OFFER =
    "The operator hasn't verified this page yet. Do you run Atlas? You can claim this page and describe it in your own words.";
  const offer = () => screen.getByText(/Do you run/);

  it("promises the private group where the chain has groups", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed offersGroup />);
    expect(offer().textContent).toBe(GROUP_OFFER);
  });

  it.each([false, undefined])("promises no group when offersGroup is %s", (offersGroup) => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed {...(offersGroup === undefined ? {} : { offersGroup })} />);
    expect(offer().textContent).toBe(PLAIN_OFFER);
  });

  it("says it to a signed-out visitor too", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={{ ...COSMOS, claimable: true }} viewerAuthed={false} canClaim={entry(false, "signin_required", "Sign in to claim this page.")} offersGroup />);
    expect(offer().textContent).toBe(GROUP_OFFER);
  });

  it("asks nothing of an operator whose page can't be claimed", () => {
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={UNCLAIMABLE} viewerAuthed offersGroup />);
    expect(screen.queryByText(/Do you run/)).toBeNull();
    expect(screen.queryByText(/private group/)).toBeNull();
  });

  it("names 'this validator' when the on-chain name shows nothing", () => {
    wrap(<ClaimCallout pageId={7} pageName={" \u200B "} target={{ ...COSMOS, claimable: true }} viewerAuthed />);
    expect(offer().textContent).toContain("Do you run this validator?");
  });
});

describe("the page and the member's account are two separate things", () => {
  const OPEN: CardClaimTarget = { ...COSMOS, claimable: true };
  const REFUSED = entry(false, "signin_required", "Sign in to claim this page.");
  const box = (container: HTMLElement) => (container.textContent ?? "").replace(/\s+/g, " ");
  const switchButton = () => screen.queryByRole("button", { name: "Not you? Switch account" });

  it("signed out: says an account of their own is needed, and offers no switch", () => {
    const { container } = wrap(<ClaimCallout pageId={7} pageName="Atlas" target={OPEN} viewerAuthed={false} canClaim={REFUSED} />);
    expect(box(container)).toContain("This page is about the validator. To run it, you also need a member account of your own. They stay two separate things.");
    expect(box(container)).not.toContain("signed in");
    expect(switchButton()).toBeNull();
  });

  it("signed in: names the account that would run the page", () => {
    session.data = { user: { handle: "mara" } };
    const { container } = wrap(<ClaimCallout pageId={7} pageName="Atlas" target={OPEN} viewerAuthed />);
    expect(box(container)).toContain("You're signed in as @mara. If you claim Atlas, this account runs the page. The page and your account stay two separate things.");
  });

  it("signed in, the handle not known: the sentence still reads right", () => {
    const { container } = wrap(<ClaimCallout pageId={7} pageName="Atlas" target={OPEN} viewerAuthed />);
    expect(box(container)).toContain("You're signed in. If you claim Atlas, this account runs the page.");
  });

  it("switching account signs out, and the sign-in page leads back to this validator", () => {
    session.data = { user: { handle: "mara" } };
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={OPEN} viewerAuthed />);
    expect(endSession).not.toHaveBeenCalled();
    fireEvent.click(switchButton()!);
    expect(endSession.mock.calls).toEqual([["user", { callbackUrl: `/login?callbackUrl=${encodeURIComponent("/v/atlas")}` }]]);
  });

  it.each([
    ["a page that can't be claimed", UNCLAIMABLE, undefined],
    ["a member the server refuses", OPEN, entry(false, "suspended", "Your account is suspended, so you cannot claim pages.")],
  ])("names no account and offers no switch on %s, but explains claiming", (_name, target, canClaim) => {
    session.data = { user: { handle: "mara" } };
    const { container } = wrap(<ClaimCallout pageId={7} pageName="Atlas" target={target} viewerAuthed canClaim={canClaim} />);
    expect(box(container)).not.toContain("@mara");
    expect(switchButton()).toBeNull();
    const more = screen.getByRole("link", { name: "Learn more about claiming" });
    expect(more).toHaveAttribute("href", "/who-we-are#how-claiming-works");
    expect(more).not.toHaveAttribute("target");
  });

  it("the claim window names the account too, and its link keeps the claim open", () => {
    session.data = { user: { handle: "mara" } };
    wrap(<ClaimCallout pageId={7} pageName="Atlas" target={OPEN} viewerAuthed />);
    fireEvent.click(screen.getByRole("button", { name: /CLAIM THIS PAGE/ }));
    const dialog = screen.getByRole("dialog");
    expect(box(dialog)).toContain("After that, your member account @mara runs the page. The page and your account stay two separate things.");
    expect(within(dialog).getByRole("link", { name: "Learn more about claiming (opens in a new tab)" })).toHaveAttribute("target", "_blank");
  });
});
