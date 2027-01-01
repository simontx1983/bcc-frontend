/**
 * Wallets section: honest read failures, a real Copy, a real confirmation.
 *
 * Three defects this pins shut:
 *
 *   1. A failed wallet load rendered a bare sentence telling the user to
 *      "Refresh and try again" — which would have discarded every other
 *      unsaved form on the Account tab. The query is an ordinary
 *      useQuery, so a real in-place retry was always available.
 *   2. A failure must never fall through to "No wallets linked yet",
 *      which would claim the account has none.
 *   3. Unlink confirmed by swapping the row's own button for CANCEL /
 *      CONFIRM UNLINK. That unmounted the trigger (dropping focus to
 *      <body>), trapped nothing, ignored Escape, and guarded double
 *      submits only with `isPending`, which lags a render.
 *
 * Plus the new Copy affordance: the address stays visually truncated, so
 * the clipboard must receive the WHOLE thing.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// These tests are about sign-in / linking, not GET /chains: give the picker
// the whole signing catalog, as it has before (or without) the server list.
vi.mock("@/hooks/useWalletChainGroups", async () => {
  const { groupedWalletChains } = await import("@/lib/wallet/chain-catalog");
  const data = groupedWalletChains();
  return { useWalletChainGroups: () => ({ data, isLoading: false, error: null, isFallback: true }) };
});

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// Keep the wallet-linking machinery and the collection panel out of it —
// this file is about reads, copy and unlink.
vi.mock("@/lib/wallet/linkFlow", () => ({
  runLinkFlow: vi.fn(),
  humanizeLinkError: () => "Wallet unavailable.",
}));
vi.mock("@/components/onchain/CollectionStancePanel", () => ({
  CollectionStancePanel: () => null,
}));

const walletsState = {
  data: undefined as unknown,
  isLoading: false,
  isError: false,
};
const walletsRefetch = vi.fn();
const unlinkMutate = vi.fn();
const unlinkState = { isPending: false };
// `| undefined` explicitly: exactOptionalPropertyTypes forbids assigning
// a possibly-undefined callback into a plain optional property.
const unlinkHandlers: {
  onSuccess?: (() => void) | undefined;
  onError?: ((e: unknown) => void) | undefined;
} = {};

vi.mock("@/hooks/useWallets", () => ({
  MY_WALLETS_QUERY_KEY: ["bcc", "me", "wallets"],
  useMyWallets: () => ({ ...walletsState, refetch: walletsRefetch }),
  useUnlinkWallet: (o: { onSuccess?: () => void; onError?: (e: unknown) => void } = {}) => {
    unlinkHandlers.onSuccess = o.onSuccess;
    unlinkHandlers.onError = o.onError;
    return { mutate: unlinkMutate, isPending: unlinkState.isPending, variables: undefined };
  },
}));
vi.mock("@/hooks/useRecoveryEmail", () => ({
  useRequestRecoveryEmail: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }),
  useVerifyRecoveryEmail: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }),
}));

import { WalletsSection } from "@/components/settings/WalletsSection";
import { BccApiError, type LinkedWallet } from "@/lib/api/types";

const FULL_ADDRESS = "0x1234567890abcdef1234567890abcdef12345678";
const SECOND_ADDRESS = "0xfedcba0987654321fedcba0987654321fedcba09";

function walletsPayload() {
  return {
    items: [
      {
        id: 11,
        chain_slug: "base",
        chain_name: "Base",
        wallet_address: FULL_ADDRESS,
        verified: true,
        is_primary: true,
        created_at: "2026-08-01 10:00:00",
        explorer_url: "",
        ends_pages: [] as LinkedWallet["ends_pages"],
      },
      {
        id: 22,
        chain_slug: "ethereum",
        chain_name: "Ethereum",
        wallet_address: SECOND_ADDRESS,
        verified: true,
        is_primary: false,
        created_at: "2026-08-02 10:00:00",
        explorer_url: "",
        ends_pages: [] as LinkedWallet["ends_pages"],
      },
    ],
    recovery: { has_recovery_email: true, verified_wallet_count: 2 },
  };
}

function renderSection() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <WalletsSection />
    </QueryClientProvider>,
  );
}

let clipboardText: string | null = null;
let clipboardShouldFail = false;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    value: () => {}, writable: true, configurable: true,
  });
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: (t: string) => {
        if (clipboardShouldFail) return Promise.reject(new Error("denied"));
        clipboardText = t;
        return Promise.resolve();
      },
    },
    configurable: true,
  });
});

beforeEach(() => {
  walletsState.data = walletsPayload();
  walletsState.isLoading = false;
  walletsState.isError = false;
  walletsRefetch.mockReset();
  // Unlink reads the list again first; by default it answers what's on screen.
  walletsRefetch.mockImplementation(async () => ({ isSuccess: true, data: walletsState.data }));
  unlinkMutate.mockReset();
  unlinkState.isPending = false;
  clipboardText = null;
  clipboardShouldFail = false;
  // execCommand fallback inside useCopyConfirm.
  (document as unknown as { execCommand: () => boolean }).execCommand = () => !clipboardShouldFail;
});
afterEach(cleanup);

const EMPTY_COPY = /No wallets linked yet/i;

/** Polite regions with something in them — an empty one announces nothing. */
const populatedStatuses = () =>
  [...document.querySelectorAll('[role="status"]')].filter(
    (n) => (n.textContent ?? "").trim() !== "",
  );

// ─────────────────────────────────────────────────────────────────────
// Reads
// ─────────────────────────────────────────────────────────────────────

describe("Refresh holdings placement", () => {
  it("is offered once a wallet is linked", () => {
    renderSection();
    expect(screen.getByRole("button", { name: "Refresh holdings" })).toBeDefined();
  });

  it("is not offered on the empty state, where there is nothing to refresh", () => {
    walletsState.data = { items: [], recovery: { has_recovery_email: true, verified_wallet_count: 0 } };
    renderSection();
    expect(screen.getByText(EMPTY_COPY)).toBeDefined();
    expect(screen.queryByRole("button", { name: "Refresh holdings" })).toBeNull();
  });
});

describe("the Account recovery box", () => {
  it.each([
    ["no verified wallet", 0, 0],
    ["one", 1, 1],
    ["two", 2, 1],
  ])("%s", (_l, count, boxes) => {
    walletsState.data = {
      ...(walletsState.data as object),
      recovery: { has_recovery_email: false, verified_wallet_count: count },
    } as typeof walletsState.data;
    renderSection();
    expect(screen.queryAllByText("ACCOUNT RECOVERY")).toHaveLength(boxes);
    // The form to link a wallet is there either way.
    expect(screen.getByRole("button", { name: "Link wallet" })).toBeEnabled();
  });
});

describe("wallet reads", () => {
  it("a failed load renders LoadFailure, never the empty state", () => {
    walletsState.isError = true;
    walletsState.data = undefined;
    renderSection();
    expect(screen.queryByText(EMPTY_COPY)).toBeNull();
    expect(screen.getByText("We couldn't load your wallets.")).toBeDefined();
    // The old dead end told the user to reload the page.
    expect(document.body.textContent).not.toMatch(/Refresh and try again/i);
  });

  it("the failure's Try again re-runs the query in place", () => {
    walletsState.isError = true;
    walletsState.data = undefined;
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(walletsRefetch).toHaveBeenCalledTimes(1);
  });

  it("a CONFIRMED empty response may show the empty state", () => {
    walletsState.data = { items: [], recovery: { has_recovery_email: true, verified_wallet_count: 0 } };
    renderSection();
    expect(screen.getByText(EMPTY_COPY)).toBeDefined();
  });

  it("keeps known wallets visible when a background refetch fails", () => {
    walletsState.isError = true; // data still present
    renderSection();
    expect(screen.getByRole("button", { name: "Copy Base wallet address" })).toBeDefined();
    expect(screen.queryByText(EMPTY_COPY)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(walletsRefetch).toHaveBeenCalledTimes(1);
  });

  it("renders no second wallets heading of its own", () => {
    const { container } = renderSection();
    expect(container.textContent).not.toContain("IDENTITY · WALLETS");
  });
});

// ─────────────────────────────────────────────────────────────────────
// Copy
// ─────────────────────────────────────────────────────────────────────

describe("the day a wallet was linked", () => {
  const zone = process.env["TZ"];
  afterEach(() => {
    if (zone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = zone;
  });

  it("is the member's own day: the server's time is UTC and doesn't say so", () => {
    process.env["TZ"] = "America/Chicago";
    const payload = walletsPayload();
    // 21:00 on 31 July in Chicago, and 05:00 on 2 August.
    payload.items[0]!.created_at = "2026-08-01 02:00:00";
    walletsState.data = payload;
    renderSection();
    const day = (d: number, m: number) =>
      new Date(2026, m - 1, d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    expect(screen.getByText(`Linked ${day(31, 7)}`)).toBeInTheDocument();
    expect(screen.getByText(`Linked ${day(2, 8)}`)).toBeInTheDocument();
  });
});

describe("copy address", () => {
  it("copies the FULL address even though the display is truncated", async () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
    await waitFor(() => expect(clipboardText).toBe(FULL_ADDRESS));
    expect(clipboardText).not.toMatch(/…/);
  });

  it("names the chain so multiple rows are distinguishable", () => {
    renderSection();
    expect(screen.getByRole("button", { name: "Copy Base wallet address" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Copy Ethereum wallet address" })).toBeDefined();
  });

  it("announces success politely, once, naming the row", async () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
    await waitFor(() => expect(screen.getByText("Base address copied")).toBeDefined());
    expect(populatedStatuses()).toHaveLength(1);
  });

  it("a clipboard failure shows our wording, not the browser exception", async () => {
    clipboardShouldFail = true;
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
    await waitFor(() =>
      expect(screen.getByText("Couldn't copy the Base address.")).toBeDefined(),
    );
    expect(document.body.textContent).not.toContain("denied");
  });

  it("the announcement never contains the address itself", async () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
    await waitFor(() => expect(screen.getByText("Base address copied")).toBeDefined());
    const spoken = populatedStatuses().map((n) => n.textContent ?? "").join(" ");
    expect(spoken).not.toContain(FULL_ADDRESS);
    expect(spoken).not.toContain(FULL_ADDRESS.slice(0, 10));
  });

  // ── the defect the section-level rewrite exists to prevent ──────────
  //
  // Per-row state gave each row its own polite region and its own 1400ms
  // timer. Copying A and then B inside that window left BOTH regions
  // populated, so a screen reader announced the stale one too. One piece
  // of state means the previous outcome is STRUCTURALLY replaced.

  it("copying a SECOND wallet leaves exactly one populated region", async () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
    await waitFor(() => expect(screen.getByText("Base address copied")).toBeDefined());

    // Well inside the 1400ms confirm window — the old bug's exact timing.
    fireEvent.click(screen.getByRole("button", { name: "Copy Ethereum wallet address" }));
    await waitFor(() => expect(clipboardText).toBe(SECOND_ADDRESS));

    await waitFor(() => expect(screen.getByText("Ethereum address copied")).toBeDefined());
    expect(screen.queryByText("Base address copied")).toBeNull();
    expect(populatedStatuses()).toHaveLength(1);
  });

  it("a FAILED second copy replaces a successful first announcement", async () => {
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
    await waitFor(() => expect(screen.getByText("Base address copied")).toBeDefined());

    clipboardShouldFail = true;
    fireEvent.click(screen.getByRole("button", { name: "Copy Ethereum wallet address" }));
    await waitFor(() =>
      expect(screen.getByText("Couldn't copy the Ethereum address.")).toBeDefined(),
    );
    expect(screen.queryByText("Base address copied")).toBeNull();
    expect(populatedStatuses()).toHaveLength(1);
  });

  it("the region empties when the confirm window lapses", async () => {
    vi.useFakeTimers();
    try {
      renderSection();
      const btn = screen.getByRole("button", { name: "Copy Base wallet address" });
      await act(async () => {
        fireEvent.click(btn);
      });
      expect(screen.getByText("Base address copied")).toBeDefined();
      // useCopyConfirm holds the flag for 1400ms.
      await act(async () => {
        vi.advanceTimersByTime(1500);
      });
      expect(populatedStatuses()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a FAILURE announcement is not cleared by the success timer", async () => {
    // `copied` never goes true on failure, so the clearing effect must not
    // treat the lapsed timer as a reason to wipe an error the user has not
    // read yet.
    vi.useFakeTimers();
    try {
      clipboardShouldFail = true;
      renderSection();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
      });
      expect(screen.getByText("Couldn't copy the Base address.")).toBeDefined();
      await act(async () => {
        vi.advanceTimersByTime(3000);
      });
      expect(screen.getByText("Couldn't copy the Base address.")).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keyboard activation announces exactly as a click does", async () => {
    renderSection();
    const btn = screen.getByRole("button", { name: "Copy Ethereum wallet address" });
    btn.focus();
    expect(document.activeElement).toBe(btn);
    // A <button> turns Enter/Space into a click; fire the click the browser
    // would synthesise rather than asserting on the key event itself.
    fireEvent.keyDown(btn, { key: "Enter" });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByText("Ethereum address copied")).toBeDefined());
    expect(populatedStatuses()).toHaveLength(1);
  });

  it("unmounting mid-window logs no state-after-unmount warning", async () => {
    const errors: unknown[][] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a) => {
      errors.push(a);
    });
    try {
      const view = renderSection();
      fireEvent.click(screen.getByRole("button", { name: "Copy Base wallet address" }));
      await waitFor(() => expect(screen.getByText("Base address copied")).toBeDefined());
      view.unmount();
      // Past the 1400ms confirm timer with the tree gone.
      await new Promise((r) => setTimeout(r, 1600));
      expect(errors, `console.error during unmount: ${JSON.stringify(errors)}`).toHaveLength(0);
    } finally {
      spy.mockRestore();
    }
  });

  it("copy buttons mint no duplicate ids across rows", () => {
    renderSection();
    const ids = [...document.querySelectorAll("[id]")].map((n) => n.id);
    expect(new Set(ids).size, `duplicate id in ${ids.join(", ")}`).toBe(ids.length);
  });
});

// ─────────────────────────────────────────────────────────────────────
// Unlink
// ─────────────────────────────────────────────────────────────────────

describe("unlink", () => {
  const unlinkButtons = () => screen.getAllByRole("button", { name: "Unlink" });
  /** Press Unlink on a row and wait for the question. */
  async function ask(row: number) {
    fireEvent.click(unlinkButtons()[row] as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    // Ready once it has taken the focus: it listens for Escape from then on,
    // and knows which button to give the focus back to.
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    return dialog;
  }

  it("requires confirmation and starts no mutation on its own", async () => {
    renderSection();
    await ask(0);
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(unlinkMutate).not.toHaveBeenCalled();
  });

  it("unlinks the wallet whose row was activated, not the first one", async () => {
    renderSection();
    const dialog = await ask(1); // Ethereum, id 22
    expect(dialog.textContent).toContain("Ethereum");
    fireEvent.click(within(dialog).getByRole("button", { name: "Unlink wallet" }));
    expect(unlinkMutate).toHaveBeenCalledWith(22);
  });

  it("does not read the full address out in the confirmation", async () => {
    renderSection();
    await ask(0);
    expect(screen.getByRole("dialog").textContent).not.toContain(FULL_ADDRESS);
  });

  it("cannot double-fire from a double click", async () => {
    renderSection();
    await ask(0);
    const confirm = within(screen.getByRole("dialog")).getByRole("button", {
      name: "Unlink wallet",
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(unlinkMutate).toHaveBeenCalledTimes(1);
  });

  it("Cancel restores focus to that exact row's Unlink button", async () => {
    renderSection();
    const second = unlinkButtons()[1] as HTMLElement;
    await ask(1);
    fireEvent.click(screen.getByRole("button", { name: "Keep wallet" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(second);
  });

  it("Escape closes and restores focus", async () => {
    renderSection();
    const first = unlinkButtons()[0] as HTMLElement;
    await ask(0);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(first);
  });

  it("a failure keeps the dialog open, recoverable, with no raw server text", async () => {
    renderSection();
    await ask(0);
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Unlink wallet" }),
    );
    act(() => {
      unlinkHandlers.onError?.(
        new BccApiError("bcc_last_recovery_method", "RAW UNLINK SERVER TEXT", 409, null),
      );
    });
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toMatch(/only verified wallet/i);
    expect(document.body.textContent).not.toContain("RAW UNLINK SERVER TEXT");
    expect(within(dialog).getByRole("button", { name: /try again/i })).toBeDefined();
  });

  // ── The pages that rest on the wallet (unlink-question.ts) ──────────

  const PAGE = { name: "North Node", team_ends: false };
  /** The list as the server answers it now, with pages on the first wallet. */
  function freshList(ends: LinkedWallet["ends_pages"]) {
    const data = walletsPayload();
    (data.items[0] as { ends_pages: LinkedWallet["ends_pages"] }).ends_pages = ends;
    return { isSuccess: true, data };
  }

  it("names the page the fresh list says rests on it", async () => {
    walletsRefetch.mockResolvedValue(freshList([PAGE]));
    renderSection();
    const dialog = await ask(0);
    // Each in its own paragraph, the page before the way back.
    const paragraphs = [...dialog.querySelectorAll("p")].map((p) => p.textContent);
    expect(paragraphs.slice(-2)).toEqual([
      "This wallet proves that you run North Node. Without it you no longer own that page.",
      "You can link it again later.",
    ]);
  });

  it("can't check: it says so, and the member can still unlink", async () => {
    walletsRefetch.mockResolvedValue({ isSuccess: false, data: undefined });
    renderSection();
    const dialog = await ask(0);
    expect(dialog.textContent).toContain("We couldn't check whether this wallet proves a page you run.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Unlink wallet" }));
    expect(unlinkMutate).toHaveBeenCalledWith(11);
  });

  it("while it checks: the pressed button says so, stays focusable, and a second press reads nothing", async () => {
    let answer: (v: unknown) => void = () => {};
    walletsRefetch.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    renderSection();
    const first = unlinkButtons()[0] as HTMLButtonElement;
    first.focus();
    fireEvent.click(first);
    expect(first.textContent).toBe("Checking…");
    expect(first.getAttribute("aria-busy")).toBe("true");
    expect(first.disabled).toBe(false);
    expect(document.activeElement).toBe(first);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(unlinkButtons()).toHaveLength(1);
    fireEvent.click(first);
    expect(walletsRefetch).toHaveBeenCalledTimes(1);

    await act(async () => answer(freshList([])));
    expect(screen.getByRole("dialog")).toBeDefined();
    expect(first.textContent).toBe("Unlink");
  });

  it("only the wallet pressed last gets the question", async () => {
    const answers: ((v: unknown) => void)[] = [];
    walletsRefetch.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    renderSection();
    const [first, second] = unlinkButtons() as HTMLButtonElement[];
    fireEvent.click(first as HTMLElement);
    fireEvent.click(second as HTMLElement);
    await act(async () => answers[0]?.(freshList([PAGE])));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(second?.textContent).toBe("Checking…");
    await act(async () => answers[1]?.(freshList([PAGE])));
    expect(screen.getByRole("dialog").textContent).toContain("Ethereum");
    expect(screen.getByRole("dialog").textContent).not.toContain("North Node");
  });

  it("the words stay as they were when the list is read again behind the question", async () => {
    walletsRefetch.mockResolvedValue(freshList([PAGE]));
    const view = renderSection();
    const before = (await ask(0)).textContent;
    walletsState.data = freshList([]).data;
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <WalletsSection />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("dialog").textContent).toBe(before);
  });

  it("a wallet that is already gone gets no question, and focus stays in the list", async () => {
    renderSection();
    walletsRefetch.mockImplementation(async () => {
      const data = walletsPayload();
      data.items.shift();
      walletsState.data = data;
      return { isSuccess: true, data };
    });
    await act(async () => fireEvent.click(unlinkButtons()[0] as HTMLElement));
    await waitFor(() => expect(unlinkButtons()).toHaveLength(1));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.contains(unlinkButtons()[0] as HTMLElement)).toBe(true);
  });
});
