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
  it("canonical and og:url are /, the title is the whole slogan, the share card is the site's", async () => {
    const { metadata } = await import("@/app/(main)/(marketing)/welcome/page");
    expect(metadata.alternates?.canonical).toBe("/");
    expect(metadata.openGraph?.url).toBe("/");
    expect(metadata.title).toEqual({ absolute: "Blue Collar Crypto — Reputation you can't buy" });
    expect(metadata.openGraph?.images).toEqual([
      { url: "/opengraph-image", width: 1200, height: 630, alt: "Blue Collar Crypto: the Floor" },
    ]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: ["/twitter-image"] });
    expect(metadata).not.toHaveProperty("robots");
  });
});

/**
 * The deployment the metadata is built on: the real production host, or
 * staging built as production (only the host differs). isIndexableEnvironment
 * reads both at call time.
 */
function onDeployment(indexable: boolean) {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXTAUTH_URL", indexable ? "https://bluecollarcrypto.io" : "https://stage.bluecollarcrypto.io");
}

describe("/t/[tag] has one canonical for its spellings", () => {
  afterEach(() => vi.unstubAllEnvs());

  // F-685 (private tracker): the tag feed matches a tag in any case, so
  // every spelling is one page, named in lower case. The title keeps the
  // spelling the link used.
  it.each([
    ["validators", "/t/validators", "#validators"],
    ["%23validators", "/t/validators", "#validators"],
    ["Validators", "/t/validators", "#Validators"],
    ["%23VALIDATORS", "/t/validators", "#VALIDATORS"],
    ["%23Cosmos%20Hub", "/t/cosmos%20hub", "#Cosmos Hub"],
  ])("/t/%s → %s", async (tag, canonical, title) => {
    const { generateMetadata } = await import("@/app/(main)/(app)/t/[tag]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ tag }) });
    expect(meta.alternates?.canonical).toBe(canonical);
    expect(meta.openGraph?.url).toBe(canonical);
    expect(meta.title).toEqual({ default: title, template: SITE_TITLE_TEMPLATE });
    expect(meta.openGraph?.title).toBe(title);
    expect(meta.description).toBe(`Posts tagged ${title} on the Floor.`);
  });

  it("a tag of any length gets a description cut to fit", async () => {
    const { generateMetadata } = await import("@/app/(main)/(app)/t/[tag]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ tag: "A".repeat(300) }) });
    expect(Array.from(String(meta.description)).length).toBeLessThanOrEqual(160);
    expect(String(meta.description)).toMatch(/^Posts tagged #A+…$/);
    expect(meta.alternates?.canonical).toBe(`/t/${"a".repeat(300)}`);
  });

  // Any word makes a tag URL, and the posts load in the browser: a crawler
  // may follow the page's links but not list the page.
  it("is noindex, follow on the production host", async () => {
    onDeployment(true);
    const { generateMetadata } = await import("@/app/(main)/(app)/t/[tag]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ tag: "validators" }) });
    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it("keeps the root's noindex, nofollow on any other deployment", async () => {
    onDeployment(false);
    const { generateMetadata } = await import("@/app/(main)/(app)/t/[tag]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ tag: "validators" }) });
    expect(meta.robots).toEqual(NOINDEX);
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
    getGroup.mockResolvedValue({ name: "Akash Hall", type: "hall", description: "Operators on Akash." });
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
    expect(meta.title).toBe("Akash Hall · Hall on the Floor");
    expect(meta.description).toBe("Operators on Akash.");
    // The anonymous read, the one a crawler gets.
    expect(getGroup.mock.calls[0]?.[1]).toBeNull();
  });

  it("the parent page agrees", async () => {
    const { generateMetadata } = await import("@/app/(main)/(app)/communities/[slug]/page");
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "akash-hall" }) });
    expect(meta.alternates?.canonical).toBe("/communities/akash-hall");
  });
});
