/**
 * Which Halls have a logo. Taking one down is one line in `files.ts`, and
 * these tests stay green then: they say which Halls MAY have one, not that
 * all of them do.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { hallLogo, isHallLogo } from "@/lib/communities/hall-logos";
import * as files from "@/lib/communities/hall-logos/files";

const FOLDER = join(process.cwd(), "src/lib/communities/hall-logos");
const NAMES = Object.keys(files);
const MAY_HAVE_ONE = ["akash", "bitcoin", "ethereum", "injective", "jackal", "juno", "polkadot", "rujira", "thorchain"];

describe("the logo of a Hall, by its address", () => {
  it.each(NAMES)("%s: an approved one, found by the Hall's address alone", (name) => {
    expect(MAY_HAVE_ONE).toContain(name);
    const logo = hallLogo(`${name}-hall`);
    expect(logo).toBe(`/_next/static/media/${name}.png`);
    expect(isHallLogo(logo)).toBe(true);
    expect(hallLogo(name)).toBeNull();
  });

  it.each(NAMES)("%s: 256 x 256, and small", (name) => {
    const png = readFileSync(join(FOLDER, `${name}.png`));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([256, 256]);
    expect(png.byteLength).toBeLessThan(25_000);
  });

  it.each([
    "arbitrum-one-hall", "avalanche-c-chain-hall", "base-hall", "bnb-smart-chain-hall", "cosmos-hub-hall", "cronos-pos-hall",
    "dungeon-chain-hall", "near-protocol-hall", "optimism-hall", "osmosis-hall", "polygon-hall", "solana-hall",
    // Rujira's logo is for the Hall's new address only.
    "kujira-hall",
    "", "hall", "-hall", "constructor-hall", "default-hall", "akash-hall-2", "Akash-hall",
  ])("%s: none", (slug) => {
    expect(hallLogo(slug)).toBeNull();
  });

  it("only our files are logos", () => {
    for (const url of [null, undefined, "", "/_next/static/media/other.png", "https://wp.example/akash.png"]) expect(isHallLogo(url)).toBe(false);
  });

  it("Bitcoin's licence stands beside its file", () => {
    if (!NAMES.includes("bitcoin")) return;
    const licence = join(FOLDER, "bitcoin.LICENSE.txt");
    expect(existsSync(licence)).toBe(true);
    expect(readFileSync(licence, "utf8")).toMatch(/Copyright \(c\) 2009-2026 Bitcoin\.org[\s\S]*Permission is hereby granted/);
  });
});
