/**
 * /how-to-choose-a-validator: the head, the seven checks in the HTML, where
 * each "Where to look" points, the table's links and who links here.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import type { LongBlock, LongPage } from "@/lib/long-page";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import { STAKING_CHAIN_PAGES, STAKING_CHAIN_SLUGS } from "@/lib/staking/chain-pages";
import { UNSTAKING_TIMES } from "@/lib/staking/unstaking-times";
import { HOW_TO_CHOOSE, HOW_TO_CHOOSE_DESCRIPTION, HOW_TO_CHOOSE_PATH } from "@/lib/validators/how-to-choose";
import { WHAT_IS_A_VALIDATOR } from "@/lib/validators/what-is-a-validator";

import HowToChooseAValidatorPage, { metadata } from "./page";

const html = renderToStaticMarkup(<HowToChooseAValidatorPage />);
const doc = new DOMParser().parseFromString(html, "text/html");
const links = (root: ParentNode) => [...root.querySelectorAll("a")].map((a) => a.getAttribute("href"));
const rows = [...doc.querySelectorAll("tbody tr")].map((tr) => ({
  chains: tr.querySelector("th[scope='row']")?.textContent,
  links: links(tr),
  what: tr.querySelector("td")?.textContent,
}));

/** True when a page carries a link here, in a section or among its links on. */
function linksHere(page: Pick<LongPage, "sections" | "next">): boolean {
  const inSection = (b: LongBlock) => b.kind === "link" && b.href === HOW_TO_CHOOSE_PATH;
  return page.sections.some((s) => s.blocks.some(inSection)) || page.next.some((n) => n.href === HOW_TO_CHOOSE_PATH);
}

describe("/how-to-choose-a-validator", () => {
  it("has its own title, canonical, description and sitemap entry", () => {
    expect(metadata.title).toEqual({ absolute: "How to choose a validator for staking: 7 checks" });
    expect(metadata.alternates?.canonical).toBe("/how-to-choose-a-validator");
    expect(metadata.description).toBe(HOW_TO_CHOOSE_DESCRIPTION);
    expect(HOW_TO_CHOOSE_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(STATIC_PATHS.filter((p) => p === HOW_TO_CHOOSE_PATH)).toHaveLength(1);
  });

  it("is seven numbered checks, each ending in where to look", () => {
    const checks = HOW_TO_CHOOSE.sections.slice(0, 7);
    expect(checks.map((s) => s.heading.slice(0, 2))).toEqual(["1.", "2.", "3.", "4.", "5.", "6.", "7."]);
    expect([...doc.querySelectorAll("em")].map((em) => em.textContent)).toEqual(Array(7).fill("Where to look:"));
    expect(HOW_TO_CHOOSE.heading).toContain(`${checks.length} checks`);
  });

  it("names THORChain alone as the chain without a commission figure", () => {
    const text = doc.body.textContent ?? "";
    expect(text).toContain("We don't show it for THORChain yet.");
    expect(text).not.toContain("NEAR and THORChain");
  });

  it("never says Status shows Jailed, and sends the reader to the lockout line", () => {
    const text = doc.body.textContent ?? "";
    expect(text).toContain(
      "Status shows what we saw when we last checked. On Cosmos-type chains, \"Locked out\" means the chain had shut the validator out, for a while or for good. \"Inactive\" means it was outside the active group.",
    );
    expect(text).not.toContain("covers both");
    expect(text).toContain("the On-chain tab shows Locked out now: Yes");
    expect(text).not.toMatch(/Status shows .?Jailed/);
  });

  it("puts the links inside sentences into the HTML", () => {
    const hrefs = links(doc.body);
    expect(hrefs).toContain("/unstaking-times");
    expect([...doc.querySelectorAll("a")].find((a) => a.textContent === "the list")?.getAttribute("href")).toBe("/explore/validators");
  });

  it("groups the chains by what differs, linking each one that has a staking page", () => {
    expect(rows.map((row) => row.chains)).toEqual([
      "Cosmos Hub, Osmosis, Akash, Cronos POS, Injective, Juno, Jackal",
      "Dungeon Chain",
      "Solana",
      "NEAR",
      "Polkadot",
      "THORChain",
    ]);
    expect(rows[0]?.links).toEqual([
      "/staking/cosmos",
      "/staking/osmosis",
      "/staking/akash",
      "/staking/cronos-pos",
      "/staking/injective",
    ]);
    expect(rows[3]?.links).toEqual(["/staking/near"]);
    expect(rows[4]?.links).toEqual(["/staking/polkadot"]);
    expect(rows[1]?.links).toEqual([]);
    expect(rows[1]?.what).toContain("no stake is taken");
  });

  it("goes on to every staking page, the waits and what a validator is", () => {
    expect(HOW_TO_CHOOSE.next.map((n) => n.href)).toEqual([
      "/explore/validators",
      "/staking/cosmos",
      "/staking/osmosis",
      "/staking/akash",
      "/staking/cronos-pos",
      "/staking/polkadot",
      "/staking/injective",
      "/staking/near",
      "/staking/solana",
      "/unstaking-times",
      "/what-is-staking",
      "/what-is-a-validator",
    ]);
  });

  it("is linked from every staking page, the waits and what a validator is", () => {
    for (const slug of STAKING_CHAIN_SLUGS) expect(linksHere(STAKING_CHAIN_PAGES[slug]), slug).toBe(true);
    expect(linksHere(UNSTAKING_TIMES)).toBe(true);
    expect(linksHere(WHAT_IS_A_VALIDATOR)).toBe(true);
  });

  it("goes with the staking pages saying a locked-out validator can't be gone back to", () => {
    const text = (slug: "cosmos" | "osmosis" | "akash") => JSON.stringify(STAKING_CHAIN_PAGES[slug].sections);
    for (const slug of ["cosmos", "osmosis", "akash"] as const) {
      expect(text(slug), slug).toContain("same validator, unless it has been locked out.");
    }
  });
});
