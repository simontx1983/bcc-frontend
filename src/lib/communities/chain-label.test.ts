/**
 * One name for a chain, from the lists the site already has. A slug can come
 * from a URL (`?tab=halls&chain=constructor`), so the lookup must not answer
 * with something from an object's prototype.
 */

import { describe, expect, it } from "vitest";

import { chainOptions, communityChainLabel, shownChain } from "@/lib/communities/chain-catalog";
import { validatorPageChainLabel } from "@/lib/validators/chain-catalog";

describe("communityChainLabel", () => {
  it.each([
    ["cosmos", "Cosmos Hub"],
    ["akash", "Akash"],
    ["thorchain", "THORChain"],
    ["cryptoorgchain", "Cronos POS"],
    ["arbitrum", "Arbitrum One"],
    ["kujira", "Kujira"],
    ["bitcoin", "Bitcoin"],
  ])("%s is %s", (slug, name) => {
    expect(communityChainLabel(slug)).toBe(name);
  });

  it.each(["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf", "prototype", "made-up", ""])(
    "%j is no chain: null, never something off an object's prototype",
    (slug) => {
      expect(communityChainLabel(slug)).toBeNull();
      expect(validatorPageChainLabel(slug)).toBeNull();
    },
  );
});

describe("a switched-off chain", () => {
  it("is not shown with its Hall, and is with everything else", () => {
    expect(shownChain({ type: "hall", chain_tag: "kujira" })).toBeNull();
    expect(shownChain({ type: "hall", chain_tag: "akash" })).toBe("akash");
    for (const type of ["nft", "validator", "user", "system"]) expect(shownChain({ type, chain_tag: "kujira" })).toBe("kujira");
    expect(shownChain({ type: "hall", chain_tag: null })).toBeNull();
    expect(shownChain({ type: "hall", chain_tag: "" })).toBeNull();
    // A validator's own page still names it.
    expect(validatorPageChainLabel("kujira")).toBe("Kujira");
  });

  it("is no choice in the Halls' filter", () => {
    expect(chainOptions(["osmosis", "kujira", "akash"])).toEqual([
      { slug: "akash", label: "Akash" },
      { slug: "osmosis", label: "Osmosis" },
    ]);
  });
});
