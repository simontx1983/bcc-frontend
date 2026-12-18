/**
 * A public page with nothing on it stays out of search until there is
 * something on it. The server's count decides; a failed read never does.
 * Run through the real route modules and the real API path builders.
 */

import type { Metadata } from "next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const bccFetch = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/client", () => ({ bccFetch, bccFetchAsClient: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "http://localhost/wp-json/bcc/v1" } }));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("@/components/feed/TagFeedView", () => ({ TagFeedView: () => null }));
vi.mock("@/app/(main)/(app)/explore/KindDirectoryPage", () => ({ KindDirectoryPage: () => null }));
vi.mock("@/app/(main)/(app)/explore/ExploreGroupListPage", () => ({ exploreGroupListPage: () => null }));
vi.mock("@/app/(main)/(app)/explore/NftCollectionsViews", () => ({ NftCollectionsViews: () => null }));

const { isEmptyListPage } = await import("./empty-pages");
const { STATIC_PATHS } = await import("./public-index");
const projects = await import("@/app/(main)/(app)/explore/projects/page");
const creators = await import("@/app/(main)/(app)/explore/creators/page");
const validatorCommunities = await import("@/app/(main)/(app)/explore/validator-communities/page");
const holderGroups = await import("@/app/(main)/(app)/explore/creators/groups/page");
const mentors = await import("@/app/(main)/(app)/members/mentors/layout");
const tagPage = await import("@/app/(main)/(app)/t/[tag]/page");

const OUT = { index: false, follow: true };
const total = (n: unknown) => ({ items: [], pagination: { total: n } });

const ORIGINAL_ENV = { ...process.env };
beforeEach(() => {
  bccFetch.mockReset();
  process.env["VERCEL_ENV"] = "production";
  process.env["NEXTAUTH_URL"] = "https://bluecollarcrypto.io";
});
afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

const LISTS: ReadonlyArray<[string, string, () => Promise<Metadata>]> = [
  ["/explore/projects", "cards?kind=project&per_page=1", projects.generateMetadata],
  ["/explore/creators", "cards?kind=creator&per_page=1", creators.generateMetadata],
  ["/explore/validator-communities", "groups?kind=validator&page_size=1", validatorCommunities.generateMetadata],
  ["/explore/creators/groups", "groups?kind=nft&page_size=1", holderGroups.generateMetadata],
  ["/members/mentors", "members?per_page=1&mentors=1", mentors.generateMetadata],
];

describe.each(LISTS)("%s", (path, read, generateMetadata) => {
  it("a count of 0 → out of search; title and canonical unchanged", async () => {
    bccFetch.mockResolvedValue(total(0));
    const meta = await generateMetadata();
    expect(meta.robots).toEqual(OUT);
    expect(meta.alternates?.canonical).toBe(path);
    expect(await isEmptyListPage(path)).toBe(true);
  });

  it("one small read of its own list, with no token, shared for a minute", async () => {
    bccFetch.mockResolvedValue(total(0));
    await generateMetadata();
    expect(bccFetch.mock.calls).toEqual([[read, { method: "GET", token: null, revalidate: 60 }]]);
  });

  it("anything on it → indexed", async () => {
    bccFetch.mockResolvedValue(total(1));
    expect((await generateMetadata()).robots).toBeUndefined();
    expect(await isEmptyListPage(path)).toBe(false);
  });

  it.each([["a missing count", total(undefined)], ["null", total(null)], ["no pagination", { items: [] }]])(
    "%s is no answer → indexed",
    async (_label, answer) => {
      bccFetch.mockResolvedValue(answer);
      expect((await generateMetadata()).robots).toBeUndefined();
    },
  );

  it("a failed read → indexed", async () => {
    bccFetch.mockRejectedValue(new Error("down"));
    expect((await generateMetadata()).robots).toBeUndefined();
    expect(await isEmptyListPage(path)).toBe(false);
  });

  it("off the indexable deployment: no read, and no tag to replace the root's", async () => {
    process.env["NEXTAUTH_URL"] = "https://stage.bluecollarcrypto.io";
    bccFetch.mockResolvedValue(total(0));
    expect((await generateMetadata()).robots).toBeUndefined();
    expect(bccFetch).not.toHaveBeenCalled();
  });
});

describe("the sitemap's fixed pages", () => {
  it("every list page with a rule is one of them", () => {
    for (const [path] of LISTS) expect(STATIC_PATHS).toContain(path);
  });

  it("the other fixed pages are never empty, and are not asked about", async () => {
    const others = STATIC_PATHS.filter((p) => !LISTS.some(([path]) => path === p));
    for (const p of [...others, "toString"]) expect(await isEmptyListPage(p)).toBe(false);
    expect(bccFetch).not.toHaveBeenCalled();
  });
});

describe("/t/[tag]", () => {
  const meta = (tag: string) => tagPage.generateMetadata({ params: Promise.resolve({ tag }) });
  const feed = (items: unknown[], has_more: boolean) => ({ items, pagination: { next_cursor: null, has_more } });

  it("no posts → out of search; asks for one post, with no token", async () => {
    bccFetch.mockResolvedValue(feed([], false));
    const m = await meta("%23validators");
    expect(m.robots).toEqual(OUT);
    expect(m.title).toBe("#validators");
    expect(bccFetch.mock.calls).toEqual([["feed/tag?limit=1&tag=validators", { method: "GET", token: null, revalidate: 60 }]]);
  });

  it("a post → indexed", async () => {
    bccFetch.mockResolvedValue(feed([{ id: "feed_1" }], false));
    expect((await meta("validators")).robots).toBeUndefined();
  });

  it("an empty first page with more behind it → indexed", async () => {
    bccFetch.mockResolvedValue(feed([], true));
    expect((await meta("validators")).robots).toBeUndefined();
  });

  it("a failed read → indexed", async () => {
    bccFetch.mockRejectedValue(new Error("down"));
    expect((await meta("validators")).robots).toBeUndefined();
  });

  it("off the indexable deployment: no read", async () => {
    process.env["VERCEL_ENV"] = "preview";
    expect((await meta("validators")).robots).toBeUndefined();
    expect(bccFetch).not.toHaveBeenCalled();
  });
});
