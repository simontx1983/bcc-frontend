/**
 * /unstaking-times: the head, the table in the HTML, where each chain leads,
 * and that the figures said in prose agree with the list.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import { STATIC_PATHS } from "@/lib/seo/public-index";
import { UNSTAKING_TIMES, UNSTAKING_TIMES_DESCRIPTION, UNSTAKING_WAITS } from "@/lib/staking/unstaking-times";
import { validatorPageChainLabel } from "@/lib/validators/chain-catalog";

import UnstakingTimesPage, { metadata } from "./page";

const html = renderToStaticMarkup(<UnstakingTimesPage />);
const doc = new DOMParser().parseFromString(html, "text/html");
const rows = [...doc.querySelectorAll("tbody tr")].map((tr) => ({
  name: tr.querySelector("th[scope='row']")?.textContent,
  href: tr.querySelector("th a")?.getAttribute("href"),
  cells: [...tr.querySelectorAll("td")].map((td) => td.textContent),
}));
const wait = (slug: string) => UNSTAKING_WAITS.find((row) => row[0] === slug)?.[2];

describe("/unstaking-times", () => {
  it("has its own title, canonical, description and sitemap entry", () => {
    expect(metadata.title).toEqual({ absolute: "How long does unstaking take? Waiting times on 12 chains" });
    expect(metadata.alternates?.canonical).toBe("/unstaking-times");
    expect(metadata.description).toBe(UNSTAKING_TIMES_DESCRIPTION);
    expect(UNSTAKING_TIMES_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(STATIC_PATHS.filter((p) => p === "/unstaking-times")).toHaveLength(1);
  });

  it("is a real table with three headers and a row for each of 12 known chains", () => {
    expect([...doc.querySelectorAll("thead th[scope='col']")].map((th) => th.textContent)).toEqual([
      "Chain",
      "How long unstaking takes",
      "Can you still be penalised while you wait?",
    ]);
    expect(rows).toHaveLength(12);
    expect(new Set(UNSTAKING_WAITS.map(([slug]) => slug)).size).toBe(12);
    for (const [slug] of UNSTAKING_WAITS) expect(validatorPageChainLabel(slug), slug).not.toBeNull();
    expect(rows[2]).toEqual({
      name: "Cronos POS (CRO)",
      href: "/staking/cronos-pos",
      cells: ["28 days. If you chose a lock, 1, 2 or 4 years come first", "Yes"],
    });
  });

  it("links a chain to its staking page, or to its validators while it has none", () => {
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

  it("does not say nothing can be taken on Injective", () => {
    expect(rows[4]?.cells).toEqual(["21 days", "Ordinary penalties are 0% today. See below"]);
    expect(doc.body.textContent).toContain("Injective can still take a small cut from staked coins");
  });

  // Most of these figures are said nowhere else, so only this would catch a wrong one.
  it("holds the twelve rows as they were read from each network on 16 December 2026", () => {
    expect(rows.map((row) => [row.name, ...row.cells])).toEqual([
      ["Akash (AKT)", "21 days", "Yes"],
      ["Cosmos Hub (ATOM)", "21 days", "Yes"],
      ["Cronos POS (CRO)", "28 days. If you chose a lock, 1, 2 or 4 years come first", "Yes"],
      ["Dungeon Chain (DGN)", "20 days", "Not under today's rules"],
      ["Injective (INJ)", "21 days", "Ordinary penalties are 0% today. See below"],
      ["Jackal (JKL)", "14 days", "Yes"],
      ["Juno (JUNO)", "28 days", "Yes"],
      ["NEAR", "About 21 to 28 hours", "Not under today's rules"],
      ["Osmosis (OSMO)", "14 days", "Yes"],
      ["Polkadot (DOT)", "1 to 2 days", "Not under today's rules"],
      ["Solana (SOL)", "Usually up to about 26 hours", "Not under today's rules"],
      ["THORChain (RUNE)", "No fixed time", "Yes"],
    ]);
  });

  it("says in prose the same figures the list holds", () => {
    expect(UNSTAKING_TIMES.heading).toContain(`on ${UNSTAKING_WAITS.length} chains`);
    expect(UNSTAKING_TIMES_DESCRIPTION).toContain(`${wait("cosmos")} on Cosmos Hub`);
    expect(wait("cryptoorgchain")?.startsWith("28 days")).toBe(true);
    expect(UNSTAKING_TIMES_DESCRIPTION).toContain("28 on Cronos POS");
    expect(JSON.stringify(UNSTAKING_TIMES.intro)).toContain(`Cosmos Hub takes ${wait("cosmos")}`);
    expect(html).toContain("We read these from each network on 16 December 2026.");
  });

  it("puts the headings, the questions and the links on in the HTML", () => {
    for (const s of UNSTAKING_TIMES.sections) expect(doc.body.textContent).toContain(s.heading);
    for (const q of UNSTAKING_TIMES.questions) expect(doc.body.textContent).toContain(q.question);
    for (const n of UNSTAKING_TIMES.next) expect(doc.querySelector(`a[href="${n.href}"]`)?.textContent).toContain(n.label);
  });
});
