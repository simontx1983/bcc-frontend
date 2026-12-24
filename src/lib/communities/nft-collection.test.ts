/**
 * An NFT collection is shown in its own words: one card and one page per
 * collection, whatever the server's record of the holders' group is called.
 */
import { describe, expect, it } from "vitest";

import type { Card, GroupDetailResponse } from "@/lib/api/types";

import { asNftCollectionCard, asNftCollectionGroup, nftCollectionName, ownNfts } from "./nft-collection";

const card = (over: object = {}) =>
  ({
    name: "Holders: Sample Apes",
    handle: "holders-sample-apes",
    kicker: "HOLDER GROUP",
    bio: "On-chain verified holders of Sample Apes. Auto-managed.",
    card_kind: "community",
    crest: { initials: "HS", image_url: "https://img.example/a.png" },
    links: { self: "/communities/holders-sample-apes" },
    community_dossier: { type: "nft" },
    ...over,
  }) as unknown as Card;

const group = (over: object = {}) =>
  ({
    type: "nft",
    name: "Holders: Sample Apes",
    slug: "holders-sample-apes",
    description: "On-chain verified holders of Sample Apes. Auto-managed.",
    card: card(),
    ...over,
  }) as unknown as GroupDetailResponse;

describe("nftCollectionName", () => {
  it.each([
    ["Holders: Sample Apes", "Sample Apes"],
    ["Holders:Sample Apes", "Sample Apes"],
    // The server drops the word with a later release: the same name then.
    ["Sample Apes", "Sample Apes"],
    // Only at the front, and never down to nothing.
    ["Stake Holders: Club", "Stake Holders: Club"],
    ["Holders: ", "Holders: "],
  ])("%s → %s", (stored, shown) => expect(nftCollectionName(stored)).toBe(shown));
});

describe("ownNfts", () => {
  it.each([
    [{ min_balance_display: "1 NFT" }, "Own 1 NFT"],
    [{ min_balance_display: "3 NFTs" }, "Own 3 NFTs"],
    [{ min_balance_display: null }, "Own an NFT"],
    [{ min_balance_display: "" }, "Own an NFT"],
    [null, "Own an NFT"],
  ])("%j → %s", (stats, words) => expect(ownNfts(stats)).toBe(words));
});

describe("asNftCollectionCard", () => {
  it("the collection's name, kind and initials; no address as a name; no generated text", () => {
    expect(asNftCollectionCard(card())).toEqual({
      ...card(),
      name: "Sample Apes",
      kicker: "NFT COLLECTION",
      handle: "",
      bio: "",
      crest: { initials: "SA", image_url: "https://img.example/a.png" },
    });
  });

  it("keeps a description someone wrote", () => {
    expect(asNftCollectionCard(card({ bio: "Apes that sample things." })).bio).toBe("Apes that sample things.");
  });

  it.each([
    ["a validator's community", { community_dossier: { type: "validator" } }],
    ["a member's community", { community_dossier: { type: "user" } }],
    ["a page's own card", { card_kind: "creator", community_dossier: null }],
  ])("%s is the very same card", (_what, over) => {
    const other = card(over);
    expect(asNftCollectionCard(other)).toBe(other);
  });
});

describe("asNftCollectionGroup", () => {
  it("name, card and a plain sentence instead of the generated one; the address stays", () => {
    const shown = asNftCollectionGroup(group());
    expect(shown.name).toBe("Sample Apes");
    expect(shown.slug).toBe("holders-sample-apes");
    expect(shown.description).toBe("The community for people who own Sample Apes.");
    expect(shown.card.name).toBe("Sample Apes");
  });

  it("keeps a description someone wrote, and an empty one", () => {
    expect(asNftCollectionGroup(group({ description: "Our own words." })).description).toBe("Our own words.");
    expect(asNftCollectionGroup(group({ description: null })).description).toBeNull();
  });

  it("any other group is the very same object", () => {
    const other = group({ type: "validator" });
    expect(asNftCollectionGroup(other)).toBe(other);
  });
});
