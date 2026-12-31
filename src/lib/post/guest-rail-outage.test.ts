// @vitest-environment node
/**
 * The guest copies' greatest age, through the REAL shared cache
 * (`anon-read-cache.ts`) and Next's own cache code. Only the API is faked.
 * Windows are real one-second windows, because Next judges age by its own
 * clock.
 */

import type * as cachePolicy from "@/lib/api/cache-policy";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

// Next's server sets this global at startup, before any of its modules load.
await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  (globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage = AsyncLocalStorage;
});
import { IncrementalCache } from "next/dist/server/lib/incremental-cache";
import FileSystemCache from "next/dist/server/lib/incremental-cache/file-system-cache";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/cache-policy", async (importOriginal) => ({
  ...(await importOriginal<typeof cachePolicy>()),
  ANON_SSR_REVALIDATE_SECONDS: 1,
}));

import { getUser } from "@/lib/api/user-endpoints";
import { startGuestRailSeed } from "./guest-rail-seed";

const COMPUTER = new Headers({ "user-agent": "Mozilla/5.0 (Windows NT 10.0)", "sec-fetch-dest": "document" });
const ITEM = { id: "feed_1", author: { handle: "anvil" } } as never;
const PROFILE = { display_name: "Anvil", counts: { followers: 1 } };

let apiFails = false;
let incrementalCache: IncrementalCache;

beforeAll(() => {
  process.env["NEXT_RUNTIME"] = "nodejs";
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const data = String(input).includes("/activity") ? { items: [{ id: "feed_2" }] } : PROFILE;
    const body = apiFails
      ? { error: { code: "bcc_unavailable", message: "x", status: 503 }, _meta: {} }
      : { data, _meta: {} };
    return new Response(JSON.stringify(body), {
      status: apiFails ? 503 : 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  incrementalCache = new IncrementalCache({
    dev: false,
    minimalMode: false,
    requestHeaders: {},
    maxMemoryCacheSize: 1024 * 1024,
    flushToDisk: false,
    // Without a preview id Next would take every request for a forced refresh.
    getPrerenderManifest: () =>
      ({
        version: 4,
        routes: {},
        dynamicRoutes: {},
        notFoundRoutes: [],
        preview: { previewModeId: "id", previewModeSigningKey: "sign", previewModeEncryptionKey: "enc" },
      }) as never,
    CurCacheHandler: FileSystemCache as never,
  });
});
afterAll(() => {
  delete process.env["NEXT_RUNTIME"];
  vi.unstubAllGlobals();
});

/** One request, with the refreshes it starts in the background. */
async function request<T>(work: () => Promise<T>): Promise<T> {
  const store = { route: "/post/[id]", page: "/post/[id]", incrementalCache, nextFetchId: 1 } as Record<string, unknown>;
  const unit = {
    type: "request",
    phase: "render",
    url: { pathname: "/post/1", search: "" },
    implicitTags: { tags: [], expirationsByCacheKind: new Map() },
  };
  const result = await workAsyncStorage.run(store as never, () => workUnitAsyncStorage.run(unit as never, work));
  await Promise.allSettled(Object.values((store["pendingRevalidates"] ?? {}) as Record<string, Promise<unknown>>));
  return result;
}

async function handedOver() {
  const seed = startGuestRailSeed(null, COMPUTER, ITEM);
  const [card, posts] = await Promise.all([seed?.card, seed?.posts]);
  return [card?.data.display_name, posts?.data.map((post) => post.id)];
}

it("a copy past two windows is not handed to the column, also while the API fails", async () => {
  expect(await request(handedOver)).toEqual(["Anvil", ["feed_2"]]);

  apiFails = true;
  expect(await request(handedOver)).toEqual(["Anvil", ["feed_2"]]);

  await new Promise((resolve) => setTimeout(resolve, 2_300));
  expect(await request(() => getUser("anvil", null, { revalidate: 1 }))).toEqual(PROFILE);
  expect(await request(handedOver)).toEqual([undefined, undefined]);
});
