/**
 * The NFT collections in /sitemaps/static.xml: listed while a fresh and whole
 * read of the public list has them, and never at the cost of the fixed pages.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ list: vi.fn(), captureMessage: vi.fn() }));

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: h.captureMessage }));
vi.mock("@/lib/api/client", () => ({ bccFetch: vi.fn(), bccFetchAsClient: vi.fn(), bccFetchAnonSeed: h.list }));

const { NFT_INTRODUCTIONS } = await import("@/lib/communities/nft-introductions");
const { readSection, SITEMAP_CACHE_SECONDS, STATIC_PATHS } = await import("@/lib/seo/public-index");

const BAD_KIDS = NFT_INTRODUCTIONS.find((e) => e.name === "Bad Kids")!;
const BIT_KIDS = NFT_INTRODUCTIONS.find((e) => e.name === "Bit Kids")!;
const FIDELION = NFT_INTRODUCTIONS.find((e) => e.name === "Fidelion")!;

/** The public list's item for a collection with an introduction. */
const item = (e: typeof BAD_KIDS, over: Record<string, unknown> = {}) => ({
  group_id: e.groupId,
  slug: `holders-${e.name.toLowerCase().replace(/ /gu, "-")}`,
  name: `Holders: ${e.name}`,
  type: "nft",
  privacy: "closed",
  description: `On-chain verified holders of ${e.name}. Auto-managed.`,
  chain_tag: e.chain,
  collection_stats: { marketplace: { url: `https://www.stargaze.zone/m/${e.contract}`, label: "Stargaze" } },
  ...over,
});
/** Collections without an introduction. */
const others = (count: number, from = 1) => Array.from({ length: count }, (_, i) => ({ ...item(BAD_KIDS), group_id: from + i }));

const answer = (items: unknown[], total = items.length, ageMs = 0) => ({ data: { items, pagination: { total } }, ageMs });

/** What the section adds to the fixed pages, which must all be there every time. */
async function listed(): Promise<string[]> {
  const read = await readSection("static");
  if (read.kind !== "ok") throw new Error(read.kind);
  expect(read.value.slice(0, STATIC_PATHS.length)).toEqual([...STATIC_PATHS]);
  return read.value.slice(STATIC_PATHS.length);
}

beforeEach(() => {
  h.list.mockReset();
  h.captureMessage.mockReset();
});

describe("listed", () => {
  it("exactly the collections with an introduction, from one read", async () => {
    h.list.mockResolvedValue(answer([item(BAD_KIDS), ...others(3), item(BIT_KIDS)]));
    expect(await listed()).toEqual(["/communities/holders-bad-kids", "/communities/holders-bit-kids"]);
    expect(h.list.mock.calls).toEqual([["groups?kind=nft&page=1&page_size=50", 60]]);
    expect(h.captureMessage).not.toHaveBeenCalled();
  });

  it("by the address the server stores", async () => {
    h.list.mockResolvedValue(answer([item(BAD_KIDS, { slug: "holders-bad-kids-%f0%9f%90%b5" })]));
    expect(await listed()).toEqual(["/communities/holders-bad-kids-%f0%9f%90%b5"]);
  });

  it("from a second page too, when the list is longer than one", async () => {
    h.list.mockResolvedValueOnce(answer(others(50), 51)).mockResolvedValueOnce(answer([item(BAD_KIDS)], 51));
    expect(await listed()).toEqual(["/communities/holders-bad-kids"]);
    expect(h.list.mock.calls.map(([path]) => path)).toEqual([
      "groups?kind=nft&page=1&page_size=50",
      "groups?kind=nft&page=2&page_size=50",
    ]);
  });

  it("a collection the server sends no contract for", async () => {
    h.list.mockResolvedValue(answer([item(FIDELION, { collection_stats: { marketplace: null } })]));
    expect(await listed()).toEqual(["/communities/holders-fidelion"]);
  });

  it("a saved copy up to the sections' own window old", async () => {
    h.list.mockResolvedValue(answer([item(BAD_KIDS)], 1, SITEMAP_CACHE_SECONDS * 1000));
    expect(await listed()).toEqual(["/communities/holders-bad-kids"]);
  });
});

describe("not listed: that page alone", () => {
  it.each([
    ["secret", [item(BAD_KIDS, { privacy: "secret" })]],
    ["renamed", [item(BAD_KIDS, { name: "Holders: Worse Kids" })]],
    ["described by its owner", [item(BAD_KIDS, { description: "We draw badly." })]],
    ["unpublished, so not in the list", []],
  ])("%s", async (_what, bad) => {
    h.list.mockResolvedValue(answer([...bad, item(BIT_KIDS)]));
    expect(await listed()).toEqual(["/communities/holders-bit-kids"]);
    expect(h.captureMessage).not.toHaveBeenCalled();
  });
});

describe("no collection is listed, the fixed pages all stay, and it is reported", () => {
  it.each([
    ["the read fails", () => h.list.mockRejectedValue(new Error("down")), "the read failed"],
    [
      "a later page fails",
      () => h.list.mockResolvedValueOnce(answer([item(BAD_KIDS), ...others(49)], 51)).mockRejectedValueOnce(new Error("down")),
      "the read failed",
    ],
    [
      "the saved copy is older than the window: the API stopped answering",
      () => h.list.mockResolvedValue(answer([item(BAD_KIDS)], 1, SITEMAP_CACHE_SECONDS * 1000 + 1)),
      "the saved copy is too old",
    ],
    ["the server counts more than it sent", () => h.list.mockResolvedValue(answer([item(BAD_KIDS)], 2)), "the list is not whole"],
    [
      "the list moved between two pages, so one group came twice",
      () => h.list.mockResolvedValueOnce(answer([item(BAD_KIDS), ...others(49)], 51)).mockResolvedValueOnce(answer([item(BAD_KIDS)], 51)),
      "the list is not whole",
    ],
  ])("%s", async (_what, script, reason) => {
    script();
    expect(await listed()).toEqual([]);
    expect(h.captureMessage).toHaveBeenCalledTimes(1);
    expect(h.captureMessage).toHaveBeenCalledWith("[sitemap] left out the NFT collections", expect.objectContaining({ extra: { reason } }));
  });

  it("the list never ends: it stops after ten pages", async () => {
    h.list.mockImplementation(async (path: string) => answer(others(50, 50 * Number(/page=(\d+)/u.exec(path)?.[1])), 9999));
    expect(await listed()).toEqual([]);
    expect(h.list).toHaveBeenCalledTimes(10);
  });
});
