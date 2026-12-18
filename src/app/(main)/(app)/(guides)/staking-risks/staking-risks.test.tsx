/**
 * /staking-risks: the head, the twelve rows of what can be taken, where each
 * chain leads, and who links here.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import { longText, type LongBlock } from "@/lib/long-page";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import { STAKING_CHAIN_PAGES, STAKING_CHAIN_SLUGS } from "@/lib/staking/chain-pages";
import { STAKING_PENALTIES, STAKING_RISKS_DESCRIPTION, STAKING_RISKS_PATH } from "@/lib/staking/staking-risks";
import { UNSTAKING_WAITS } from "@/lib/staking/unstaking-times";
import { WHAT_IS_A_VALIDATOR } from "@/lib/validators/what-is-a-validator";

import StakingRisksPage, { metadata } from "./page";

const html = renderToStaticMarkup(<StakingRisksPage />);
const doc = new DOMParser().parseFromString(html, "text/html");
const rows = [...doc.querySelectorAll("tbody tr")].map((tr) => ({
  name: tr.querySelector("th[scope='row']")?.textContent,
  href: tr.querySelector("th a")?.getAttribute("href"),
  cells: [...tr.querySelectorAll("td")].map((td) => td.textContent),
}));

describe("/staking-risks", () => {
  it("has its own title, canonical, description and sitemap entry", () => {
    expect(metadata.title).toEqual({ absolute: "Can you lose crypto by staking? What 12 chains can take" });
    expect(metadata.alternates?.canonical).toBe("/staking-risks");
    expect(metadata.description).toBe(STAKING_RISKS_DESCRIPTION);
    expect(STAKING_RISKS_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(STATIC_PATHS.filter((p) => p === STAKING_RISKS_PATH)).toHaveLength(1);
  });

  // Most of these figures are said nowhere else, so only this would catch a wrong one.
  it("holds the twelve rows as they were read on 16 December 2026", () => {
    expect(rows.map((row) => [row.name, ...row.cells])).toEqual([
      ["Akash (AKT)", "0.01%", "5%"],
      ["Cosmos Hub (ATOM)", "0.01%", "5%"],
      ["Cronos POS (CRO)", "Nothing", "5%"],
      ["Dungeon Chain (DGN)", "Nothing", "Nothing"],
      ["Injective (INJ)", "Nothing", "0.01%, for failing at its bridge to Ethereum"],
      ["Jackal (JKL)", "0.01%", "5%"],
      ["Juno (JUNO)", "0.01%", "5%"],
      ["NEAR", "Nothing", "Nothing"],
      ["Osmosis (OSMO)", "Nothing", "5%"],
      ["Polkadot (DOT)", "Nothing", "Nothing"],
      ["Solana (SOL)", "Nothing", "Nothing"],
      ["THORChain (RUNE)", "Rewards only", "Part of what's behind the node. It can be more than 5%"],
    ]);
  });

  it("covers the same twelve chains as the waiting times, each name leading to its page or its validators", () => {
    expect(STAKING_PENALTIES.map(([slug, name]) => [slug, name])).toEqual(UNSTAKING_WAITS.map(([slug, name]) => [slug, name]));
    expect(rows.map((row) => row.href)).toEqual([
      "/staking/akash",
      "/staking/cosmos",
      "/staking/cronos-pos",
      "/explore/validators?chain=dungeon",
      "/staking/injective",
      "/explore/validators?chain=jackal",
      "/explore/validators?chain=juno",
      "/staking/near",
      "/staking/osmosis",
      "/staking/polkadot",
      "/staking/solana",
      "/explore/validators?chain=thorchain",
    ]);
  });

  it("goes on to the waits, the checks and what a validator is", () => {
    for (const href of ["/unstaking-times", "/how-to-choose-a-validator", "/what-is-a-validator"]) {
      expect(doc.querySelector(`a[href="${href}"]`), href).not.toBeNull();
    }
  });

  it("is linked from every staking page's part on penalties", () => {
    const linksHere = (b: LongBlock) => b.kind === "link" && b.href === STAKING_RISKS_PATH;
    for (const slug of STAKING_CHAIN_SLUGS) {
      const linked = STAKING_CHAIN_PAGES[slug].sections.filter((s) => s.blocks.some(linksHere));
      expect(linked.map((s) => s.heading), slug).toEqual([slug === "polkadot" ? "Penalties" : "What you could lose"]);
    }
  });

  it("is linked from what slashing is, on what a validator is", () => {
    const answer = WHAT_IS_A_VALIDATOR.questions.find((q) => q.question === "What is slashing in crypto staking?")?.answer;
    expect(longText(answer ?? "")).toContain("some don't. Can you lose crypto by staking?");
    expect(JSON.stringify(answer)).toContain(`"href":"${STAKING_RISKS_PATH}"`);
  });
});
