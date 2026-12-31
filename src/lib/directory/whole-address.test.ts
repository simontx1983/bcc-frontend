import { describe, expect, it } from "vitest";

import { DEFAULT_VALIDATOR_FILTERS, validatorListHref } from "@/lib/directory/validator-list-url";
import { holdsWholeAddress } from "@/lib/directory/whole-address";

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
  ["in a link", "https://explorer.example/cosmos/validators/cosmosvaloper1madeupmadeupmadeupmadeupmadeupmadeupmade?tab=votes"],
  ["a NEAR name in a link", "https://explorer.example/made-up.pool.near/staking"],
  ["in quotes, with a comma", `"0x${"ab".repeat(20)}",`],
  ["with a word before it", `validator ${"M".repeat(43)}`],
  ["a character too many", `0x${"ab".repeat(20)}c`],
  ["twice", "MadeUpNode11".repeat(8)],
  ["an invisible character in front", `\u200b0x${"ab".repeat(20)}`],
];

const NAMES = [
  "", " ", "Made up validator", "cosmosvaloper1", "near", ".near", "Everstake", "0x", "0xMadeUp", "P2P.org",
  "MadeUpNode MadeUpNode-MadeUpNode.MadeUpNode11", "M".repeat(31), `${"M".repeat(31)} ${"M".repeat(31)}`, "made-up.nearby", "Made up .near",
];

describe("a text that holds a whole address", () => {
  it.each(ADDRESSES)("%s: %s", (_kind, text) => {
    expect(holdsWholeAddress(text)).toBe(true);
    // Everything else about the list keeps its place in the URL.
    expect(validatorListHref({ ...DEFAULT_VALIDATOR_FILTERS, q: text, chain: "cosmos" }, 2)).toBe(
      "/explore/validators?chain=cosmos&page=2",
    );
  });

  it.each(NAMES)("not %j", (text) => {
    expect(holdsWholeAddress(text)).toBe(false);
    const q = new URL(validatorListHref({ ...DEFAULT_VALIDATOR_FILTERS, q: text }), "https://bcc.example").searchParams.get("q");
    expect(q).toBe(text === "" ? null : text);
  });
});
