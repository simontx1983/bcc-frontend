/** The plain sentence and the logo of a chain's Hall, and every card and page that must stay as it came. */

import { describe, expect, it, vi } from "vitest";

import type { Card, GroupDetailResponse } from "@/lib/api/types";
import { asHallCard, asHallGroup } from "@/lib/communities/hall-words";
import { asNftCollectionCard } from "@/lib/communities/nft-collection";

vi.mock("@/lib/communities/hall-logos/files", () => ({ juno: { src: "/logo/juno.png" } }));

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

describe("the network's logo", () => {
  const LOGO = "/logo/juno.png";
  const juno = (over: Record<string, unknown> = {}, dossier: Record<string, unknown> = {}) =>
    card({ name: "Juno Hall", handle: "juno-hall", bio: "Written by a person.", crest: { initials: "JH", image_url: null }, ...over }, { chain_tag: "juno", ...dossier });
  const page = (hall: Card, over: Record<string, unknown> = {}) =>
    ({ type: "hall", slug: "juno-hall", name: "Juno Hall", description: hall.bio, chain_tag: "juno", card: hall, ...over }) as unknown as GroupDetailResponse;

  it.each([null, ""])("goes on the card and the page when the server has no picture (%j), and changes nothing else", (image_url) => {
    const received = juno({ crest: { initials: "JH", image_url } });
    const expected = { ...received, crest: { initials: "JH", image_url: LOGO } };
    expect(asHallCard(received)).toEqual(expected);
    expect(asHallGroup(page(received))).toEqual({ ...page(received), card: expected });
  });

  it("goes with the plain sentence", () => {
    const received = juno({ bio: GENERATED });
    const shown = asHallGroup(page(received));
    expect(shown.description).toBe("The open community for everyone on Juno.");
    expect(shown.card.bio).toBe("The open community for everyone on Juno.");
    expect(shown.card.crest.image_url).toBe(LOGO);
  });

  it.each([
    ["the server's own picture", juno({ crest: { initials: "JH", image_url: "https://wp.example/hall.png" } })],
    ["a Hall without a logo", juno({ handle: "osmosis-hall" })],
    ["a member's community at that address", juno({}, { type: "user" })],
    ["a delegator group", juno({}, { type: "validator" })],
    ["an NFT collection", juno({}, { type: "nft" })],
    ["a validator", juno({ card_kind: "validator", community_dossier: undefined })],
  ])("%s stays as it came", (_what, received) => {
    expect(asHallCard(received)).toBe(received);
    const type = received.community_dossier?.type ?? "hall";
    const group = page(received, { type });
    expect(asHallGroup(group)).toBe(group);
  });
});
