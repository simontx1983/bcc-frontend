/**
 * The days in the sitemap are true only while somebody moves them with the
 * words. `text-dates.record.json` holds each page's day and a fingerprint of
 * its words; when the words change, the first test says what to do.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { HALL_INTRODUCTIONS } = await import("@/lib/communities/hall-introductions");
const { NFT_INTRODUCTIONS } = await import("@/lib/communities/nft-introductions");
const { GUIDE_PATHS } = await import("@/lib/education/guides");
const { STAKING_CHAIN_PAGES, stakingPagePath } = await import("@/lib/staking/chain-pages");
const risks = await import("@/lib/staking/staking-risks");
const times = await import("@/lib/staking/unstaking-times");
const staking = await import("@/lib/staking/what-is-staking");
const choose = await import("@/lib/validators/how-to-choose");
const validator = await import("@/lib/validators/what-is-a-validator");
const { VALIDATOR_INTRODUCTIONS } = await import("@/lib/validators/introductions");
const walletAsks = await import("@/lib/wallet-guides/what-your-wallet-asks");
const walletKinds = await import("@/lib/wallet-guides/which-wallet-for-which-chain");
const walletSafe = await import("@/lib/wallet-guides/keep-your-wallet-safe");
const walletWhat = await import("@/lib/wallet-guides/what-is-a-crypto-wallet");
const { sitemapIndexXml, urlsetXml } = await import("@/lib/seo/sitemap-xml");
const { GUIDE_DATES, textChangedOn } = await import("@/lib/seo/text-dates");

const SITE = "https://bluecollarcrypto.io";

/**
 * What isn't the page's own words: what a text is tied to, the day its facts
 * were read, web addresses, and the rows of links to other pages.
 */
const NOT_WORDS = new Set([
  "path", "operatorAddress", "groupId", "chain", "contract", "slug", "address", "chainName", "name", "shortName",
  "written", "changed", "byline", "href", "links", "next", "crumb", "kind", "storedSentence",
]);

/** Every word of a text, in a fixed order. */
function words(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(words);
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value)
    .filter(([key]) => !NOT_WORDS.has(key))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([, inner]) => words(inner));
}

/** Every page with words of ours, with those words. */
const PAGES: ReadonlyMap<string, unknown> = new Map<string, unknown>([
  [staking.WHAT_IS_STAKING_PATH, [staking.WHAT_IS_STAKING_TITLE, staking.WHAT_IS_STAKING_DESCRIPTION, staking.WHAT_IS_STAKING]],
  [validator.WHAT_IS_A_VALIDATOR_PATH, [validator.WHAT_IS_A_VALIDATOR_DESCRIPTION, validator.WHAT_IS_A_VALIDATOR]],
  [choose.HOW_TO_CHOOSE_PATH, [choose.HOW_TO_CHOOSE_DESCRIPTION, choose.HOW_TO_CHOOSE]],
  [times.UNSTAKING_TIMES_PATH, [times.UNSTAKING_TIMES_DESCRIPTION, times.UNSTAKING_TIMES]],
  [risks.STAKING_RISKS_PATH, [risks.STAKING_RISKS_DESCRIPTION, risks.STAKING_RISKS]],
  [walletWhat.WHAT_IS_A_WALLET_PATH, [walletWhat.WHAT_IS_A_WALLET_TITLE, walletWhat.WHAT_IS_A_WALLET_DESCRIPTION, walletWhat.WHAT_IS_A_WALLET]],
  [walletSafe.KEEP_WALLET_SAFE_PATH, [walletSafe.KEEP_WALLET_SAFE_TITLE, walletSafe.KEEP_WALLET_SAFE_DESCRIPTION, walletSafe.KEEP_WALLET_SAFE]],
  [walletAsks.WALLET_ASKS_PATH, [walletAsks.WALLET_ASKS_TITLE, walletAsks.WALLET_ASKS_DESCRIPTION, walletAsks.WALLET_ASKS]],
  [walletKinds.WHICH_WALLET_PATH, [walletKinds.WHICH_WALLET_TITLE, walletKinds.WHICH_WALLET_DESCRIPTION, walletKinds.WHICH_WALLET]],
  ...Object.values(STAKING_CHAIN_PAGES).map((page): [string, unknown] => [stakingPagePath(page), page]),
  ...[...VALIDATOR_INTRODUCTIONS, ...HALL_INTRODUCTIONS, ...NFT_INTRODUCTIONS].map((entry): [string, unknown] => [entry.path, entry]),
]);

/** "2026-12-27 1a2b3c4d": the page's day and the fingerprint of its words. */
function line(path: string, text: unknown): string {
  const fingerprint = createHash("sha256").update(JSON.stringify(words(text))).digest("hex").slice(0, 8);
  return `${textChangedOn(path) ?? "no day"} ${fingerprint}`;
}

const RECORD_FILE = "src/lib/seo/text-dates.record.json";
const record = JSON.parse(readFileSync(join(process.cwd(), RECORD_FILE), "utf8")) as Record<string, string>;

describe("the day moves with the words", () => {
  it("every text still has the words and the day on record", () => {
    const now = Object.fromEntries([...PAGES].map(([path, text]) => [path, line(path, text)]));
    const different = [...new Set([...Object.keys(now), ...Object.keys(record)])].filter((path) => now[path] !== record[path]);
    const help = [
      `The words or the day of ${different.length} page(s) no longer match ${RECORD_FILE}.`,
      "- New or changed words: set the page's day to the day they go live (`changed` on its entry, or GUIDE_DATES in",
      "  lib/seo/text-dates.ts for a guide). Run this test again, then copy the lines below into the record.",
      "- No word changed (a line break, a comma, a moved link): leave the day alone and only copy the lines.",
      "- A page that is gone (undefined below): delete its line.",
      ...different.map((path) => `  ${JSON.stringify(path)}: ${JSON.stringify(now[path])},`),
      "",
    ].join("\n");
    expect(different, help).toEqual([]);
  });

  it("a changed word changes the fingerprint; a new reading of the facts or another link doesn't", () => {
    const entry = VALIDATOR_INTRODUCTIONS[0]!;
    const same = line(entry.path, entry);
    expect(line(entry.path, { ...entry, written: "1 January 2027", links: [] })).toBe(same);
    expect(line(entry.path, { ...entry, title: `${entry.title}!` })).not.toBe(same);
    expect(line(entry.path, { ...entry, questions: entry.questions.slice(1) })).not.toBe(same);
    expect(line(entry.path, { ...entry, recordSentence: "Another sentence." })).not.toBe(same);
  });
});

describe("the days", () => {
  it("every text has a real one, not in the future and not before the first text", () => {
    expect(PAGES.size).toBe(17 + VALIDATOR_INTRODUCTIONS.length + HALL_INTRODUCTIONS.length + NFT_INTRODUCTIONS.length);
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    for (const path of PAGES.keys()) {
      const day = textChangedOn(path) ?? "";
      expect(day, path).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
      expect(new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10), path).toBe(day);
      expect(day >= "2026-12-16" && day <= tomorrow, `${path}: ${day}`).toBe(true);
    }
  });

  it("the guides' list has every guide of ours on /education, and nothing else", () => {
    expect(Object.keys(GUIDE_DATES).sort()).toEqual(GUIDE_PATHS.filter((path) => path !== "/for-validators").sort());
  });

  it("a page without words of ours has none", () => {
    for (const path of ["/", "/explore", "/for-validators", "/u/alice", "/v/nobody", "/communities/akash-hall/members", "/constructor"]) {
      expect(textChangedOn(`${SITE}${path}`), path).toBeNull();
    }
  });
});

describe("in the sitemap", () => {
  it("our pages carry their day, others have no <lastmod>", () => {
    const xml = urlsetXml([`${SITE}/communities/akash-hall`, `${SITE}/u/alice`, `${SITE}/staking/cosmos`]);
    expect(xml).toContain(`<url><loc>${SITE}/communities/akash-hall</loc><lastmod>${textChangedOn("/communities/akash-hall")}</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${SITE}/u/alice</loc></url>`);
    expect(xml).toContain(`<loc>${SITE}/staking/cosmos</loc><lastmod>${GUIDE_DATES["/staking/cosmos"]}</lastmod>`);
    expect(xml.match(/<lastmod>/gu)).toHaveLength(2);
  });

  it("every address with an emoji finds its day, as the server sends it (codes in small letters), in capitals or plain", () => {
    // Copied from the live sitemap.
    expect(textChangedOn(`${SITE}/v/%f0%9f%90%a0stake-fish-cosmos-2lcnj0`)).toBe("2026-12-31");
    const entries = VALIDATOR_INTRODUCTIONS.filter(({ path }) => /[^\x20-\x7e]/u.test(path));
    expect(entries.length).toBeGreaterThan(10);
    for (const { path, changed } of entries) {
      const capitals = encodeURI(path);
      const small = capitals.replace(/%[0-9A-F]{2}/gu, (code) => code.toLowerCase());
      expect(small).not.toBe(capitals);
      expect([small, capitals, path].map((spelling) => textChangedOn(`${SITE}${spelling}`)), path).toEqual([changed, changed, changed]);
    }
  });

  it("the list of sitemap files has no days: we don't know them", () => {
    expect(sitemapIndexXml([`${SITE}/sitemaps/pages.xml`])).not.toContain("<lastmod>");
  });
});
