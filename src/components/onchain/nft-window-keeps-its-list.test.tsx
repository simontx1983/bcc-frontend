/**
 * The NFT window keeps the list, and what the member ticked in it.
 *
 * The full list may be read ten times a minute, so a tick changes its one
 * tile in the list the window holds and reads nothing again. When a read
 * does fail, or is refused for being too fast, the list and the ticks stay.
 *
 * Real hooks and a real query cache; only the server calls are stand-ins.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type NftPickerItem, type NftPickerResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const api = vi.hoisted(() => ({
  getNftPicker: vi.fn(),
  listNftSelections: vi.fn(),
  saveNftSelection: vi.fn(),
  deleteNftSelection: vi.fn(),
  refreshNftHoldings: vi.fn(),
  reorderNftSelections: vi.fn(),
  getChains: vi.fn(),
}));
vi.mock("@/lib/api/nft-selections-endpoints", () => api);
vi.mock("@/lib/api/chains-endpoints", () => ({ getChains: api.getChains }));

import { NftPickerModal } from "@/components/onchain/NftPickerModal";
import { NftShowcaseSettings } from "@/components/onchain/NftShowcaseSettings";
import { refreshAfterWalletChange } from "@/hooks/refresh-after-wallet-change";
import { NFT_PICKER_QUERY_KEY_ROOT, NFT_SELECTIONS_QUERY_KEY_ROOT } from "@/hooks/useNftSelections";

const TILES = 12;
const TOO_FAST = () => new BccApiError("bcc_rate_limited", "raw server text", 429, null);

function item(n: number, overrides: Partial<NftPickerItem> = {}): NftPickerItem {
  return {
    chain_id: 3,
    contract_address: "0xAbC",
    token_id: String(n),
    wallet_link_id: 3,
    is_selected: false,
    name: `Hammer ${n}`,
    collection_name: "Tools",
    image_url: null,
    ...overrides,
  };
}

function answer(items: NftPickerItem[], refreshedAt: Record<string, string> = {}): NftPickerResponse {
  return {
    items,
    truncated: false,
    wallets_checked: 1,
    wallets_truncated: 0,
    selected_keys: {},
    refreshed_at: refreshedAt,
    meta: { indexer_state: {}, indexer_state_label: {} },
  };
}

const twelve = () => Array.from({ length: TILES }, (_, i) => item(i + 1));

let client: QueryClient;

async function open(items: NftPickerItem[] = twelve(), refreshedAt?: Record<string, string>) {
  api.getNftPicker.mockResolvedValueOnce(answer(items, refreshedAt));
  render(
    <QueryClientProvider client={client}>
      <NftPickerModal onClose={() => undefined} />
    </QueryClientProvider>,
  );
  await screen.findAllByRole("checkbox");
}

const tile = (n: number) =>
  screen.getByRole("checkbox", { name: new RegExp(`^(Add|Remove) Hammer ${n} `) });

async function tick(n: number, expected = true) {
  fireEvent.click(tile(n));
  await waitFor(() => expect(tile(n)).toHaveAttribute("aria-checked", String(expected)));
  await waitFor(() => expect(tile(n)).toBeEnabled());
}

// Dialog reads usePrefersReducedMotion; jsdom ships no matchMedia.
beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  for (const fn of Object.values(api)) fn.mockReset();
  api.saveNftSelection.mockResolvedValue({ ok: true, id: 1 });
  api.deleteNftSelection.mockResolvedValue({ ok: true });
  api.listNftSelections.mockResolvedValue({ items: [] });
  api.getChains.mockResolvedValue([{ id: 3, slug: "ethereum", name: "Ethereum" }]);
});

afterEach(() => {
  cleanup();
});

describe("ticking", () => {
  it("ticks twelve tiles in a row on one read of the list", async () => {
    await open();

    for (let n = 1; n <= TILES; n++) await tick(n);

    expect(api.saveNftSelection).toHaveBeenCalledTimes(TILES);
    expect(api.getNftPicker).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("takes a tick out again", async () => {
    await open();

    await tick(4);
    await tick(4, false);

    expect(api.deleteNftSelection).toHaveBeenCalledWith({
      chain_id: 3,
      contract_address: "0xAbC",
      token_id: "4",
    });
    expect(api.getNftPicker).toHaveBeenCalledTimes(1);
  });

  it("changes nothing when the server refuses the tick", async () => {
    await open();
    api.saveNftSelection.mockRejectedValueOnce(TOO_FAST());

    fireEvent.click(tile(2));

    expect(await screen.findByRole("alert")).toHaveTextContent("Easy on the clicks");
    expect(tile(2)).toHaveAttribute("aria-checked", "false");
    expect(screen.getAllByRole("checkbox")).toHaveLength(TILES);
  });

  it("reads the lists again when the server removed nothing, and says nothing else until then", async () => {
    await open([item(1, { is_selected: true }), item(2)]);
    api.deleteNftSelection.mockResolvedValueOnce({ ok: false });
    client.setQueryData(NFT_SELECTIONS_QUERY_KEY_ROOT, { items: [] });
    let finish: (value: NftPickerResponse) => void = () => undefined;
    api.getNftPicker.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));

    fireEvent.click(tile(1));

    await waitFor(() => expect(api.getNftPicker).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(tile(1)).toBeEnabled());
    expect(tile(1)).toHaveAttribute("aria-checked", "true");
    expect(client.getQueryState(NFT_SELECTIONS_QUERY_KEY_ROOT)?.isInvalidated).toBe(true);
    // Somebody else's tab had removed it already.
    await act(async () => finish(answer([item(1), item(2)])));
    await waitFor(() => expect(tile(1)).toHaveAttribute("aria-checked", "false"));
  });

  it("reads the saved showcase again, for the list behind the window", async () => {
    client.setQueryData(NFT_SELECTIONS_QUERY_KEY_ROOT, { items: [] });
    await open();

    await tick(1);

    expect(client.getQueryState(NFT_SELECTIONS_QUERY_KEY_ROOT)?.isInvalidated).toBe(true);
  });
});

describe("a read that fails while the list is open", () => {
  it.each([
    ["refused for being too fast", TOO_FAST(), "Loading too fast"],
    ["the server is not available", new BccApiError("bcc_unavailable", "raw", 503, null), "temporarily unavailable"],
    ["no connection", new TypeError("Failed to fetch"), "Couldn't load your holdings"],
  ])("keeps the list and the ticks: %s", async (_why, failure, message) => {
    await open();
    await tick(1);
    await tick(7);

    api.getNftPicker.mockRejectedValueOnce(failure);
    await act(async () => {
      await client.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getAllByRole("checkbox")).toHaveLength(TILES);
    expect(tile(1)).toHaveAttribute("aria-checked", "true");
    expect(tile(7)).toHaveAttribute("aria-checked", "true");
    expect(tile(2)).toHaveAttribute("aria-checked", "false");
    // And the member can go on.
    await tick(2);
  });

  it("keeps the list and the ticks when REFRESH is refused", async () => {
    await open();
    await tick(5);
    api.getNftPicker.mockRejectedValueOnce(TOO_FAST());

    fireEvent.click(screen.getByRole("button", { name: /REFRESH HOLDINGS/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Cooling off");
    expect(screen.getAllByRole("checkbox")).toHaveLength(TILES);
    expect(tile(5)).toHaveAttribute("aria-checked", "true");
  });

  it.each(["rest_forbidden", "bcc_forbidden"])("takes the list away when the server says no (%s)", async (code) => {
    await open();
    api.getNftPicker.mockRejectedValueOnce(new BccApiError(code, "raw", 403, null));

    await act(async () => {
      await client.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT });
    });

    await waitFor(() => expect(screen.queryAllByRole("checkbox")).toHaveLength(0));
  });

  it("shows the message alone when the first load fails", async () => {
    api.getNftPicker.mockRejectedValueOnce(TOO_FAST());
    render(
      <QueryClientProvider client={client}>
        <NftPickerModal onClose={() => undefined} />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Loading too fast");
    expect(screen.queryByText("No holdings detected.")).toBeNull();
  });
});

describe("a tick doesn't make an old list new", () => {
  const list = () => client.getQueryState([...NFT_PICKER_QUERY_KEY_ROOT, "cached"]);

  it("keeps the time of the last read", async () => {
    await open();
    const readAt = Date.now() - 50_000;
    client.setQueryData([...NFT_PICKER_QUERY_KEY_ROOT, "cached"], answer(twelve()), { updatedAt: readAt });

    await tick(1);

    expect(list()?.dataUpdatedAt).toBe(readAt);
    expect(list()?.isInvalidated).toBe(false);
  });

  it("stays due for a new read when the last one was refused, without asking at once", async () => {
    await open();
    api.getNftPicker.mockRejectedValueOnce(TOO_FAST());
    await act(async () => {
      await client.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT });
    });

    await tick(1);
    await tick(2);

    expect(list()?.isInvalidated).toBe(true);
    expect(api.getNftPicker).toHaveBeenCalledTimes(2);
  });
});

describe("a tick that lands while the list is being read", () => {
  it("survives a REFRESH whose answer is older", async () => {
    await open();
    let finish: (value: NftPickerResponse) => void = () => undefined;
    api.getNftPicker.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));

    fireEvent.click(screen.getByRole("button", { name: /REFRESH HOLDINGS/ }));
    await tick(3);
    await act(async () => finish(answer(twelve())));

    await screen.findByRole("button", { name: /REFRESH HOLDINGS/ });
    expect(tile(3)).toHaveAttribute("aria-checked", "true");
  });

  it("does not carry a tick from before the REFRESH over a newer answer", async () => {
    await open();
    await tick(3);
    api.getNftPicker.mockResolvedValueOnce(answer(twelve()));

    fireEvent.click(screen.getByRole("button", { name: /REFRESH HOLDINGS/ }));

    await waitFor(() => expect(tile(3)).toHaveAttribute("aria-checked", "false"));
  });

  it("asks once more when an ordinary read was on its way", async () => {
    await open();
    api.getNftPicker.mockReturnValueOnce(new Promise(() => undefined));
    act(() => void client.invalidateQueries({ queryKey: NFT_PICKER_QUERY_KEY_ROOT }));
    await waitFor(() => expect(api.getNftPicker).toHaveBeenCalledTimes(2));
    api.getNftPicker.mockResolvedValueOnce(answer([item(3, { is_selected: true })]));

    fireEvent.click(tile(3));

    await waitFor(() => expect(api.getNftPicker).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.getAllByRole("checkbox")).toHaveLength(1));
    expect(tile(3)).toHaveAttribute("aria-checked", "true");
  });
});

describe("the two lines of small print", () => {
  const ago = (seconds: number) =>
    new Date(Date.now() - seconds * 1000).toISOString().slice(0, 19).replace("T", " ");

  it.each([
    [5, /^SYNCED JUST NOW$/],
    [5 * 60 + 5, /^SYNCED 5M AGO$/],
    [3 * 86400 + 60, /^SYNCED 3D AGO$/],
    [40 * 86400, /^SYNCED (?!.*AGO).+$/],
  ])("%i seconds ago", async (seconds, line) => {
    await open(twelve(), { 3: ago(seconds) });

    expect(screen.getByText(/^SYNCED/)).toHaveTextContent(line);
  });

  it("names the chain, never our own number", async () => {
    await open([item(1)]);

    expect(await screen.findByText("TOOLS · ETHEREUM")).toBeInTheDocument();
    expect(screen.queryByText(/CHAIN 3/)).toBeNull();
  });

  it("shows the collection alone while the chain is not known", async () => {
    api.getChains.mockRejectedValue(new Error("offline"));
    await open([item(1)]);

    expect(screen.getByText("TOOLS")).toBeInTheDocument();
    expect(screen.queryByText(/CHAIN/)).toBeNull();
  });
});

describe("the saved showcase behind the window", () => {
  it("claims nothing about an empty showcase after a re-read that failed", async () => {
    render(
      <QueryClientProvider client={client}>
        <NftShowcaseSettings />
      </QueryClientProvider>,
    );
    await screen.findByText("ON FLOOR // 0 ITEMS");

    api.listNftSelections.mockRejectedValueOnce(TOO_FAST());
    await act(async () => {
      await client.invalidateQueries({ queryKey: NFT_SELECTIONS_QUERY_KEY_ROOT });
    });

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/ON FLOOR/)).toBeNull();
  });

  const row = { id: 1, name: "Hammer 1", collection_name: "Tools", token_id: "1", chain_name: "Ethereum", image_url: null, explorer_url: null };

  it("keeps its tiles when a re-read fails", async () => {
    api.listNftSelections.mockResolvedValueOnce({ items: [row] });
    render(
      <QueryClientProvider client={client}>
        <NftShowcaseSettings />
      </QueryClientProvider>,
    );
    await screen.findByText("Hammer 1");

    api.listNftSelections.mockRejectedValueOnce(TOO_FAST());
    await act(async () => {
      await client.invalidateQueries({ queryKey: NFT_SELECTIONS_QUERY_KEY_ROOT });
    });

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Hammer 1")).toBeInTheDocument();
    expect(screen.getByText("ON FLOOR // 1 ITEM")).toBeInTheDocument();
  });
});

describe("after a wallet is linked or unlinked", () => {
  it("reads again everything built from the wallets", () => {
    const keys = [
      ["user", "sam"],
      ["users", "sam", "groups"],
      [...NFT_PICKER_QUERY_KEY_ROOT, "cached"],
      [...NFT_SELECTIONS_QUERY_KEY_ROOT],
      ["collection-stances", "panel"],
    ];
    for (const key of keys) client.setQueryData(key, {});
    client.setQueryData(["chains"], []);

    refreshAfterWalletChange(client);

    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated, key.join("/")).toBe(true);
    expect(client.getQueryState(["chains"])?.isInvalidated).toBe(false);
  });
});
