/** Which Halls get an introduction, and what the record may hold. */

import { describe, expect, it } from "vitest";

import type { GroupDetailResponse } from "@/lib/api/types";
import { HALL_INTRODUCTIONS, hallIntroduction, hallIntroductionByline, type HallIntroductionEntry } from "@/lib/communities/hall-introductions";
import { asHallGroup } from "@/lib/communities/hall-words";
import { NFT_INTRODUCTIONS } from "@/lib/communities/nft-introductions";
import { META_DESCRIPTION_MAX } from "@/lib/seo/meta-description";

const RUJIRA = HALL_INTRODUCTIONS.find((e) => e.name === "Rujira Hall")!;
const COSMOS_HUB = HALL_INTRODUCTIONS.find((e) => e.name === "Cosmos Hub Hall")!;

/** The group the server sends for a Hall nobody wrote a description for. */
function group(entry: HallIntroductionEntry, over: Record<string, unknown> = {}) {
  const chain = entry.name.replace(/ Hall$/u, "");
  const description = `The ${chain} union hall — an open floor for everyone on ${chain}. Auto-managed.`;
  return {
    id: entry.groupId,
    type: "hall",
    name: entry.name,
    description,
    chain_tag: entry.chain,
    card: { card_kind: "community", community_dossier: { type: "hall", chain_tag: entry.chain }, name: entry.name, bio: description, crest: {} },
    ...over,
  } as unknown as GroupDetailResponse;
}

describe("the record", () => {
  it("has twenty-one Halls, and says nothing twice", () => {
    expect(HALL_INTRODUCTIONS).toHaveLength(21);
    const all = [...HALL_INTRODUCTIONS, ...NFT_INTRODUCTIONS];
    const lists: ReadonlyArray<ReadonlyArray<string | number>> = [
      HALL_INTRODUCTIONS.map((e) => e.chain),
      all.map((e) => e.groupId),
      all.map((e) => e.name),
      all.map((e) => e.title),
      all.map((e) => e.description),
      all.flatMap((e) => e.paragraphs),
      all.flatMap((e) => e.questions.map((q) => q.question)),
    ];
    for (const values of lists) expect(new Set(values).size).toBe(values.length);
  });

  it.each(HALL_INTRODUCTIONS.map((e) => [e.name, e] as const))("%s: texts that fit, and a way in", (name, e) => {
    expect(e.title.length).toBeLessThanOrEqual(60);
    expect(e.description.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    expect(name).toMatch(/ Hall$/u);
    expect(e.title.startsWith(name)).toBe(true);
    expect(e.questions).toHaveLength(3);
    expect(e.paragraphs.at(-1)).toMatch(/ in this Hall, BCC's open community for [^.]+\.$/u);
  });

  it("links to our own pages, or to a full https address", () => {
    for (const { href } of HALL_INTRODUCTIONS.flatMap((e) => e.links.flatMap((row) => row.links))) {
      expect(href).toMatch(/^(\/(communities|staking)\/[a-z0-9-]+|\/explore\/[a-z]+(\?[a-z]+=[a-z]+(&[a-z]+=[a-z]+)?)?|\/[a-z-]+|https:\/\/[^\s]+)$/u);
    }
  });

  it("names no price, and calls nothing safe, best or official", () => {
    const words = JSON.stringify(HALL_INTRODUCTIONS.map(({ title, description, paragraphs, questions }) => [title, description, paragraphs, questions]));
    expect(words).not.toMatch(/\b(floor|price|worth|invest\w*|market cap|best|safest|trusted|recommend\w*|guarantee\w*|official(ly)?)\b/iu);
  });
});

describe("the line under a text", () => {
  it("gives the day that text last changed, not one day for all", () => {
    expect(hallIntroductionByline({ changed: "2027-01-03" })).toBe(
      "Written by Blue Collar Crypto from public sources, last changed 3 January 2027. This is information, not advice.",
    );
  });
});

describe("which Halls get one", () => {
  it.each(HALL_INTRODUCTIONS.filter((e) => e !== RUJIRA).map((e) => [e.name, e] as const))("%s, as the server sends it and as the page shows it", (_name, e) => {
    expect(hallIntroduction(group(e))).toBe(e);
    // community-detail.tsx puts the plain sentence in first.
    const shown = asHallGroup(group(e));
    expect(shown.description).toBe(`The open community for everyone on ${e.name.replace(/ Hall$/u, "")}.`);
    expect(hallIntroduction(shown)).toBe(e);
  });

  it("Rujira Hall, with the sentence stored for it, which the page shows as it is", () => {
    const stored = group(RUJIRA, { description: "The open community for everyone who uses Rujira." });
    expect(hallIntroduction(stored)).toBe(RUJIRA);
    expect(asHallGroup(stored)).toBe(stored);
    // Its text waits for the Hall's new name, and one Hall's stored sentence is no other Hall's.
    expect(hallIntroduction(group(RUJIRA, { name: "Kujira Hall" }))).toBeNull();
    expect(hallIntroduction(group(RUJIRA, { description: "The open community for everyone who uses Rujira" }))).toBeNull();
    expect(hallIntroduction(group(COSMOS_HUB, { description: "The open community for everyone who uses Rujira." }))).toBeNull();
  });

  it.each([null, "", "  ", "\u200b"])("a description of %j is nobody's words", (description) => {
    expect(hallIntroduction(group(COSMOS_HUB, { description }))).toBe(COSMOS_HUB);
  });

  it.each([
    ["another Hall with this number", { name: "Osmosis Hall" }],
    ["a renamed Hall", { name: "Cosmos Hall" }],
    ["the number on another chain", { chain_tag: "osmosis" }],
    ["no chain", { chain_tag: null }],
    ["another number", { id: 1 }],
    ["another kind of community", { type: "user" }],
    ["a short description of its own", { description: "Say hello." }],
    ["another Hall's sentence", { description: "The open community for everyone on Osmosis." }],
  ])("none for %s", (_what, over) => {
    expect(hallIntroduction(group(COSMOS_HUB, over))).toBeNull();
    expect(hallIntroduction(asHallGroup(group(COSMOS_HUB, over)))).toBeNull();
  });
});
