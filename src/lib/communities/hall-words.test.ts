/** The plain sentence of a chain's Hall, and every card and page that must stay as it came. */

import { describe, expect, it } from "vitest";

import type { Card, GroupDetailResponse } from "@/lib/api/types";
import { asHallCard, asHallGroup } from "@/lib/communities/hall-words";
import { asNftCollectionCard } from "@/lib/communities/nft-collection";

const GENERATED = "The Akash union hall — an open floor for everyone on Akash. Auto-managed.";
const SENTENCE = "The open community for everyone on Akash.";

function card(over: Record<string, unknown> = {}, dossier: Record<string, unknown> = {}): Card {
  return {
    card_kind: "community",
    name: "Akash Hall",
    bio: GENERATED,
    kicker: "HALL",
    crest: { initials: "AH" },
    community_dossier: { type: "hall", chain_tag: "akash", ...dossier },
    ...over,
  } as unknown as Card;
}

describe("asHallCard", () => {
  it("changes the generated sentence and nothing else", () => {
    expect(asHallCard(card())).toEqual({ ...card(), bio: SENTENCE });
  });

  it.each([
    ["a description someone wrote", card({ bio: "Ask us about deployments." })],
    ["no description", card({ bio: "" })],
    ["a topic Hall", card({ name: "DeFi Hall" }, { chain_tag: null })],
    ["a Hall whose chain is switched off", card({ name: "Kujira Hall", bio: "The Kujira union hall — an open floor for everyone on Kujira. Auto-managed." }, { chain_tag: "kujira" })],
    ["a member's community", card({}, { type: "user" })],
    ["a delegator group", card({}, { type: "validator" })],
    ["an NFT collection", card({}, { type: "nft" })],
    ["a card without its community part", card({ community_dossier: null })],
    ["a validator", card({ card_kind: "validator", community_dossier: undefined })],
    ["a project", card({ card_kind: "project", community_dossier: undefined })],
    ["a member", card({ card_kind: "member", community_dossier: undefined })],
  ])("leaves %s as it came", (_what, received) => {
    expect(asHallCard(received)).toBe(received);
  });

  it("CardFactory's two steps leave every card alone that is neither a collection nor a chain's Hall", () => {
    for (const received of [
      card({ card_kind: "validator", community_dossier: undefined }),
      card({}, { type: "user" }),
      card({}, { type: "validator" }),
    ]) {
      expect(asHallCard(asNftCollectionCard(received))).toBe(received);
    }
    const nft = card({ name: "Holders: Sample Apes" }, { type: "nft" });
    expect(asHallCard(asNftCollectionCard(nft))).toEqual(asNftCollectionCard(nft));
  });
});

describe("asHallGroup", () => {
  const group = (over: Record<string, unknown> = {}) =>
    ({ type: "hall", name: "Akash Hall", description: GENERATED, chain_tag: "akash", card: card(), ...over }) as unknown as GroupDetailResponse;

  it("puts the sentence on the page and on its card", () => {
    const shown = asHallGroup(group());
    expect(shown.description).toBe(SENTENCE);
    expect(shown.card.bio).toBe(SENTENCE);
  });

  it.each([
    ["its own words", { description: "Ask us about deployments." }],
    ["no description", { description: null }],
    ["a switched-off chain", { chain_tag: "kujira" }],
    ["no chain", { chain_tag: null }],
    ["another kind", { type: "user" }],
  ])("leaves a group with %s as it came", (_what, over) => {
    const received = group(over);
    expect(asHallGroup(received)).toBe(received);
  });
});
