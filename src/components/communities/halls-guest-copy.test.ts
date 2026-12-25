// @vitest-environment node
/**
 * Explore ▸ Chain Halls and a single Hall read the shared guest copy when
 * signed out, and only then.
 *
 * The real loaders, endpoint wrappers, client and guest cache module run
 * here. Faked: the origin (a counting `fetch`), the clock, and Next's
 * `unstable_cache`, by a store that keeps an entry for good, so any limit
 * on a copy's age is the guest cache's own. That module is tested against
 * Next's real cache in `lib/api/anon-read-cache.test.ts`.
 *
 *   - a guest's second load is served the copy, and reads nothing;
 *   - a signed-in load neither reads nor writes it;
 *   - the copy's age limit is the other public pages' limit;
 *   - the Communities list stays fresh for guests.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const store = vi.hoisted(() => ({ entries: new Map<string, unknown>(), windows: [] as unknown[] }));
vi.mock("next/cache", () => ({
  unstable_cache:
    (work: (...args: unknown[]) => Promise<unknown>, keyParts: unknown, options: { revalidate: unknown }) =>
    async (...args: unknown[]) => {
      store.windows.push(options.revalidate);
      const key = JSON.stringify([keyParts, args]);
      if (!store.entries.has(key)) store.entries.set(key, await work(...args));
      return store.entries.get(key);
    },
}));

import { loadGroupList } from "@/components/communities/GroupListResults";
import { loadHalls } from "@/components/communities/HallsTabPanel";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getGroup } from "@/lib/api/groups-detail-endpoints";
import { getHall } from "@/lib/api/halls-endpoints";

/** Every request that reached the API: who asked, and which answer it got. */
const reads: Array<{ url: string; authorization: string | null }> = [];

const originFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  reads.push({ url: String(input), authorization: new Headers(init?.headers).get("authorization") });
  // `total` numbers the answer, so a test can tell a copy from a new read.
  const data = { items: [], pagination: { page: 1, page_size: 24, total: reads.length, total_pages: 1 } };
  return new Response(JSON.stringify({ data, _meta: {} }), { status: 200 });
};

/** One load of the tab; returns the number of the answer it was served. */
async function loadTab(token: string | null): Promise<number | undefined> {
  const { result, fetchError } = await loadHalls({ chain: null, page: 1, token });
  expect(fetchError).toBeNull();
  return result?.pagination.total;
}

const START = Date.UTC(2026, 0, 1);

beforeAll(() => {
  process.env["NEXT_RUNTIME"] = "nodejs";
  vi.stubGlobal("fetch", originFetch);
});
afterAll(() => {
  delete process.env["NEXT_RUNTIME"];
  vi.unstubAllGlobals();
});
beforeEach(() => {
  store.entries.clear();
  store.windows.length = 0;
  reads.length = 0;
  vi.useFakeTimers({ toFake: ["Date"], now: START });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a signed-out visitor", () => {
  it("is served the shared copy on the next load", async () => {
    expect(await loadTab(null)).toBe(1);
    expect(await loadTab(null)).toBe(1);
    expect(reads).toEqual([
      { url: "https://wp.example/wp-json/bcc/v1/halls?page=1&page_size=24", authorization: null },
    ]);
  });

  it("gets each chain's and each page's own copy", async () => {
    await loadHalls({ chain: "cosmos", page: 1, token: null });
    await loadHalls({ chain: "akash", page: 1, token: null });
    await loadHalls({ chain: "cosmos", page: 2, token: null });
    expect(new Set(reads.map((r) => r.url)).size).toBe(3);
    expect(store.entries.size).toBe(3);
  });
});

describe("a signed-in member", () => {
  it("never writes the shared copy", async () => {
    expect(await loadTab("member-token")).toBe(1);
    expect(store.entries.size).toBe(0);
    // The guest after them reads for themselves, with no token.
    expect(await loadTab(null)).toBe(2);
    expect(reads.map((r) => r.authorization)).toEqual(["Bearer member-token", null]);
  });

  it("never reads it", async () => {
    await loadTab(null);
    expect(await loadTab("member-token")).toBe(2);
    expect(await loadTab("member-token")).toBe(3);
    expect(reads.map((r) => r.authorization)).toEqual([null, "Bearer member-token", "Bearer member-token"]);
  });
});

// The community page asks for the copy only when signed out (one-hall-page
// tests); were it to ask with a token, the client itself refuses.
describe("a single Hall, asked for with a token", () => {
  it("never writes the shared copy, and never reads it", async () => {
    const copy = { revalidate: ANON_SSR_REVALIDATE_SECONDS };
    await getHall("akash", "member-token", copy);
    expect(store.entries.size).toBe(0);
    await getHall("akash", null, copy);
    await getHall("akash", "member-token", copy);
    expect(reads.map((r) => r.authorization)).toEqual(["Bearer member-token", null, "Bearer member-token"]);
    expect(store.entries.size).toBe(1);
  });
});

describe("how old the copy can be", () => {
  const LIMIT_MS = 2 * ANON_SSR_REVALIDATE_SECONDS * 1000;

  // The group page's read is an existing public page's: both must agree.
  it.each([
    ["the Halls tab", () => loadTab(null)],
    ["a single Hall", () => getHall("akash", null, { revalidate: ANON_SSR_REVALIDATE_SECONDS })],
    ["a public group page", () => getGroup("akash", null, { revalidate: ANON_SSR_REVALIDATE_SECONDS })],
  ])("%s: served up to two windows, read again past them", async (_name, load) => {
    await load();
    vi.setSystemTime(START + LIMIT_MS);
    await load();
    expect(reads).toHaveLength(1);
    vi.setSystemTime(START + LIMIT_MS + 1);
    await load();
    expect(reads).toHaveLength(2);
    expect(new Set(store.windows)).toEqual(new Set([ANON_SSR_REVALIDATE_SECONDS]));
  });
});

describe("what stays fresh for a signed-out visitor", () => {
  it("the Communities list", async () => {
    const list = { kind: "user", mine: false, chain: null, page: 1, q: "", token: null } as const;
    expect((await loadGroupList(list)).result?.pagination.total).toBe(1);
    expect((await loadGroupList(list)).result?.pagination.total).toBe(2);
    expect(store.entries.size).toBe(0);
  });
});
