/**
 * BCC never puts price forward (Phillip). The community card's BACK showed
 * an NFT collection's floor, volume, listings and royalty while the
 * community page had already dropped them. Both now take holders and supply
 * from one plain module, collection-facts.ts.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CardCommunityDossier, CollectionStats } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { collectionFacts } = await import("@/components/cards/collection-facts");
const { CommunityDossierBack } = await import("@/components/cards/CommunityDossier");

afterEach(cleanup);

const stats = (over: Partial<CollectionStats> = {}): CollectionStats =>
  ({
    token_standard: "ERC-721",
    holders_display: "1,204",
    supply_display: "5,000",
    floor_display: "0.42 ETH",
    volume_display: "88 ETH",
    listed_display: "3%",
    royalty_display: "5%",
    min_balance_display: "1 NFT",
    marketplace: { url: "https://market.example/c/smiths", label: "Market" },
    ...over,
  }) as CollectionStats;

const dossier = (s: CollectionStats): CardCommunityDossier =>
  ({
    type: "nft",
    privacy: "open",
    member_count: 12,
    verification: null,
    chain_tag: "ethereum",
    trust_min: null,
    collection_stats: s,
    viewer_is_member: false,
    viewer_membership_status: "none",
  }) as unknown as CardCommunityDossier;

describe("collectionFacts: holders and supply, never market data", () => {
  it("returns holders and supply in that order, display strings verbatim", () => {
    expect(collectionFacts(stats())).toEqual([
      { key: "holders", label: "Holders", value: "1,204" },
      { key: "supply", label: "Supply", value: "5,000" },
    ]);
  });

  it("leaves out a figure the server sends as null", () => {
    expect(collectionFacts(stats({ holders_display: null })).map((f) => f.key)).toEqual(["supply"]);
  });
});

describe("the community card's back", () => {
  it("shows HOLDERS and SUPPLY, and no price or market figure even when the server sends them", () => {
    const { container } = render(<CommunityDossierBack dossier={dossier(stats())} requirementInStrip />);
    expect(screen.getByText("HOLDERS")).toBeInTheDocument();
    expect(screen.getByText("SUPPLY")).toBeInTheDocument();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/FLOOR|VOLUME|LISTED|ROYALTY/);
    expect(text).not.toMatch(/0\.42 ETH|88 ETH|3%|5%/);
  });

  it("keeps the marketplace link", () => {
    render(<CommunityDossierBack dossier={dossier(stats())} requirementInStrip />);
    expect(screen.getByRole("link", { name: /View on Market/ })).toHaveAttribute("href", "https://market.example/c/smiths");
  });

  it("leaves the holding requirement to the strip when the strip says it", () => {
    render(<CommunityDossierBack dossier={dossier(stats())} requirementInStrip />);
    expect(screen.queryByText("Own 1 NFT to join")).toBeNull();
  });

  it("says the holding requirement itself when the strip does not", () => {
    render(<CommunityDossierBack dossier={dossier(stats())} requirementInStrip={false} />);
    expect(screen.getAllByText("Own 1 NFT to join")).toHaveLength(1);
  });

  it("says nothing about a requirement a collection does not have", () => {
    render(<CommunityDossierBack dossier={dossier(stats({ min_balance_display: null }))} requirementInStrip={false} />);
    expect(screen.queryByText(/Own/)).toBeNull();
  });
});

describe("the shared rule is server-safe", () => {
  it("collection-facts.ts is a plain module: no \"use client\", no React, no hooks", () => {
    const src = readFileSync(resolve(process.cwd(), "src/components/cards/collection-facts.ts"), "utf-8");
    expect(src).not.toMatch(/^"use client"/m);
    expect(src).not.toMatch(/from "react"/);
    expect(src).not.toMatch(/\buse[A-Z]\w*\(/);
  });

  it("the card back and the community page both use it", () => {
    for (const p of ["src/components/cards/CommunityDossier.tsx", "src/components/groups/GroupDetailShell.tsx"]) {
      expect(readFileSync(resolve(process.cwd(), p), "utf-8"), p).toMatch(/collectionFacts\(stats\)/);
    }
  });
});
