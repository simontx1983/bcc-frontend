import { describe, expect, it } from "vitest";

import { DEFAULT_VALIDATOR_FILTERS, validatorListHref } from "@/lib/directory/validator-list-url";
import { looksLikeWholeAddress } from "@/lib/directory/whole-address";

// All made up.
const ADDRESSES: ReadonlyArray<[string, string]> = [
  ["Cosmos, a validator", "cosmosvaloper1madeupmadeupmadeupmadeupmadeupmadeupmade"],
  ["Cosmos, an account, the shortest", `cosmos1${"q".repeat(38)}`],
  ["THORChain", `thor1${"z7".repeat(19)}`],
  ["Cosmos, in capitals", `COSMOS1${"Q".repeat(38)}`],
  ["Solana, Polkadot", "MadeUpNodeMadeUpNodeMadeUpNodeMadeUpNode11"],
  ["the shortest and the longest of those", "M".repeat(32)],
  ["the shortest and the longest of those", "M".repeat(50)],
  ["NEAR", "made-up.pool.near"],
  ["NEAR, 64 hex characters", "0a".repeat(32)],
  ["Ethereum", `0x${"aB".repeat(20)}`],
  ["with spaces around it", "  made-up.near \n"],
];

const NAMES = [
  "", " ", "Made up validator", "cosmosvaloper1", "near", ".near", "Everstake", "0x", "0xMadeUp", "P2P.org",
  "MadeUpNode MadeUpNodeMadeUpNodeMadeUpNode11",
  `cosmos1${"q0".repeat(18)}`, "M".repeat(31), "M".repeat(51), "0a".repeat(31), `0x${"a".repeat(39)}`,
];

describe("a text that looks like a whole address", () => {
  it.each(ADDRESSES)("%s: %s", (_kind, text) => {
    expect(looksLikeWholeAddress(text)).toBe(true);
    // Everything else about the list keeps its place in the URL.
    expect(validatorListHref({ ...DEFAULT_VALIDATOR_FILTERS, q: text, chain: "cosmos" }, 2)).toBe(
      "/explore/validators?chain=cosmos&page=2",
    );
  });

  it.each(NAMES)("not %j", (text) => {
    expect(looksLikeWholeAddress(text)).toBe(false);
    const q = new URL(validatorListHref({ ...DEFAULT_VALIDATOR_FILTERS, q: text }), "https://bcc.example").searchParams.get("q");
    expect(q).toBe(text === "" ? null : text);
  });
});
