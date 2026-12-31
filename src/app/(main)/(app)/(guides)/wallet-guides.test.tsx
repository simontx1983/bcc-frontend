/**
 * The four wallet guides: the head, what the HTML holds, links that lead
 * somewhere, and that what they say about this site is what its code does.
 */

import type { Metadata } from "next";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));

import type { LongPage } from "@/lib/long-page";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import { UNSTAKING_WAITS } from "@/lib/staking/unstaking-times";
import { WALLET_CHAIN_CATALOG } from "@/lib/wallet/chain-catalog";
import { KEEP_WALLET_SAFE } from "@/lib/wallet-guides/keep-your-wallet-safe";
import { WHAT_IS_A_WALLET } from "@/lib/wallet-guides/what-is-a-crypto-wallet";
import { WALLET_ASKS } from "@/lib/wallet-guides/what-your-wallet-asks";
import { CHAIN_WALLETS, WHICH_WALLET } from "@/lib/wallet-guides/which-wallet-for-which-chain";

import * as safe from "./keep-your-wallet-safe/page";
import * as what from "./what-is-a-crypto-wallet/page";
import * as asks from "./what-your-wallet-asks/page";
import * as which from "./which-wallet-for-which-chain/page";

interface Guide {
  readonly page: LongPage;
  readonly title: string;
  readonly metadata: Metadata;
  readonly doc: Document;
}

function guide(page: LongPage, title: string, module: { default: () => React.JSX.Element; metadata: Metadata }): Guide {
  const html = renderToStaticMarkup(<module.default />);
  return { page, title, metadata: module.metadata, doc: new DOMParser().parseFromString(html, "text/html") };
}

const GUIDES: readonly Guide[] = [
  guide(WHAT_IS_A_WALLET, "What Is a Crypto Wallet? A Plain Guide for Beginners", what),
  guide(KEEP_WALLET_SAFE, "How to Keep Your Crypto Wallet Safe: A Plain Guide", safe),
  guide(WALLET_ASKS, "Connect, Sign or Approve? What Your Wallet Is Asking", asks),
  guide(WHICH_WALLET, "Which Crypto Wallet Works With Which Chain? 12 Chains", which),
];

const text = (doc: Document) => doc.body.textContent ?? "";
const rowsOf = (table: Element | undefined) =>
  [...(table?.querySelectorAll("tbody tr") ?? [])].map((tr) => [...tr.children].map((cell) => cell.textContent ?? ""));

describe.each(GUIDES.map((g) => [g.page.path, g] as const))("%s", (path, { page, title, metadata, doc }) => {
  it("has its search title without the site name, its canonical and a short enough description", () => {
    expect(metadata.title).toEqual({ absolute: title });
    expect(title.length).toBeLessThanOrEqual(60);
    expect(metadata.alternates?.canonical).toBe(path);
    expect((metadata.description ?? "").length).toBeGreaterThan(110);
    expect((metadata.description ?? "").length).toBeLessThanOrEqual(160);
  });

  it("is in the static sitemap once", () => {
    expect(STATIC_PATHS.filter((p) => p === path)).toHaveLength(1);
  });

  it("puts every heading, the byline and the sources in the HTML", () => {
    expect(doc.querySelector("h1")?.textContent).toBe(page.heading);
    expect([...doc.querySelectorAll("h2, h3")].map((h) => h.textContent)).toEqual([
      ...page.sections.map((s) => s.heading),
      "Short questions",
      ...page.questions.map((q) => q.question),
      "Where to go next",
      "Sources",
    ]);
    expect(text(doc)).toContain("This is information, not advice.");
    expect(text(doc)).toContain("Read on 31 December 2026.");
  });

  it("links to the other three, and only to pages and places that exist", () => {
    const hrefs = [...doc.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
    for (const other of GUIDES) if (other.page.path !== path) expect(hrefs.some((h) => h.startsWith(other.page.path)), other.page.path).toBe(true);
    for (const href of hrefs.filter((h) => !h.startsWith("https://"))) {
      const [to = "", place] = href.split("#");
      if (to !== "") expect([...STATIC_PATHS, "/explore/validators"], href).toContain(to.split("?")[0]);
      const target = to === "" ? doc : GUIDES.find((g) => g.page.path === to)?.doc;
      if (place !== undefined && target !== undefined) expect(target.getElementById(place), href).not.toBeNull();
    }
  });

  it("opens outside pages in a new tab, and none of them starts a download", () => {
    const outside = [...doc.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')];
    expect(outside.length).toBeGreaterThan(0);
    for (const a of outside) {
      expect(a.getAttribute("href"), a.textContent ?? "").toMatch(/^https:\/\//u);
      expect(a.getAttribute("href")).not.toMatch(/download|play\.google|apps\.apple|chromewebstore/u);
      expect(a.getAttribute("target")).toBe("_blank");
    }
  });
});

describe("what the guides say about this site", () => {
  // Two chains of the picker that the guide leaves out for now, on purpose.
  const NOT_NAMED = ["injective", "thorchain"];
  const labels = (type: string) =>
    WALLET_CHAIN_CATALOG.filter((c) => c.chainType === type && !NOT_NAMED.includes(c.slug)).map((c) => c.label).sort();
  const covers = (wallet: string) => {
    const sentence = new RegExp(`${wallet} here covers ([^.]+)\\.`, "u").exec(text(GUIDES[3]!.doc))?.[1] ?? "";
    return sentence.split(/, | and /u).sort();
  };

  it("names chains for Keplr and MetaMask that the wallet picker has", () => {
    expect(covers("Keplr")).toEqual(labels("cosmos"));
    expect(covers("MetaMask")).toEqual(labels("evm"));
  });

  it("has a row for each of the 12 chains the other guides compare", () => {
    expect(CHAIN_WALLETS.map(([slug]) => slug).sort()).toEqual(UNSTAKING_WAITS.map(([slug]) => slug).sort());
    expect(rowsOf(GUIDES[3]!.doc.querySelectorAll("table")[0])).toHaveLength(12);
    expect(CHAIN_WALLETS.filter(([, , need]) => need.startsWith("Cosmos"))).toHaveLength(8);
  });

  it("offers no wallet for NEAR, and nothing by wallet for THORChain", () => {
    const rows = rowsOf(GUIDES[3]!.doc.querySelectorAll("table")[1]);
    expect(rows.find(([name]) => name === "NEAR wallets")).toEqual(["NEAR wallets", "Not yet", "Not yet"]);
    expect(rows.flat().join(" ")).not.toContain("THORChain");
    expect(text(GUIDES[3]!.doc)).toContain("Do you run a validator on NEAR or THORChain? A wallet can't claim the page yet");
  });

  // The claim table names keys that many operators keep offline (ClaimFlow, solana).
  it("tells an operator to leave an offline key where it is, with the way by hand", () => {
    const doc = GUIDES[3]!.doc;
    expect(text(doc)).toContain("withdraw authority");
    const words = [...doc.querySelectorAll("p")].find((p) => p.textContent?.includes("offline? Leave it there."));
    expect(words?.querySelector("a")?.getAttribute("href")).toBe("/for-validators#by-hand");
  });

  it("says we never ask for a phrase, a key or coins, and both ways a linked wallet can show", () => {
    expect(text(GUIDES[1]!.doc)).toContain("We never ask for your recovery phrase, your private key or your coins.");
    expect(text(GUIDES[2]!.doc)).toContain("We never ask you to send coins or to approve spending.");
    const privacy = WHICH_WALLET.questions.find((q) => q.question.startsWith("Can other members"))?.answer;
    expect(privacy).toContain("ties your account to that validator in public");
    expect(privacy).toContain("shows that you hold or stake at least what it asks for");
  });
});
