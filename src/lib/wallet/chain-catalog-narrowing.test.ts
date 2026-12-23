/**
 * GET /chains narrows the wallet picker; it never widens it.
 *
 * `WALLET_CHAIN_CATALOG` is the client's signing-capability map (a chain with
 * no entry has no signing flow). `groupedWalletChains(enabledSlugs)` drops
 * what the server has not enabled and adds nothing, and with no usable
 * server list it returns the whole catalog, so sign-in and wallet linking
 * never depend on the endpoint.
 */

import { describe, expect, it } from "vitest";

import {
  findWalletChain,
  groupedWalletChains,
  resolveWalletChainSlug,
  WALLET_CHAIN_CATALOG,
} from "@/lib/wallet/chain-catalog";

const slugsOf = (groups: ReturnType<typeof groupedWalletChains>) => groups.flatMap((g) => g.options.map((o) => o.slug));
const ALL = WALLET_CHAIN_CATALOG.map((c) => c.slug);

describe("groupedWalletChains(enabledSlugs)", () => {
  it("no server list (not loaded, errored, 429): the whole catalog", () => {
    expect(slugsOf(groupedWalletChains())).toEqual(ALL);
    expect(slugsOf(groupedWalletChains(null))).toEqual(ALL);
  });

  it("drops a chain the server has not enabled, keeping the catalog's order and groups", () => {
    const enabled = new Set(ALL.filter((s) => s !== "bsc" && s !== "juno"));
    const groups = groupedWalletChains(enabled);
    expect(slugsOf(groups)).toEqual(ALL.filter((s) => s !== "bsc" && s !== "juno"));
    expect(groups.map((g) => g.chainType)).toEqual(["evm", "solana", "cosmos", "polkadot"]);
  });

  it("a whole group the server turned off disappears (no empty <optgroup>)", () => {
    const groups = groupedWalletChains(new Set(ALL.filter((s) => s !== "polkadot")));
    expect(groups.map((g) => g.chainType)).toEqual(["evm", "solana", "cosmos"]);
  });

  it("never adds a chain the client cannot sign for, whatever the server enables", () => {
    // Slugs a real /chains answer carries that have no signing flow here.
    const enabled = new Set([...ALL, "near", "bitcoin", "kujira", "some-new-chain"]);
    expect(slugsOf(groupedWalletChains(enabled))).toEqual(ALL);
    expect(findWalletChain("near")).toBeUndefined();
    expect(findWalletChain("bitcoin")).toBeUndefined();
  });

  it("an answer that matches no catalog slug (an empty list) leaves the whole catalog", () => {
    expect(slugsOf(groupedWalletChains(new Set()))).toEqual(ALL);
    expect(slugsOf(groupedWalletChains(new Set(["near", "bitcoin"])))).toEqual(ALL);
  });

  it("signing data comes from the client entry, not from the server's tag (THORChain is Cosmos here)", () => {
    const thor = groupedWalletChains(new Set(ALL)).flatMap((g) => g.options).find((o) => o.slug === "thorchain");
    expect(thor?.chainType).toBe("cosmos");
    expect(thor?.label).toBe("THORChain");
  });

  it("narrowing leaves findWalletChain alone: a linked wallet on a disabled chain still resolves", () => {
    groupedWalletChains(new Set(["ethereum"]));
    expect(findWalletChain("bsc")?.chainType).toBe("evm");
    expect(findWalletChain("bsc")?.chainIdHex).toBe("0x38");
  });
});

describe("resolveWalletChainSlug", () => {
  const groups = groupedWalletChains(new Set(ALL.filter((s) => s !== "bsc")));

  it("keeps a slug that is still an option", () => {
    expect(resolveWalletChainSlug(groups, "base")).toBe("base");
  });

  it("replaces a slug the server turned off with the first option", () => {
    expect(resolveWalletChainSlug(groups, "bsc")).toBe("ethereum");
  });

  it("replaces an unknown slug the same way", () => {
    expect(resolveWalletChainSlug(groups, "not-a-chain")).toBe("ethereum");
  });

  it("with no options at all, hands the slug back rather than inventing one", () => {
    expect(resolveWalletChainSlug([], "bsc")).toBe("bsc");
  });
});
