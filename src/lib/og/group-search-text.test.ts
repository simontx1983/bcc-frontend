/** A community's title and description, by kind (Phillip, 2026-12-16). */

import { describe, expect, it } from "vitest";

import { HALL_INTRODUCTIONS } from "@/lib/communities/hall-introductions";
import { NFT_INTRODUCTIONS } from "@/lib/communities/nft-introductions";
import { groupSearchText } from "@/lib/og/group-search-text";

type Group = Parameters<typeof groupSearchText>[0];

const group = (extra: Record<string, unknown>) =>
  ({ name: "Cosmos Hub Hall", type: "hall", privacy: "open", description: null, chain_tag: "cosmos", collection_stats: null, card: { stats: [] }, ...extra }) as unknown as Group;
const validators = (raw: number) => ({ card: { stats: [{ key: "validators", label: "Validators", value: String(raw), raw, format: "count" }] } });

describe("groupSearchText", () => {
  it("a chain's Hall, with the number of validators its page shows", () => {
    expect(groupSearchText(group({ ...validators(1056), description: "The Cosmos Hub union hall — an open floor for everyone on Cosmos Hub. Auto-managed." }))).toEqual({
      title: "Cosmos Hub Hall: open community for Cosmos Hub",
      description: "Cosmos Hub Hall is the open community for Cosmos Hub. Look up the chain’s 1,056 validators, ask a question or post your own update. Anyone can join.",
    });
  });

  it("a Hall with no validators doesn't mention them, and one that isn't open doesn't say anyone can join", () => {
    expect(groupSearchText(group({ name: "Bitcoin Hall", chain_tag: "bitcoin", ...validators(0) })).description).toBe(
      "Bitcoin Hall is the open community for Bitcoin. Ask a question or post your own update. Anyone can join.",
    );
    expect(groupSearchText(group({ privacy: "closed" })).description).not.toContain("Anyone can join");
  });

  it("one validator is not \"1 validators\"", () => {
    expect(groupSearchText(group(validators(1))).description).not.toMatch(/\d/);
  });

  it("a description of characters that don't show is no description", () => {
    const { description } = groupSearchText(group({ name: "Night Shift", type: "user", description: "\u200b\u202e" }));
    expect(description).toBe("Night Shift is a community on Blue Collar Crypto.");
  });

  it("a topic Hall names no chain", () => {
    expect(groupSearchText(group({ name: "DeFi Hall", chain_tag: null }))).toEqual({
      title: "DeFi Hall: open community",
      description: "DeFi Hall is an open community. Ask a question or post your own update. Anyone can join.",
    });
  });

  it.each([
    [1, "Own 1 NFT from the collection, prove it with your wallet and join."],
    [3, "Own 3 NFTs from the collection, prove it with your wallet and join."],
    [null, "Prove with your wallet that you own one, then join."],
  ])("an NFT collection that needs %s", (min_balance, how) => {
    expect(groupSearchText(group({ name: "Holders: MIAMIGOS", type: "nft", privacy: "closed", description: "On-chain verified holders of MIAMIGOS. Auto-managed.", collection_stats: { min_balance } }))).toEqual({
      title: "MIAMIGOS NFT community",
      description: `A community for people who hold MIAMIGOS. ${how}`,
    });
  });

  it("an NFT collection with our introduction: that introduction's title and description, until someone writes their own", () => {
    const [entry] = NFT_INTRODUCTIONS;
    if (entry === undefined) throw new Error("no introductions");
    const text = (description: string) =>
      groupSearchText(
        group({
          id: entry.groupId,
          name: `Holders: ${entry.name}`,
          type: "nft",
          chain_tag: entry.chain,
          description,
          collection_stats: { min_balance: 1, marketplace: { url: `https://www.stargaze.zone/m/${entry.contract}` } },
        }),
      );
    expect(text(`On-chain verified holders of ${entry.name}. Auto-managed.`)).toEqual({ title: entry.title, description: entry.description });
    const own = "The people who own one of these drawings, and what we get up to together each week.";
    expect(text(own)).toEqual({ title: `${entry.name} NFT community`, description: own });
  });

  it("a Hall with our introduction has a text of its own, until somebody writes one", () => {
    const entry = HALL_INTRODUCTIONS.find((e) => e.chain === "akash")!;
    const text = (description: string) => groupSearchText(group({ id: entry.groupId, name: entry.name, chain_tag: entry.chain, description }));
    expect(text("The Akash union hall — an open floor for everyone on Akash. Auto-managed.")).toEqual({
      title: entry.title,
      description: entry.description,
    });
    const own = "The people who rent out servers on Akash, and what they talk about every single week.";
    expect(text(own)).toEqual({ title: "Akash Hall: open community for Akash", description: own });
  });

  it("a member's community: its own words, quoted when they are short", () => {
    const own = (description: string | null) => groupSearchText(group({ name: "Night Shift", type: "user", chain_tag: null, description }));
    expect(own("For people who run nodes at night.")).toEqual({
      title: "Night Shift",
      description: "Night Shift is a community on Blue Collar Crypto. In its own words: “For people who run nodes at night.”",
    });
    const long = "For people who keep validators running through the night and swap notes about alerts.";
    expect(own(long).description).toBe(long);
    expect(own(null).description).toBe("Night Shift is a community on Blue Collar Crypto.");
  });
});
