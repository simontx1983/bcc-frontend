/**
 * One name for a chain, from the lists the site already has. A slug can come
 * from a URL (`?tab=halls&chain=constructor`), so the lookup must not answer
 * with something from an object's prototype.
 */

import { describe, expect, it } from "vitest";

import { communityChainLabel } from "@/lib/communities/chain-catalog";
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
