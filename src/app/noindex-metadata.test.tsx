/**
 * F-673 (private tracker): the pages that answer HTTP 200 without being
 * content say `noindex` in their metadata, and the duplicate URLs name
 * their canonical. Run against the real route modules with their heavy
 * children stubbed.
 */

import type { Metadata } from "next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SITE_TITLE_TEMPLATE } from "@/lib/seo/page-metadata";

const getGroup = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/components/search/SearchResultsPage", () => ({ SearchResultsPage: () => null }));
vi.mock("@/components/feed/TagFeedView", () => ({ TagFeedView: () => null }));
vi.mock("@/components/auth/AuthRedirectNotice", () => ({ AuthRedirectNotice: () => null }));
vi.mock("@/components/layout/shells/MinimalShell", () => ({ MinimalShell: () => null }));
vi.mock("@/components/creator/NftPieceDetail", () => ({ NftPieceDetail: () => null }));
vi.mock("@/components/landing/FloorIntro", () => ({ FloorIntro: () => null }));
vi.mock("@/app/(main)/(app)/communities/[slug]/community-detail", () => ({ CommunityDetail: () => null }));
vi.mock("@/lib/api/groups-detail-endpoints", () => ({ getGroup }));

const NOINDEX = { index: false, follow: false };

describe("/search is never indexed", () => {
  it("without a query", async () => {
    const { generateMetadata } = await import("@/app/(main)/(app)/search/page");
    const meta = await generateMetadata({ searchParams: Promise.resolve({}) });
    expect(meta.robots).toEqual(NOINDEX);
    expect(meta.title).toBe("Search");
  });

  it("with a query: the title names it, the robots tag stays", async () => {
    const { generateMetadata } = await import("@/app/(main)/(app)/search/page");
    const meta = await generateMetadata({ searchParams: Promise.resolve({ q: " akash ", tab: "pages" }) });
    expect(meta.robots).toEqual(NOINDEX);
    expect(meta.title).toBe("Search: akash");
  });
});

describe("the (auth) group is noindex from its layout", () => {
  it("sets robots once, for every page below", async () => {
    const { metadata } = await import("@/app/(auth)/layout");
    expect(metadata.robots).toEqual(NOINDEX);
  });

  it("the sign-in and sign-up pages set no robots of their own, so the layout's stands", async () => {
    const login = await import("@/app/(auth)/login/page");
    const signup = await import("@/app/(auth)/signup/page");
    expect(login.metadata).not.toHaveProperty("robots");
    expect(signup.metadata).not.toHaveProperty("robots");
    expect(login.metadata.alternates?.canonical).toBe("/login");
  });
});

describe("other non-content 200s", () => {
  it("/communities/new (a client page) is noindex through its layout", async () => {
    const { metadata } = await import("@/app/(main)/(app)/communities/new/layout");
    expect(metadata.robots).toEqual(NOINDEX);
    // A layout title carries the template on (see SITE_TITLE_TEMPLATE).
    expect(metadata.title).toEqual({ default: "Start a community", template: SITE_TITLE_TEMPLATE });
  });

  it("/c/[slug]/[tokenId] is noindex while the URL needs ?chain&contract", async () => {
    const { metadata } = await import("@/app/(main)/(app)/c/[slug]/[tokenId]/page");
    expect(metadata.robots).toEqual(NOINDEX);
  });
});

describe("the landing at /welcome is the same page as /", () => {
  it("uses the page's own heading as its title, the root canonical, and the site's share card", async () => {
    const { metadata } = await import("@/app/(main)/(marketing)/welcome/page");
    expect(metadata.alternates?.canonical).toBe("/");
    expect(metadata.openGraph?.url).toBe("/");
    expect(metadata.title).toEqual({ absolute: "Reputation you can’t buy · Blue Collar Crypto" });
    expect(metadata.description).toBe(
      "Look up crypto validators and their public rank and commission. Once an operator claims a page, members can review it. Nobody here can buy a better score.",
    );
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(metadata.openGraph?.title).toBe("Reputation you can’t buy · Blue Collar Crypto");
    expect(metadata.openGraph?.images).toEqual([
      { url: "/opengraph-image", width: 1200, height: 630, alt: "Blue Collar Crypto: the Floor" },
    ]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: ["/twitter-image"] });
    expect(metadata).not.toHaveProperty("robots");
  });
});

describe("/t/[tag] has one canonical for its spellings", () => {
  it.each([
    ["validators", "/t/validators"],
    ["%23validators", "/t/validators"],
    ["%23cosmos%20hub", "/t/cosmos%20hub"],
  ])("/t/%s → %s", async (tag, canonical) => {
    const { generateMetadata } = await import("@/app/(main)/(app)/t/[tag]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ tag }) });
    expect(meta.alternates?.canonical).toBe(canonical);
    expect(meta.title).toBe(`#${decodeURIComponent(tag).replace(/^#/, "")}`);
  });

  it("a bare # has no canonical to offer (the page 404s)", async () => {
    const { generateMetadata } = await import("@/app/(main)/(app)/t/[tag]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ tag: "%23" }) });
    expect(meta).toEqual({ title: "Hashtag" });
  });
});

describe("a community's tab routes canonicalise to the community", () => {
  beforeEach(() => {
    getGroup.mockReset();
    getGroup.mockResolvedValue({
      slug: "akash-hall", name: "Akash Hall", type: "hall", privacy: "open", chain_tag: "akash", collection_stats: null,
      description: "The Akash union hall — an open floor for everyone on Akash. Auto-managed.",
      card: { stats: [{ key: "validators", label: "Validators", value: "101", raw: 101, format: "count" }] },
    });
  });
  afterEach(() => getGroup.mockReset());

  it.each([
    ["about", "@/app/(main)/(app)/communities/[slug]/about/page"],
    ["members", "@/app/(main)/(app)/communities/[slug]/members/page"],
  ])("/communities/[slug]/%s", async (_tab, mod) => {
    const { generateMetadata } = (await import(mod)) as { generateMetadata: (p: { params: Promise<{ slug: string }> }) => Promise<Metadata> };
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "akash-hall" }) });
    expect(meta.alternates?.canonical).toBe("/communities/akash-hall");
    expect(meta.openGraph?.url).toBe("/communities/akash-hall");
    expect(meta.title).toBe("Akash Hall: open community for Akash");
    expect(meta.description).toBe(
      "Akash Hall is the open community for Akash. Look up the chain’s 101 validators, ask a question or post your own update. Anyone can join.",
    );
    // The anonymous read, the one a crawler gets.
    expect(getGroup.mock.calls[0]?.[1]).toBeNull();
  });

  it("the parent page agrees", async () => {
    const { generateMetadata } = await import("@/app/(main)/(app)/communities/[slug]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "akash-hall" }) });
    expect(meta.alternates?.canonical).toBe("/communities/akash-hall");
  });
});
