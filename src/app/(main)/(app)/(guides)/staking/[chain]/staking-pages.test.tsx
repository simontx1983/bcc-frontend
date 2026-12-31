/**
 * The staking pages: which addresses exist, what the head says, what the
 * HTML holds, and the rules their words live under (the byline on every
 * page, the market value sentence exactly once per page and nowhere else,
 * no figure our server doesn't send, no FAQ structured data).
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const NOT_FOUND = vi.hoisted(() => new Error("NEXT_NOT_FOUND"));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw NOT_FOUND;
  },
}));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import { ROUTE_MOVES } from "@/lib/route-moves";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import {
  STAKING_BYLINE,
  STAKING_CHAIN_PAGES,
  STAKING_CHAIN_SLUGS,
  stakingChainPage,
  stakingPageAt,
  stakingPageHref,
  type StakingChainPage,
} from "@/lib/staking/chain-pages";
import { longText, type LongInline } from "@/lib/long-page";

import StakingChainRoute, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

const ADDRESSES = STAKING_CHAIN_SLUGS.map((slug) => STAKING_CHAIN_PAGES[slug].address);

const render = async (chain: string) => renderToStaticMarkup(await StakingChainRoute({ params: Promise.resolve({ chain }) }));

/** Every string a page carries, in reading order. */
function allText(page: StakingChainPage): string[] {
  const inline = (parts: readonly LongInline[]) => longText(parts);
  return [
    page.heading,
    page.description,
    inline(page.intro),
    ...(page.introMore ?? []).map(inline),
    ...page.sections.flatMap((s) => [
      s.heading,
      ...s.blocks.flatMap((b) =>
        b.kind === "p"
          ? [inline(b.text)]
          : b.kind === "list"
            ? b.items.map(inline)
            : b.kind === "link"
              ? [b.label]
              : [...b.head, ...b.rows.flat().map(longText)],
      ),
    ]),
    ...page.questions.flatMap((q) => [q.question, longText(q.answer)]),
    ...page.next.map((n) => n.label),
  ];
}

describe("the staking routes", () => {
  it("exist at the eight addresses, and answer 404 for anything else", async () => {
    expect(generateStaticParams()).toEqual([
      { chain: "cosmos" },
      { chain: "osmosis" },
      { chain: "akash" },
      { chain: "cronos-pos" },
      { chain: "polkadot" },
      { chain: "injective" },
      { chain: "near" },
      { chain: "solana" },
    ]);
    expect(dynamicParams).toBe(false);
    for (const bad of ["juno", "Injective", "Cosmos", "cosmoshub", "cronos", "cryptoorgchain", "", "constructor", "__proto__", "toString"]) {
      expect(stakingPageAt(bad), bad).toBeNull();
      await expect(render(bad), bad).rejects.toBe(NOT_FOUND);
      await expect(generateMetadata({ params: Promise.resolve({ chain: bad }) }), bad).rejects.toBe(NOT_FOUND);
    }
  });

  it("are in the static sitemap, once each", () => {
    for (const address of ADDRESSES) {
      expect(STATIC_PATHS.filter((p) => p === `/staking/${address}`)).toHaveLength(1);
    }
  });

  it("name a page by its address in the breadcrumbs, never by a chain slug that differs", async () => {
    const html = await render("cronos-pos");
    expect(html).toContain("https://bluecollarcrypto.io/staking/cronos-pos");
    expect(html).not.toContain("/staking/cryptoorgchain");
  });

  it("forward a chain's slug to its page wherever the two differ", () => {
    const moved = STAKING_CHAIN_SLUGS.filter((slug) => STAKING_CHAIN_PAGES[slug].address !== slug);
    expect(moved).toEqual(["cryptoorgchain"]);
    expect(ROUTE_MOVES.filter((m) => m.source.startsWith("/staking/"))).toEqual([
      { source: "/staking/cryptoorgchain", destination: "/staking/cronos-pos", permanent: true },
    ]);
    expect(stakingChainPage("cronos-pos")).toBeNull();
  });
});

describe.each(STAKING_CHAIN_SLUGS)("the %s staking page", (slug) => {
  const page = STAKING_CHAIN_PAGES[slug];
  const { address } = page;

  it("has a tab title equal to its heading, its own canonical and its description", async () => {
    const m = await generateMetadata({ params: Promise.resolve({ chain: address }) });
    expect(m.title).toEqual({ absolute: page.heading });
    expect(m.alternates?.canonical).toBe(`/staking/${address}`);
    expect(m.description).toBe(page.description);
    expect(page.heading.length).toBeLessThanOrEqual(65);
    expect(page.description.length).toBeLessThanOrEqual(160);
  });

  it("puts the heading, the byline, the text and the links in the HTML", async () => {
    const html = await render(address);
    expect(html).toContain(`<h1 id="page-title"`);
    expect(html).toContain(STAKING_BYLINE);
    // By their words: a hyphenated one is wrapped so it can't break over two lines.
    const doc = new DOMParser().parseFromString(html, "text/html");
    const headings = [...doc.querySelectorAll("h1, h2, h3")].map((h) => h.textContent);
    for (const words of [page.heading, ...page.sections.map((s) => s.heading), ...page.questions.map((q) => q.question)]) {
      expect(headings).toContain(words);
    }
    for (const word of page.heading.match(/\S+-\S+/g) ?? []) {
      expect(doc.querySelector("h1 span.whitespace-nowrap")?.textContent).toBe(word);
    }
    for (const n of page.next) {
      expect(html).toContain(`href="${n.href.replace(/&/g, "&amp;")}"`);
      expect(html).toContain(n.label);
    }
    expect(html).toContain('href="/for-validators"');
    // Where the link says "active", it asks the list for those.
    const active = slug === "polkadot" || slug === "near" || slug === "solana";
    const list = active ? `/explore/validators?chain=${slug}&amp;status=active` : `/explore/validators?chain=${slug}`;
    expect(html).toContain(`href="${list}"`);
    // Beside the page's own wait.
    expect(html).toContain('href="/unstaking-times"');
  });

  it("says the market value sentence once, and no other price talk", async () => {
    const html = await render(address);
    expect(html.match(/market value/g)).toHaveLength(1);
    expect(page.description).not.toMatch(/market value|price|apy|return/i);
    expect(page.heading).not.toMatch(/market value|price|apy|return/i);
    const sentence = allText(page).filter((t) => t.includes("market value"));
    expect(sentence).toHaveLength(1);
    // NEAR and Solana take no stake, so theirs doesn't speak of "the chain's penalties".
    const noStakeTaken: Partial<Record<typeof slug, string>> = {
      near: "Penalties aren't the only risk: the market value of NEAR can rise or fall while you wait.",
      solana: "Penalties aren't the only risk: the market value of SOL can rise or fall while it's staked.",
    };
    expect(sentence[0]).toContain(
      noStakeTaken[slug] ?? "These are the chain's penalties. They aren't the only risk: the market value of ",
    );
  });

  it("carries no figure that needs live data, and no stray punctuation where one was left out", () => {
    for (const t of allText(page)) {
      expect(t, t).not.toMatch(/[⟨⟩]/);
      expect(t, t).not.toMatch(/ {2}| ,|,\./);
      expect(t, t).not.toMatch(/charge the same|places are taken|room for \d+/i);
      // A count of validators is a snapshot: it has to say its date.
      if (/\d+ active validators|of the \d+ /i.test(t)) expect(t).toContain("16 December 2026, ");
      // A chain's own rule may be in hours; a time worked out from today's speed may not.
      // NEAR's and Solana's approved texts give their measured waits; the file's header
      // has them re-read monthly.
      if (slug !== "near" && slug !== "solana") {
        expect(t, t).not.toMatch(/at today's speed|about [\d.]+ hours/i);
      }
    }
  });

  it("has no FAQ structured data", async () => {
    const html = await render(address);
    expect(html).not.toMatch(/FAQPage|"Question"|acceptedAnswer/);
  });
});

describe("the Injective page", () => {
  it("links its third answer to the seven checks, and prints the Hub address as text only", async () => {
    const html = await render("injective");
    expect(html).toContain('href="/how-to-choose-a-validator">These seven checks</a>');
    expect(html).toContain("injhub.com");
    expect(html).not.toMatch(/href="[^"]*injhub/);
  });
});

describe("the NEAR page", () => {
  it("numbers its two steps, and links its last answer to the seven checks", async () => {
    const doc = new DOMParser().parseFromString(await render("near"), "text/html");
    const steps = [...doc.querySelectorAll("ol.list-decimal > li")].map((li) => li.textContent);
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatch(/^Unstake\. /);
    expect(steps[1]).toMatch(/^Withdraw\. /);
    expect(doc.querySelector('a[href="/how-to-choose-a-validator"]')).not.toBeNull();
    expect([...doc.querySelectorAll("a")].map((a) => a.textContent)).toContain("These seven checks");
  });

  it("leaves the other pages' lists as bullets", async () => {
    expect(await render("injective")).not.toContain("<ol class=\"mt-4");
  });
});

describe("the Solana page", () => {
  it("has two opening paragraphs, two numbered steps and the two commissions as bullets", async () => {
    const doc = new DOMParser().parseFromString(await render("solana"), "text/html");
    expect(doc.body.textContent).toContain("validators can charge a second commission.");
    expect(doc.querySelectorAll("ol.list-decimal > li")).toHaveLength(2);
    const bold = [...doc.querySelectorAll("ul.list-disc > li strong")].map((s) => s.textContent);
    expect(bold.slice(0, 2)).toEqual(["New SOL.", "Tips from traders,"]);
    expect(bold).toHaveLength(6);
  });

});

describe("token amounts", () => {
  it("are two minimums on the Polkadot page and one on the Solana page", () => {
    const amounts = STAKING_CHAIN_SLUGS.flatMap((slug) =>
      allText(STAKING_CHAIN_PAGES[slug])
        .flatMap((t) => t.match(/\b\d(?:[\d,.]*\d)? (?:ATOM|OSMO|AKT|CRO|DOT|INJ|NEAR|SOL)\b/g) ?? []),
    );
    expect(amounts).toEqual(["250 DOT", "1 DOT", "1 SOL", "1 SOL", "1 SOL"]);
  });
});

describe("Akash's move to Solana", () => {
  it("comes first on the Akash page, with what works today, no day for the cutover, and both sources", async () => {
    const first = STAKING_CHAIN_PAGES.akash.sections[0];
    expect(first?.heading).toBe("Akash is moving to Solana");
    const words = (first?.blocks ?? []).map((b) => (b.kind === "p" ? longText(b.text) : "")).join(" ");
    expect(words).toContain("It has no date yet and needs a vote of its own.");
    expect(words).toContain("Until then, staking works as this page describes, and rewards go on.");
    expect(words).toContain("AKT can't be staked on Solana today.");
    // Before anybody waits 21 days for nothing.
    expect(words).toContain("Small amounts can't be moved for now, so check the limit before you unstake.");
    // The wait named here is the page's own.
    expect(words).toContain("which takes 21 days");

    const page = new DOMParser().parseFromString(await render("akash"), "text/html");
    const out = [...page.querySelectorAll('a[href^="https://"]')].map((a) => [a.getAttribute("href"), a.getAttribute("target")]);
    expect(out).toEqual([
      ["https://www.mintscan.io/akash/proposals/346", "_blank"],
      ["https://akash.network/blog/november-2026-at-akash/", "_blank"],
    ]);
  });
});

describe("the page's links in", () => {
  it("name a page only for the chains that have one", () => {
    expect(stakingPageHref("cryptoorgchain")).toBe("/staking/cronos-pos");
    expect(stakingPageHref("cronos-pos")).toBeNull();
    expect(stakingPageHref("cosmos")).toBe("/staking/cosmos");
    expect(stakingPageHref("osmosis")).toBe("/staking/osmosis");
    expect(stakingPageHref("akash")).toBe("/staking/akash");
    expect(stakingPageHref("injective")).toBe("/staking/injective");
    expect(stakingPageHref("near")).toBe("/staking/near");
    expect(stakingPageHref("solana")).toBe("/staking/solana");
    expect(stakingPageHref("juno")).toBeNull();
    expect(stakingPageHref(null)).toBeNull();
    expect(stakingPageHref(undefined)).toBeNull();
    expect(stakingPageHref("")).toBeNull();
  });
});

describe("the market value sentence stays on these pages and /staking-risks", () => {
  it("is written in their two source files under src, and nowhere else", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          if (readFileSync(p, "utf8").includes("the market value of ")) hits.push(relative(process.cwd(), p).replace(/\\/g, "/"));
        }
      }
    };
    walk(join(process.cwd(), "src"));
    expect(hits.sort()).toEqual(["src/lib/staking/chain-pages.ts", "src/lib/staking/staking-risks.ts"]);
  }, 60_000); // reads every file under src: slow on a cold disk
});
