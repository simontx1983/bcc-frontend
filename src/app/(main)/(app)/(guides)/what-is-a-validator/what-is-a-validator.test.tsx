/**
 * /what-is-a-validator: the head, what the HTML holds, and its links to and
 * from the staking pages. No number that belongs to a staking page, and no
 * link to the delegator-groups tab while it is empty.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import { STATIC_PATHS } from "@/lib/seo/public-index";
import { STAKING_CHAIN_PAGES } from "@/lib/staking/chain-pages";
import { WHAT_IS_A_VALIDATOR } from "@/lib/validators/what-is-a-validator";

import WhatIsAValidatorPage, { metadata } from "./page";

const escape = (s: string) => s.replace(/'/g, "&#x27;").replace(/"/g, "&quot;");

describe("/what-is-a-validator", () => {
  const html = renderToStaticMarkup(<WhatIsAValidatorPage />);

  it("has its title, canonical and a description of 160 characters or fewer", () => {
    expect(metadata.title).toMatchObject({ default: "What is a validator in crypto?" });
    expect(metadata.alternates?.canonical).toBe("/what-is-a-validator");
    expect((metadata.description ?? "").length).toBeLessThanOrEqual(160);
  });

  it("is in the static sitemap once", () => {
    expect(STATIC_PATHS.filter((p) => p === "/what-is-a-validator")).toHaveLength(1);
  });

  it("puts the headings, the table, the questions and the links in the HTML", () => {
    expect(html).toContain(">What is a validator in crypto?</h1>");
    for (const s of WHAT_IS_A_VALIDATOR.sections) expect(html).toContain(escape(s.heading));
    for (const q of WHAT_IS_A_VALIDATOR.questions) expect(html).toContain(escape(q.question));
    // Not every Cosmos-type chain takes stake, so the table says "most".
    expect(html).toContain("On most of these chains, part of the stake behind it can also be taken, yours included.");
    // Not every network lets an operator set it: Polkadot voted its commission to 0%.
    expect(html).toContain("On most networks, the validator can keep a share of the rewards");
    expect(html).toContain("Each operator sets its own, and it can change after you stake.");
    expect(html).toContain("<table");
    // Every name in the table that has a guide leads to it; THORChain has none yet.
    const rows = [...new DOMParser().parseFromString(html, "text/html").querySelectorAll('th[scope="row"]')];
    expect(rows.map((th) => th.textContent)).toEqual([
      "Cosmos Hub, Osmosis, Akash and other Cosmos-type chains",
      "Solana",
      "NEAR",
      "Polkadot",
      "THORChain",
    ]);
    expect(rows.flatMap((th) => [...th.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]))).toEqual([
      ["Cosmos Hub", "/staking/cosmos"],
      ["Osmosis", "/staking/osmosis"],
      ["Akash", "/staking/akash"],
      ["Solana", "/staking/solana"],
      ["NEAR", "/staking/near"],
      ["Polkadot", "/staking/polkadot"],
    ]);
    for (const href of ["/explore/validators", "/for-validators", "/staking/cosmos", "/staking/osmosis", "/staking/akash"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("leaves out the delegator-groups tab, byline and FAQ structured data", () => {
    expect(html).not.toContain("/communities?tab=delegators");
    expect(html).not.toContain("Written by Blue Collar Crypto");
    expect(html).not.toMatch(/FAQPage|acceptedAnswer/);
  });

  it("carries none of the staking pages' numbers", () => {
    expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(/\d+%|\d+[- ]days?\b|market value/);
  });

  it("is linked from the staking pages whose link list names it", () => {
    for (const slug of ["cosmos", "osmosis", "akash"] as const) {
      expect(STAKING_CHAIN_PAGES[slug].next).toContainEqual({ href: "/what-is-a-validator", label: "What is a validator?" });
    }
  });
});
