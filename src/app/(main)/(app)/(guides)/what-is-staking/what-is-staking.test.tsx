/**
 * /what-is-staking: the head, what the HTML holds, its links in and out, and
 * that its waits and penalties are the ones the other guides give.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import { longText, type LongPage } from "@/lib/long-page";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import { STAKING_CHAIN_PAGES, STAKING_CHAIN_SLUGS, stakingPagePath } from "@/lib/staking/chain-pages";
import { STAKING_PENALTIES, STAKING_RISKS } from "@/lib/staking/staking-risks";
import { UNSTAKING_TIMES, UNSTAKING_WAITS } from "@/lib/staking/unstaking-times";
import { WHAT_IS_STAKING } from "@/lib/staking/what-is-staking";
import { HOW_TO_CHOOSE } from "@/lib/validators/how-to-choose";
import { WHAT_IS_A_VALIDATOR } from "@/lib/validators/what-is-a-validator";

import WhatIsStakingPage, { metadata } from "./page";

const PATH = "/what-is-staking";
const doc = new DOMParser().parseFromString(renderToStaticMarkup(<WhatIsStakingPage />), "text/html");
const hrefs = [...doc.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");

describe("/what-is-staking", () => {
  it("has the approved title without the site name, its canonical and a short enough description", () => {
    expect(metadata.title).toEqual({ absolute: "What Is Staking in Crypto? A Plain Guide for Beginners" });
    expect(metadata.alternates?.canonical).toBe(PATH);
    expect(metadata.description).toMatch(/^Staking means locking up coins to help run a crypto network\./);
    expect((metadata.description ?? "").length).toBeLessThanOrEqual(160);
  });

  it("is in the static sitemap once", () => {
    expect(STATIC_PATHS.filter((p) => p === PATH)).toHaveLength(1);
  });

  it("puts the headings, the tables, the closing line and the sources in the HTML", () => {
    expect(doc.querySelector("h1")?.textContent).toBe("What is staking? A plain guide for beginners");
    const headings = [...doc.querySelectorAll("h2, h3")].map((h) => h.textContent);
    expect(headings).toEqual([
      ...WHAT_IS_STAKING.sections.map((s) => s.heading),
      "Short questions",
      ...WHAT_IS_STAKING.questions.map((q) => q.question),
      "Sources",
    ]);
    expect(doc.querySelectorAll("table")).toHaveLength(2);
    expect(doc.body.textContent).toContain("This is information, not advice.");
    expect(doc.body.textContent).toContain("Read on 25 and 26 December 2026.");
  });

  it("links to the other guides inside the site, and to outside sources only in new tabs", () => {
    for (const slug of STAKING_CHAIN_SLUGS) expect(hrefs).toContain(stakingPagePath(STAKING_CHAIN_PAGES[slug]));
    for (const href of ["/what-is-a-validator", "/staking-risks", "/unstaking-times", "/how-to-choose-a-validator"]) {
      expect(hrefs).toContain(href);
    }
    expect(hrefs.join(" ")).not.toContain("bluecollarcrypto.io");
    const outside = [...doc.querySelectorAll('a[href^="http"]')];
    expect(outside).toHaveLength(27);
    for (const a of outside) expect(a.getAttribute("target"), a.textContent ?? "").toBe("_blank");
  });

  it("gives the same waits and penalties as the tables of the other guides", () => {
    const text = doc.body.textContent ?? "";
    const wait = (slug: string) => UNSTAKING_WAITS.find(([s]) => s === slug)?.[2];
    const rows = Object.fromEntries(
      [...(doc.querySelector("table")?.querySelectorAll("tbody tr") ?? [])].map((tr) => [
        tr.querySelector("th")?.textContent,
        tr.querySelector("td")?.textContent,
      ]),
    );
    expect(rows["Polkadot"]).toBe(wait("polkadot"));
    expect(rows["Osmosis"]).toBe(wait("osmosis"));
    expect(rows["Cosmos Hub"]).toBe(wait("cosmos"));
    expect(rows["Cronos POS"]).toMatch(/^28 days\./);
    expect(wait("cryptoorgchain")).toMatch(/^28 days\./);
    // "About a day" here, the measured hours there.
    expect(rows["NEAR"]).toBe("About a day");
    expect(wait("near")).toBe("About 21 to 28 hours");

    const penalty = (slug: string) => STAKING_PENALTIES.find(([s]) => s === slug)?.slice(2);
    expect(penalty("cosmos")).toEqual(["0.01%", "5%"]);
    expect(text).toContain("5 percent of everything staked with it is destroyed");
    expect(text).toContain("0.01 percent is taken");
    for (const slug of ["near", "polkadot", "solana"]) expect(penalty(slug)).toEqual(["Nothing", "Nothing"]);
    expect(text).toContain("On NEAR, Polkadot and Solana, nothing is taken today");
  });

  it("is linked from every other guide for stakers", () => {
    const opening = (page: LongPage) => [page.intro, ...(page.introMore ?? [])].flat();
    for (const page of [WHAT_IS_A_VALIDATOR, STAKING_RISKS, UNSTAKING_TIMES]) {
      expect(opening(page), page.path).toContainEqual({ label: "what staking is and how it works", href: PATH });
      expect(longText(opening(page))).toContain("See what staking is and how it works.");
    }
    const link = { href: PATH, label: "What is staking?" };
    expect(HOW_TO_CHOOSE.next).toContainEqual(link);
    for (const slug of STAKING_CHAIN_SLUGS) {
      expect(STAKING_CHAIN_PAGES[slug].next.filter((n) => n.href === PATH), slug).toEqual([link]);
    }
  });
});
