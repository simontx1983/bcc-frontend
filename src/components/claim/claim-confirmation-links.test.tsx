/**
 * F-320 (UX scan Lows): the claim confirmation's "what's next" lines.
 * The profile line used a handle that was always null (so it never
 * showed) and printed a path instead of a link; the announcement line
 * read like a dead link. Now: a real link to your profile, and the
 * announcement line says where.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));

import { useMyValidatorClaims } from "@/hooks/useValidatorTeamsEntry";
import type * as KeplrModule from "@/lib/wallet/keplr";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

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
vi.mock("@/lib/api/wallets-endpoints", () => ({
  getMyWallets: (...a: unknown[]) => getMyWallets(...a),
}));
const claimPage = vi.fn();
vi.mock("@/lib/api/pages-endpoints", () => ({
  claimPage: (...a: unknown[]) => claimPage(...a),
}));
const getMyPages = vi.fn();
vi.mock("@/lib/api/me-validator-pages-endpoints", () => ({
  getMeValidatorPagesAsClient: (...a: unknown[]) => getMyPages(...a),
}));

import { ClaimFlow } from "@/components/claim/ClaimFlow";
import { BccApiError } from "@/lib/api/types";

const TARGET = { entity_type: "validator" as const, entity_id: 42, chain_slug: "cosmos" };
const onClose = vi.fn();
let client: QueryClient;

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
  for (const m of [connectKeplr, signKeplrChallenge, getWalletNonce, linkWallet, getMyWallets, claimPage, getMyPages, refresh, onClose]) {
    m.mockReset();
  }
  connectKeplr.mockResolvedValue({ address: "cosmos1abc", chainId: "cosmoshub-4", chainSlug: "cosmos" });
  getWalletNonce.mockResolvedValue({ message: "Sign this", nonce: "n", expires_at: "" });
  signKeplrChallenge.mockResolvedValue({ signature: "c2ln", pubKey: "cHVi" });
  linkWallet.mockResolvedValue({ wallet_link_id: 9, chain_slug: "cosmos", chain_name: "Cosmos Hub", address: "cosmos1abc" });
  claimPage.mockResolvedValue({ ok: true });
  getMyWallets.mockResolvedValue({ items: [] });
  client = new QueryClient();
});
afterEach(() => cleanup());

function renderFlow(viewer: { viewerHandle?: string | null } = { viewerHandle: "mara" }) {
  return render(
    <QueryClientProvider client={client}>
      <ClaimFlow pageId={7} pageName="Atlas Validator" {...viewer} target={TARGET} onClose={onClose} />
    </QueryClientProvider>,
  );
}

async function toSignStep() {
  fireEvent.click(screen.getByRole("button", { name: /I AM THE OPERATOR/ }));
  return screen.findByRole("button", { name: "SIGN MESSAGE" });
}


describe("the pages this member runs", () => {
  const pages = (ids: number[]) => ({
    items: ids.map((id) => ({ claim_role: "operator", claim_status: "verified", relationship: "owner", page_id: id })),
    total: ids.length,
  });
  /** Stands in for the menu and the page's own-words block: both ask this list. */
  function MyPages() {
    const list = useMyValidatorClaims(true);
    return <p>pages I run: {list.data?.items.map((row) => row.page_id).join(", ") ?? "?"}</p>;
  }
  const menu = () => render(<QueryClientProvider client={client}><MyPages /></QueryClientProvider>);

  /** The list was read (a menu was opened) before the claim, and is still fresh. */
  async function readBeforeTheClaim() {
    getMyPages.mockResolvedValue(pages([]));
    const before = menu();
    await waitFor(() => expect(getMyPages).toHaveBeenCalledTimes(1));
    await screen.findByText("pages I run:");
    before.unmount();
    getMyPages.mockResolvedValue(pages([7]));
  }

  it("a claimed page is in the list at once, though the list was read just before", async () => {
    await readBeforeTheClaim();
    renderFlow();
    fireEvent.click(await toSignStep());
    await screen.findByText("✓ VERIFIED");
    menu();
    expect(await screen.findByText("pages I run: 7")).toBeInTheDocument();
  });

  it("also when the window was gone before the server answered", async () => {
    await readBeforeTheClaim();
    let answer: (v: unknown) => void = () => undefined;
    claimPage.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const flow = renderFlow();
    fireEvent.click(await toSignStep());
    await waitFor(() => expect(claimPage).toHaveBeenCalledTimes(1));
    flow.unmount();
    answer({ ok: true });
    await waitFor(() => expect(client.getQueryState(["me", "validator-pages", "claims"])?.isInvalidated).toBe(true));
    menu();
    expect(await screen.findByText("pages I run: 7")).toBeInTheDocument();
  });

  it("a refused claim changes nothing: the list isn't read again", async () => {
    await readBeforeTheClaim();
    claimPage.mockRejectedValue({ code: "bcc_forbidden", data: { reason: "not_operator" } });
    renderFlow();
    fireEvent.click(await toSignStep());
    await screen.findByRole("alert");
    menu();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(getMyPages).toHaveBeenCalledTimes(1);
  });
});

describe("claim confirmation — what's next", () => {
  it("links to your profile and says where to post the first announcement", async () => {
    renderFlow();
    fireEvent.click(await toSignStep());
    // The confirmation's own marker (other steps also say "yours").
    expect(await screen.findByText("✓ VERIFIED")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Atlas Validator is claimed." })).toBeInTheDocument();
    expect(screen.getByRole("status").textContent?.replace(/\s+/g, " ")).toContain(
      "Your member account @mara runs this page now. You can describe the validator in your own words and post announcements.",
    );
    expect(screen.getByRole("link", { name: "Visit your profile" })).toHaveAttribute("href", "/u/me");
    expect(screen.getByText(/Post your first announcement from this page\./)).toBeInTheDocument();
    expect(screen.queryByText(/\/u\/null/)).toBeNull();
    // It closes the window: you are still on the validator's page.
    fireEvent.click(screen.getByRole("button", { name: "BACK TO THE PAGE" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  /** The page around it, with the button that opens the window. */
  function Page() {
    const [open, setOpen] = useState(false);
    return (
      <main id="main" tabIndex={-1}>
        <button type="button" onClick={() => setOpen(true)}>CLAIM THIS PAGE</button>
        {open && <ClaimFlow pageId={7} pageName="Atlas Validator" target={TARGET} onClose={() => setOpen(false)} />}
      </main>
    );
  }
  function openPage(): HTMLElement {
    render(<QueryClientProvider client={client}><Page /></QueryClientProvider>);
    const claim = screen.getByRole("button", { name: "CLAIM THIS PAGE" });
    claim.focus();
    fireEvent.click(claim);
    return claim;
  }

  it("closed after the claim, the focus is on the page: the claim button is about to go", async () => {
    openPage();
    fireEvent.click(await toSignStep());
    fireEvent.click(await screen.findByRole("button", { name: "BACK TO THE PAGE" }));
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it.each([
    ["the page is claimed already", { code: "bcc_conflict" }],
    ["the account is suspended", { code: "bcc_forbidden", data: { reason: "suspended" } }],
    ["BCC can't prove an operator on this chain", { code: "bcc_forbidden", data: { reason: "not_claimable" } }],
  ])("refused because %s, the focus is on the page too", async (_name, error) => {
    claimPage.mockRejectedValue(error);
    openPage();
    fireEvent.click(await toSignStep());
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it("a suspended account, refused while linking the wallet: on the page too", async () => {
    linkWallet.mockRejectedValue(
      new BccApiError("bcc_forbidden", "x", 403, {
        error: { code: "bcc_forbidden", message: "x", status: 403, data: { reason_code: "account_suspended" } },
      } as never),
    );
    openPage();
    fireEvent.click(await toSignStep());
    await screen.findByRole("alert");
    expect(claimPage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it.each([
    ["this wallet isn't the operator's", { code: "bcc_forbidden", data: { reason: "not_operator" } }],
    ["the page can't be claimed this way", { code: "bcc_forbidden", data: { reason: "entity_not_bound" } }],
    ["the server failed", { code: "bcc_internal_error" }],
  ])("the wallet is linked but the claim refused (%s): back on the claim button", async (_name, error) => {
    claimPage.mockRejectedValue(error);
    const claim = openPage();
    fireEvent.click(await toSignStep());
    await screen.findByRole("alert");
    expect(linkWallet).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(claim).toHaveFocus();
    // The linked wallet still brings the page up to date.
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("the wallet belongs to another account: back on the claim button", async () => {
    linkWallet.mockRejectedValue({ code: "bcc_conflict" });
    const claim = openPage();
    fireEvent.click(await toSignStep());
    await screen.findByRole("alert");
    expect(claimPage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(claim).toHaveFocus();
  });

  it("closed without a claim, it is back on the claim button", async () => {
    const claim = openPage();
    await toSignStep();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(claim).toHaveFocus();
  });

  it.each([["none passed", {}], ["null", { viewerHandle: null }]])(
    "without a handle (%s) the sentences still read whole",
    async (_name, viewer) => {
      renderFlow(viewer);
      expect(screen.getByRole("dialog").textContent).toContain("After that, your member account runs the page.");
      fireEvent.click(await toSignStep());
      expect(await screen.findByText("✓ VERIFIED")).toBeInTheDocument();
      const text = screen.getByRole("status").textContent?.replace(/\s+/g, " ") ?? "";
      expect(text).toContain("Your member account runs this page now.");
      expect(text).not.toMatch(/@|null|undefined/);
    },
  );
});
