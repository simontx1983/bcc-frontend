/** Which NFT collection pages get an introduction, and what the record may hold. */

import { describe, expect, it } from "vitest";

import type { GroupDetailResponse } from "@/lib/api/types";
import { asNftCollectionGroup } from "@/lib/communities/nft-collection";
import { NFT_INTRODUCTIONS, nftIntroduction, nftIntroductionByline, type NftIntroductionEntry } from "@/lib/communities/nft-introductions";
import { META_DESCRIPTION_MAX } from "@/lib/seo/meta-description";

const BAD_KIDS = NFT_INTRODUCTIONS.find((e) => e.name === "Bad Kids")!;
const BABY_BEARS = NFT_INTRODUCTIONS.find((e) => e.name === "Baby Bears")!;
/** The collections whose contract the server doesn't send. */
const WITHOUT_CONTRACT = NFT_INTRODUCTIONS.filter((e) => e.contract === null);

/** The group the server sends for a collection nobody wrote a description for. */
function group(entry: NftIntroductionEntry, over: Record<string, unknown> = {}) {
  const market = entry.chain === "ethereum" ? "https://opensea.io/assets/ethereum/" : "https://www.stargaze.zone/m/";
  return {
    id: entry.groupId,
    type: "nft",
    name: `Holders: ${entry.name}`,
    description: `On-chain verified holders of ${entry.name}. Auto-managed.`,
    chain_tag: entry.chain,
    collection_stats: { marketplace: entry.contract === null ? null : { url: `${market}${entry.contract}`, label: "Market" } },
    card: { card_kind: "community", community_dossier: { type: "nft" }, name: entry.name, bio: "", crest: {} },
    ...over,
  } as unknown as GroupDetailResponse;
}

const marketplace = (url: string) => ({ collection_stats: { marketplace: { url, label: "Market" } } });

describe("the record", () => {
  it("has twenty collections, and says nothing twice", () => {
    expect(NFT_INTRODUCTIONS).toHaveLength(20);
    const lists: ReadonlyArray<ReadonlyArray<string | number>> = [
      NFT_INTRODUCTIONS.map((e) => e.groupId),
      NFT_INTRODUCTIONS.flatMap((e) => e.contract ?? []),
      NFT_INTRODUCTIONS.map((e) => e.name),
      NFT_INTRODUCTIONS.map((e) => e.title),
      NFT_INTRODUCTIONS.map((e) => e.description),
      NFT_INTRODUCTIONS.flatMap((e) => e.paragraphs),
      NFT_INTRODUCTIONS.flatMap((e) => e.questions.map((q) => q.question)),
    ];
    for (const values of lists) expect(new Set(values).size).toBe(values.length);
  });

  it.each(NFT_INTRODUCTIONS.map((e) => [e.name, e] as const))("%s: a contract of its chain, and texts that fit", (name, e) => {
    if (e.contract === null) expect(["solana", "injective"]).toContain(e.chain);
    else expect(e.contract).toMatch(e.chain === "ethereum" ? /^0x[0-9a-f]{40}$/ : /^cosmos1[0-9a-z]{58}$/);
    expect(e.title.length).toBeLessThanOrEqual(60);
    expect(e.description.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    // The page's title names the collection; "PudgyPenguins" is written as its owners write it.
    expect(e.title.replace(/\s/gu, "")).toContain(name.replace(/\s/gu, ""));
  });

  it("links to our own community and staking pages, or to a full https address", () => {
    for (const { href } of NFT_INTRODUCTIONS.flatMap((e) => e.links.flatMap((row) => row.links))) {
      expect(href).toMatch(/^(\/communities\/[a-z0-9-]+|\/staking\/[a-z0-9-]+|https:\/\/[^\s]+)$/u);
    }
  });

  // The address no longer belongs to the project's site (28 December 2026).
  it("does not link to the old address of the IBC Frens project", () => {
    expect(JSON.stringify(NFT_INTRODUCTIONS)).not.toMatch(/ibcnfts\.com/iu);
  });

  it("names no price, and calls nothing safe, best or official", () => {
    const words = JSON.stringify(NFT_INTRODUCTIONS.map(({ title, description, paragraphs, questions }) => [title, description, paragraphs, questions]));
    expect(words).not.toMatch(/\b(floor|price|worth|invest\w*|market cap|best|safest|trusted|recommend\w*|guarantee\w*|official(ly)?)\b/iu);
  });
});

describe("the line under a text", () => {
  it("gives the day that text last changed, not one day for all", () => {
    expect(nftIntroductionByline({ changed: "2026-12-28" })).toBe(
      "Written by Blue Collar Crypto from public sources, last changed 28 December 2026. The project didn't write or check it.",
    );
    expect(nftIntroductionByline({ changed: "2027-01-03" })).toContain("last changed 3 January 2027.");
  });
});

describe("which pages get one", () => {
  it.each(NFT_INTRODUCTIONS.map((e) => [e.name, e] as const))("%s, as the server sends it and as the page shows it", (_name, e) => {
    expect(nftIntroduction(group(e))).toBe(e);
    // community-detail.tsx puts the collection's own words in first.
    expect(nftIntroduction(asNftCollectionGroup(group(e)))).toBe(e);
    // The server drops "Holders: " from the stored names with a later release.
    expect(nftIntroduction(group(e, { name: e.name }))).toBe(e);
  });

  it.each([null, "", "  ", "\u200b"])("a description of %j is nobody's words", (description) => {
    expect(nftIntroduction(group(BAD_KIDS, { description }))).toBe(BAD_KIDS);
  });

  it("reads the contract in any case, with something after it", () => {
    const url = `https://opensea.io/assets/ethereum/${BABY_BEARS.contract!.toUpperCase()}?tab=items`;
    expect(nftIntroduction(group(BABY_BEARS, marketplace(url)))).toBe(BABY_BEARS);
  });

  it.each([
    ["another collection with this number", { name: "Holders: Bit Kids" }],
    ["a renamed collection", { name: "Holders: Bad Kids 2" }],
    ["the number on another chain", { chain_tag: "osmosis" }],
    ["no chain", { chain_tag: null }],
    ["another contract", marketplace("https://www.stargaze.zone/m/cosmos1other")],
    ["a longer address that holds the contract", marketplace(`https://www.stargaze.zone/m/${BAD_KIDS.contract}abc`)],
    ["no marketplace link", { collection_stats: { marketplace: null } }],
    ["no collection record", { collection_stats: null }],
    ["another number", { id: 1 }],
    ["another kind of community", { type: "user" }],
    ["a short description of its own", { description: "We draw badly." }],
    ["a long description of its own", { description: "The people who own Bad Kids, and what we do together every single week." }],
  ])("none for %s", (_what, over) => {
    expect(nftIntroduction(group(BAD_KIDS, over))).toBeNull();
    expect(nftIntroduction(asNftCollectionGroup(group(BAD_KIDS, over)))).toBeNull();
  });

  // Without a contract to check, the number, the chain and the name must all fit.
  it.each(WITHOUT_CONTRACT.map((e) => [e.name, e] as const))("%s: none when one of the three differs", (_name, e) => {
    for (const over of [
      { id: BAD_KIDS.groupId },
      { chain_tag: e.chain === "solana" ? "injective" : "solana" },
      { chain_tag: null },
      { name: "Holders: Another Collection" },
      { name: `Holders: ${e.name} 2` },
      { description: "We wrote this ourselves." },
    ]) {
      expect(nftIntroduction(group(e, over))).toBeNull();
    }
  });
});
