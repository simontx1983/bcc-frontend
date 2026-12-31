// @vitest-environment node
/**
 * The anonymous read cache, run through Next's REAL cache code.
 *
 * Nothing here stubs `next/cache`. The tests build Next's own
 * `IncrementalCache` (with its own `FileSystemCache` handler and its own
 * clock), run each simulated request inside Next's own `workAsyncStorage`
 * and `workUnitAsyncStorage`, and install Next's own `patchFetch`, so the
 * `fetch` the client calls is the patched one it gets in production. Only
 * the origin (the WordPress API) is faked, and it is a counting fake: every
 * assertion about "reads" is a count of requests that reached it.
 *
 * Time is a pretend clock, so nothing here waits (except the control, for one
 * window), and a slow machine changes nothing. Next saves a copy with `Date.now()` and judges its age by
 * `performance.timeOrigin + performance.now()`; the clock moves both, and the
 * timers our code waits with. If it moved only one of them, these tests would
 * agree with whatever we wrote. The first block proves that it moves Next's.
 *
 * That block is also the control that proves the harness is real: it runs
 * the OLD mechanism (`fetch` with `next.revalidate`) through the same
 * harness and shows the defect this module exists to fix, once on the real
 * clock and once on the pretend one. If a future Next stores a refreshed
 * 404, that test fails and this module can be removed.
 */

import type * as nextCache from "next/cache";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Next's server sets this global at startup, before any of its modules load.
await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  (globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage = AsyncLocalStorage;
});
import { IncrementalCache } from "next/dist/server/lib/incremental-cache";
import FileSystemCache from "next/dist/server/lib/incremental-cache/file-system-cache";
import { patchFetch } from "next/dist/server/lib/patch-fetch";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";

// The API base is mutable so the key test can move the app to another API.
const env = vi.hoisted(() => ({ BCC_API_URL: "https://wp.example" }));
vi.mock("@/lib/env", () => ({ clientEnv: env }));

// A spy over the REAL `unstable_cache`: it records the key parts the module
// builds its cache with, and still runs Next's own implementation.
const cacheKeyParts = vi.hoisted(() => [] as unknown[][]);
vi.mock("next/cache", async (importOriginal) => {
  const real = await importOriginal<typeof nextCache>();
  const spy: typeof real.unstable_cache = (cb, keyParts, options) => {
    cacheKeyParts.push([...(keyParts ?? [])]);
    return real.unstable_cache(cb, keyParts, options);
  };
  return { ...real, unstable_cache: spy };
});

// The share pictures below: what a picture is told to draw, not the drawing.
vi.mock("@/lib/og/card-image", () => ({
  OG_SIZE: {},
  OG_CONTENT_TYPE: "image/png",
  loadBrandFonts: async () => ({}),
  renderOgCard: (card: { name: string }) => ({ name: card.name }),
  renderGenericCard: () => ({ name: "(the general card)" }),
}));

import { ANON_SSR_REVALIDATE_SECONDS, maxCopyAgeSeconds } from "@/lib/api/cache-policy";
import { BccApiError } from "@/lib/api/types";

// ── The counting origin ───────────────────────────────────────────────

type Answer = { status: number; body: unknown } | "network-error" | "html";

const origin = {
  /** What a URL answers, or a promise of it for an answer the test holds back. */
  answers: new Map<string, Answer | Promise<Answer>>(),
  reads: [] as Array<{ url: string; authorization: string | null }>,
};

/** An answer the origin gives only when the test says so. */
function heldAnswer(): { answer: Promise<Answer>; give: (answer: Answer) => void } {
  let give: (answer: Answer) => void = () => {};
  const answer = new Promise<Answer>((resolve) => {
    give = resolve;
  });
  return { answer, give };
}

function ok(data: unknown): Answer {
  return { status: 200, body: { data, _meta: {} } };
}
function fail(status: number, code = "bcc_not_found"): Answer {
  return { status, body: { error: { code, message: `${code} (${status})`, status }, _meta: {} } };
}

async function originFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input);
  const auth = new Headers(init?.headers).get("authorization");
  origin.reads.push({ url, authorization: auth });
  // A real request ends when its signal aborts, so this one does too.
  const signal = init?.signal;
  const aborted = new Promise<never>((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason));
  });
  const answer = await Promise.race([origin.answers.get(url), aborted]);
  if (answer === undefined) throw new Error(`origin has no answer for ${url}`);
  if (answer === "network-error") return Promise.reject(new TypeError("fetch failed"));
  if (answer === "html") {
    return Promise.resolve(
      new Response("<html>not here</html>", { status: 404, headers: { "Content-Type": "text/html" } }),
    );
  }
  return Promise.resolve(
    new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

// ── Next's real cache, and one simulated request at a time ────────────

let incrementalCache: IncrementalCache;

type WorkStore = Record<string, unknown> & { pendingRevalidates?: Record<string, Promise<unknown>> };

function newWorkStore(extra: Record<string, unknown> = {}): WorkStore {
  return {
    route: "/p/[slug]",
    page: "/p/[slug]",
    incrementalCache,
    nextFetchId: 1,
    isStaticGeneration: false,
    isDraftMode: false,
    isOnDemandRevalidate: false,
    isRevalidate: false,
    fetchCache: undefined,
    forceDynamic: false,
    forceStatic: false,
    ...extra,
  };
}

const requestStore = {
  type: "request",
  phase: "render",
  url: { pathname: "/p/anvil", search: "" },
  implicitTags: { tags: [], expirationsByCacheKind: new Map() },
  headers: {},
  cookies: {},
  mutableCookies: {},
  userspaceMutableCookies: {},
  draftMode: undefined,
  rootParams: {},
  assetPrefix: "",
};

/**
 * One request, as the server runs it: `served` is what its reader gets, and
 * `done` ends when the refreshes it started in the background have ended too
 * (the platform's `waitUntil`).
 */
function visit<T>(work: () => Promise<T>, store: WorkStore = newWorkStore()): { served: Promise<T>; done: Promise<T> } {
  const served = workAsyncStorage.run(store as never, () =>
    workUnitAsyncStorage.run({ ...requestStore } as never, work),
  );
  const done = served.then(async (result) => {
    await Promise.allSettled(Object.values(store.pendingRevalidates ?? {}));
    return result;
  });
  return { served, done };
}

/** One request, refreshes included. */
function request<T>(work: () => Promise<T>, store?: WorkStore): Promise<T> {
  return visit(work, store).done;
}

// ── The clock ─────────────────────────────────────────────────────────

/** Let time pass: for Next's cache, for our own code and for its timers. */
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/**
 * Let everything that isn't waiting for the clock or for the origin run as
 * far as it can. It is all in this process (`setImmediate` stays real), so
 * turns are enough, and no time passes.
 */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 50; turn += 1) await new Promise((resolve) => setImmediate(resolve));
}

/** A loop below, left over from a test that ran out of time, ends at the next test instead of moving its clock. */
function endsWithItsTest(): () => void {
  const mine = slug;
  return () => {
    if (slug !== mine) throw new Error("this test is over");
  };
}

/** Until the origin has been asked `reads` times, and whoever joins has joined. */
async function asked(reads: number): Promise<void> {
  const stop = endsWithItsTest();
  while (origin.reads.length < reads) {
    stop();
    await settle();
  }
  await settle();
}

/** What a reader is served who has to wait: the clock goes from timer to timer until then. */
async function servedInTime<T>(served: Promise<T>): Promise<T> {
  let waiting = true;
  const over = () => {
    waiting = false;
  };
  served.then(over, over);
  const stop = endsWithItsTest();
  for (;;) {
    await settle();
    stop();
    if (!waiting) return served;
    if (vi.getTimerCount() > 0) await vi.advanceTimersToNextTimerAsync();
  }
}

/** Longer than a one-second window. */
const PAST_THE_WINDOW = 1150;
/** Longer than two one-second windows: the most a served copy may age. */
const PAST_TWO_WINDOWS = 2300;

const WINDOW = 1;
const PATH = "/cards/project/anvil";
const URL_ = "https://wp.example/wp-json/bcc/v1/cards/project/anvil";

async function outcomeOf(read: Promise<unknown>): Promise<{ name: string } | { gone: number } | { threw: string }> {
  try {
    return (await read) as { name: string };
  } catch (err) {
    if (err instanceof BccApiError && [403, 404, 410].includes(err.status)) return { gone: err.status };
    return { threw: err instanceof Error ? err.message : String(err) };
  }
}

beforeAll(() => {
  process.env["NEXT_RUNTIME"] = "nodejs";
  vi.stubGlobal("fetch", originFetch);
  incrementalCache = new IncrementalCache({
    dev: false,
    minimalMode: false,
    requestHeaders: {},
    maxMemoryCacheSize: 8 * 1024 * 1024,
    flushToDisk: false,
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
  // Next's own fetch patch, over the counting origin: the `fetch` the
  // client calls is the one a deployed server has.
  patchFetch({ workAsyncStorage, workUnitAsyncStorage } as never);
});

afterAll(() => {
  delete process.env["NEXT_RUNTIME"];
  vi.unstubAllGlobals();
});

let slug = 0;
let path: string;
let url: string;

/** Where the next test's clock starts. It never goes back, as on a real server: the module remembers open reads. */
let clockStart = Date.now();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "performance", "setTimeout", "clearTimeout"], now: clockStart });
  // A fresh URL per test: the cache is shared for the whole file, as the
  // real one is shared by the whole server, so nothing leaks between tests.
  slug += 1;
  path = `${PATH}-${slug}`;
  url = `${URL_}-${slug}`;
  origin.answers.clear();
  origin.reads.length = 0;
});

// Also after a test that failed.
afterEach(() => {
  clockStart = Math.max(clockStart, Date.now()) + 1;
  vi.useRealTimers();
});

/** Any `bccFetch` options, with the usual window unless one is given. */
async function readWith(options: Record<string, unknown>) {
  const { bccFetch } = await import("@/lib/api/client");
  return bccFetch<{ name: string }>(path, { revalidate: WINDOW, ...options } as never);
}

async function read(opts: { token?: string | null; window?: number } = {}) {
  const { bccFetch } = await import("@/lib/api/client");
  return bccFetch<{ name: string }>(path, { token: opts.token ?? null, revalidate: opts.window ?? WINDOW });
}

// ── The control: the old mechanism, through the same harness ──────────

describe("control: Next's own fetch cache keeps a saved 200 when the page is gone", () => {
  const viaFetch = async () => {
    const res = await fetch(url, { next: { revalidate: WINDOW } } as RequestInit);
    return res.status;
  };

  it.each(["real", "pretend"])("serves the old copy after the origin answers 404 (%s clock)", async (clock) => {
    if (clock === "real") vi.useRealTimers();
    origin.answers.set(url, ok({ name: "Anvil" }));

    expect(await request(viaFetch)).toBe(200);
    if (clock === "real") await new Promise((resolve) => setTimeout(resolve, PAST_THE_WINDOW));
    else await pass(PAST_THE_WINDOW);
    origin.answers.set(url, fail(404));

    // Stale copy served, and the refresh runs against the origin ...
    expect(await request(viaFetch)).toBe(200);
    expect(origin.reads).toHaveLength(2);
    // ... but the 404 was not stored, so the old copy is served again.
    expect(await request(viaFetch)).toBe(200);
  });

  it("Next judges a copy's age by the pretend clock, to the millisecond", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(viaFetch);
    await pass(WINDOW * 1_000);
    await request(viaFetch);
    expect(origin.reads).toHaveLength(1);

    await pass(1);
    await request(viaFetch);
    expect(origin.reads).toHaveLength(2);
    expect(performance.timeOrigin + performance.now()).toBe(Date.now());
  });
});

// ── The behaviour the module promises ─────────────────────────────────

describe("a gone answer replaces the saved copy", () => {
  it("200, then 404 after the window: the next read after the refresh is not-found", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    // Inside the window: served from the cache, no origin read.
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(1);

    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, fail(404));

    // The first read after the window is served the old copy while Next
    // refreshes it in the background (stale-while-revalidate) ...
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
    // ... and the answer it got REPLACED the copy: not-found from now on,
    // without another origin read.
    expect(await request(() => outcomeOf(read()))).toEqual({ gone: 404 });
    expect(await request(() => outcomeOf(read()))).toEqual({ gone: 404 });
    expect(origin.reads).toHaveLength(2);
  });

  it("is not-found at once when Next is refreshing the page itself (a share image's scheduled refresh)", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, fail(404));

    const refreshing = newWorkStore({ isRevalidate: true });
    expect(await request(() => outcomeOf(read()), refreshing)).toEqual({ gone: 404 });
  });

  it.each([403, 410])("a %i answer replaces the copy too", async (status: number) => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, fail(status, "bcc_forbidden"));

    await request(() => outcomeOf(read()));
    expect(await request(() => outcomeOf(read()))).toEqual({ gone: status });
  });

  it("the error a caller sees is the one the API sent", async () => {
    origin.answers.set(url, fail(404, "bcc_card_not_found"));
    const first = await request(() => read().catch((e: unknown) => e));
    const second = await request(() => read().catch((e: unknown) => e));
    for (const err of [first, second]) {
      expect(err).toBeInstanceOf(BccApiError);
      expect(err).toMatchObject({ status: 404, code: "bcc_card_not_found" });
    }
    // One origin read served both.
    expect(origin.reads).toHaveLength(1);
  });

  it("a 403 keeps the reason the page needs to show a private profile", async () => {
    origin.answers.set(url, {
      status: 403,
      body: {
        error: { code: "bcc_forbidden", message: "private", status: 403, data: { reason: "profile_private" } },
        _meta: {},
      },
    });
    for (let i = 0; i < 2; i++) {
      const err = await request(() => read().catch((e: unknown) => e));
      expect(err).toBeInstanceOf(BccApiError);
      expect((err as BccApiError).data).toEqual({ reason: "profile_private" });
    }
    expect(origin.reads).toHaveLength(1);
  });

  it("gone, then 200 again: the page comes back", async () => {
    origin.answers.set(url, fail(404));
    expect(await request(() => outcomeOf(read()))).toEqual({ gone: 404 });
    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, ok({ name: "Anvil" }));

    expect(await request(() => outcomeOf(read()))).toEqual({ gone: 404 });
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
  });
});

describe("a temporary failure keeps the last good copy", () => {
  it.each([
    ["a 500", fail(500, "bcc_internal") as Answer],
    ["a 503", fail(503, "bcc_unavailable") as Answer],
    ["a 429", fail(429, "bcc_rate_limited") as Answer],
    ["a network error", "network-error" as Answer],
  ])("200, then %s after the window: the copy is still served", async (_name: string, answer: Answer) => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, answer);

    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
  });

  it("and the copy is refreshed once the origin is back", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, fail(500, "bcc_internal"));
    await request(() => outcomeOf(read()));

    origin.answers.set(url, ok({ name: "Anvil v2" }));
    await request(() => outcomeOf(read())); // stale; refresh succeeds
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
  });

  it("a failure on the very first read stores nothing: the next read asks the origin again", async () => {
    origin.answers.set(url, fail(500, "bcc_internal"));
    expect(await request(() => outcomeOf(read()))).toMatchObject({ threw: expect.any(String) });

    origin.answers.set(url, ok({ name: "Anvil" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
  });

  it("a 404 that is not the API's own answer (no error envelope) is not stored", async () => {
    origin.answers.set(url, "html");
    // The caller still sees a 404-status error, as it always did ...
    const first = await request(() => read().catch((e: unknown) => e));
    expect(first).toMatchObject({ status: 404, code: "bcc_invalid_response" });

    // ... but nothing was saved: the next read asks the origin again.
    origin.answers.set(url, ok({ name: "Anvil" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
  });
});

describe("only token-less reads are cached, and the number of reads is the same", () => {
  it("a read with a token is never cached, and never touches the shared entry", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read({ token: "secret-token" })));
    await request(() => outcomeOf(read({ token: "secret-token" })));
    expect(origin.reads).toHaveLength(2);
    expect(origin.reads.every((r) => r.authorization === "Bearer secret-token")).toBe(true);

    // The anonymous read after them still has to read for itself, and
    // carries no token.
    await request(() => outcomeOf(read()));
    expect(origin.reads).toHaveLength(3);
    expect(origin.reads[2]?.authorization).toBeNull();
  });

  it("an anonymous read is one origin read per window, however many requests", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    for (let i = 0; i < 5; i++) await request(() => outcomeOf(read()));
    expect(origin.reads).toHaveLength(1);
  });

  it("two callers with different windows share one entry (a page and its share image)", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read({ window: 3600 })));
    await request(() => outcomeOf(read({ window: WINDOW })));
    expect(origin.reads).toHaveLength(1);
  });

  it("concurrent first reads inside one request are one origin read", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    const both = await request(() => Promise.all([outcomeOf(read()), outcomeOf(read())]));
    expect(both).toEqual([{ name: "Anvil" }, { name: "Anvil" }]);
    expect(origin.reads).toHaveLength(1);
  });
});

describe("saved copies from the old mechanism are not served", () => {
  it("a copy the fetch cache saved for the same URL is ignored", async () => {
    origin.answers.set(url, ok({ name: "Old copy" }));
    // Exactly what a page wrote before this change: the fetch cache's own entry.
    await request(async () => (await fetch(url, { next: { revalidate: 3600 } } as RequestInit)).status);
    expect(origin.reads).toHaveLength(1);

    // The page is gone now. Had the old copy still been consulted, it would
    // be served (it is fresh for another hour).
    origin.answers.set(url, fail(404));
    expect(await request(() => outcomeOf(read({ window: 3600 })))).toEqual({ gone: 404 });
    expect(origin.reads).toHaveLength(2);
  });
});

// ── How old a served copy can be ─────────────────────────────────────

describe("a copy more than two windows old is not served while the API answers", () => {
  it("past one window but inside two: the old copy at once, and only Next's refresh reads the API", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, ok({ name: "Anvil v2" }));

    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
  });

  it("past two windows: the reader is served the new answer, and the URL is read once", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_WINDOWS);
    origin.answers.set(url, ok({ name: "Anvil v2" }));

    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    // The reader waited for the read Next's refresh had started.
    expect(origin.reads).toHaveLength(2);
    expect(origin.reads.every((r) => r.authorization === null)).toBe(true);
    // The refresh rewrote the entry: the next reader is served from it.
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(2);
  });

  it.each([404, 403])("past two windows, a %i: not-found at once, and never a pause", async (status: number) => {
    const { directReadsPaused } = await import("@/lib/api/anon-read-cache");
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_WINDOWS);
    origin.answers.set(url, fail(status, "bcc_forbidden"));

    expect(await request(() => outcomeOf(read()))).toEqual({ gone: status });
    expect(origin.reads).toHaveLength(2);
    expect(directReadsPaused(JSON.stringify([path, [], WINDOW]), Date.now())).toBe(false);
  });

  it("past two windows, any other failure: the last good copy, and that key pauses", async () => {
    const { directReadsPaused } = await import("@/lib/api/anon-read-cache");
    const failures: Answer[] = [
      fail(500, "bcc_internal"),
      fail(503, "bcc_unavailable"),
      fail(429, "bcc_rate_limited"),
      "network-error",
      "html",
    ];
    const read_ = (p: string) => request(async () => {
      const { bccFetch } = await import("@/lib/api/client");
      return outcomeOf(bccFetch<{ name: string }>(p, { token: null, revalidate: WINDOW }));
    });
    const paths = failures.map((_answer, i) => `${path}/f${i}`);
    for (const [i, p] of paths.entries()) {
      origin.answers.set(`${url}/f${i}`, ok({ name: `Copy ${i}` }));
      await read_(p);
    }
    await pass(PAST_TWO_WINDOWS);
    for (const [i, answer] of failures.entries()) origin.answers.set(`${url}/f${i}`, answer);

    for (const [i, p] of paths.entries()) {
      expect(await read_(p)).toEqual({ name: `Copy ${i}` });
      expect(directReadsPaused(JSON.stringify([p, [], WINDOW]), Date.now())).toBe(true);
    }
    expect(origin.reads).toHaveLength(2 * failures.length);
  });

  it("a slow API: readers stop waiting after three seconds, and the read goes on and rewrites the copy", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_WINDOWS);
    const slow = heldAnswer();
    origin.answers.set(url, slow.answer);

    let started = Date.now();
    const first = visit(() => outcomeOf(read()));
    expect(await servedInTime(first.served)).toEqual({ name: "Anvil" });
    expect(Date.now() - started).toBe(3_000);

    // The rest of the window is served at once, without another read.
    started = Date.now();
    const second = visit(() => outcomeOf(read()));
    expect(await servedInTime(second.served)).toEqual({ name: "Anvil" });
    expect(Date.now() - started).toBe(0);
    expect(origin.reads).toHaveLength(2);

    // The API answers at last, after every reader has left. The read was not
    // given up with them: its answer is the copy from now on.
    slow.give(ok({ name: "Anvil v2" }));
    await Promise.all([first.done, second.done]);
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(2);
  });

  it("after one window the pause is over: the next reader waits for a new answer again", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_WINDOWS);
    origin.answers.set(url, "network-error");
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });

    await pass(PAST_THE_WINDOW);
    origin.answers.set(url, ok({ name: "Anvil v2" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(3);
  });

  it("a paused key recovers with the API: the first request's refresh rewrites the copy", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_WINDOWS);
    origin.answers.set(url, "network-error");
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);

    // Back inside the pause: this reader gets the old copy at once, and the
    // refresh it starts brings the new one ...
    origin.answers.set(url, ok({ name: "Anvil v2" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    // ... which the next reader is served, with no read of its own.
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(3);
  });

  it("requests at once for a copy that is too old are one read", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_WINDOWS);
    const held = heldAnswer();
    origin.answers.set(url, held.answer);

    const readers = [1, 2, 3].map(() => request(() => outcomeOf(read())));
    await asked(2);
    held.give(ok({ name: "Anvil v2" }));
    expect(await Promise.all(readers)).toEqual([{ name: "Anvil v2" }, { name: "Anvil v2" }, { name: "Anvil v2" }]);
    expect(origin.reads).toHaveLength(2);
  });
});

// ── One read per URL at a time ────────────────────────────────────────

describe("whoever needs a URL while it is being read gets that read's answer", () => {
  /** Three requests at once, all waiting for one held answer. */
  async function threeAtOnce(answer: Answer) {
    const held = heldAnswer();
    origin.answers.set(url, held.answer);
    const readers = [1, 2, 3].map(() => request(() => outcomeOf(read())));
    await asked(1);
    held.give(answer);
    return Promise.all(readers);
  }

  it("no copy yet: several requests at once are one read, and the copy is kept", async () => {
    expect(await threeAtOnce(ok({ name: "Anvil" }))).toEqual([{ name: "Anvil" }, { name: "Anvil" }, { name: "Anvil" }]);
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(1);
  });

  it("no copy yet, a gone answer: not-found for everyone, and kept", async () => {
    expect(await threeAtOnce(fail(404))).toEqual([{ gone: 404 }, { gone: 404 }, { gone: 404 }]);
    expect(await request(() => outcomeOf(read()))).toEqual({ gone: 404 });
    expect(origin.reads).toHaveLength(1);
  });

  it("no copy yet, a failure: everyone sees it, nothing is kept, and the next reader asks again", async () => {
    for (const outcome of await threeAtOnce(fail(500, "bcc_internal"))) {
      expect(outcome).toEqual({ threw: "bcc_internal (500)" });
    }
    expect(origin.reads).toHaveLength(1);
    origin.answers.set(url, ok({ name: "Anvil" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
  });

  it("the copy's age counts from the start of the read, also for those who joined later", async () => {
    const { readAnonCachedWithAge } = await import("@/lib/api/anon-read-cache");
    const held = heldAnswer();
    origin.answers.set(url, held.answer);
    const aged = () => request(() => readAnonCachedWithAge<{ name: string }>(path, undefined, WINDOW));
    const first = aged();
    await asked(1);
    const firstReadAt = Date.now();
    await pass(200);
    const second = aged();
    await settle();
    held.give(ok({ name: "Anvil" }));

    expect((await first).fetchedAt).toBe(firstReadAt);
    expect((await second).fetchedAt).toBe((await first).fetchedAt);
    expect(origin.reads).toHaveLength(1);
  });

  it("other headers are another read", async () => {
    const held = heldAnswer();
    origin.answers.set(url, held.answer);
    const readers = ["en", "fr", "en"].map((language) =>
      request(() => outcomeOf(readWith({ headers: { "Accept-Language": language } }))),
    );
    await asked(2);
    held.give(ok({ name: "Anvil" }));
    await Promise.all(readers);
    expect(origin.reads).toHaveLength(2);
  });

  it("a read with a token neither joins an open read nor is joined", async () => {
    // Each read is answered by itself, so an answer that reached the wrong
    // reader would show.
    const held = { first: heldAnswer(), anonymous: heldAnswer(), second: heldAnswer() };
    const start = async (answer: Promise<Answer>, token: string | null) => {
      const before = origin.reads.length;
      origin.answers.set(url, answer);
      const reader = request(() => outcomeOf(read({ token })));
      await asked(before + 1);
      return { reader };
    };
    const first = await start(held.first.answer, "token-1");
    const anonymous = await start(held.anonymous.answer, null);
    const second = await start(held.second.answer, "token-2");
    expect(origin.reads.map((r) => r.authorization)).toEqual(["Bearer token-1", null, "Bearer token-2"]);

    held.first.give(ok({ name: "For viewer 1" }));
    held.second.give(ok({ name: "For viewer 2" }));
    held.anonymous.give(ok({ name: "For everyone" }));
    expect(await first.reader).toEqual({ name: "For viewer 1" });
    expect(await second.reader).toEqual({ name: "For viewer 2" });
    expect(await anonymous.reader).toEqual({ name: "For everyone" });
    // And the copy that was kept is the anonymous one.
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "For everyone" });
    expect(origin.reads).toHaveLength(3);
  });
});

describe("a read that never ends blocks its URL for ten seconds, not for good", () => {
  it("is joined just before ten seconds, and replaced after; ending late, it leaves the newer read alone", async () => {
    const stuck = heldAnswer();
    const newer = heldAnswer();
    const start = async (reads: number) => {
      const reader = request(() => outcomeOf(read({ window: 60 })));
      await asked(reads);
      return { reader };
    };
    origin.answers.set(url, stuck.answer);
    const first = await start(1);
    await pass(9_999);
    const joined = await start(1);
    expect(origin.reads).toHaveLength(1);

    await pass(1);
    origin.answers.set(url, newer.answer);
    const third = await start(2);
    expect(origin.reads).toHaveLength(2);

    // The stuck read ends after all, for those who waited for it. The newer
    // read is still there to join.
    stuck.give(fail(500, "bcc_internal"));
    expect(await first.reader).toEqual({ threw: "bcc_internal (500)" });
    expect(await joined.reader).toEqual({ threw: "bcc_internal (500)" });
    const fourth = await start(2);
    expect(origin.reads).toHaveLength(2);

    newer.give(ok({ name: "Newer" }));
    expect(await third.reader).toEqual({ name: "Newer" });
    expect(await fourth.reader).toEqual({ name: "Newer" });
  });
});

describe("each window pauses on its own (a page and its share image read one key)", () => {
  // The page's window, and a longer one standing in for the share image's
  // hour. Past two of the longer windows, both find the shared copy too old.
  const LONG_WINDOW = 2;
  const PAST_TWO_LONG_WINDOWS = 4_600;
  const pauseKeyFor = (window: number) => JSON.stringify([path, [], window]);

  it("a failed read under the long window does not pause the page's readers", async () => {
    const { directReadsPaused } = await import("@/lib/api/anon-read-cache");
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_LONG_WINDOWS);

    origin.answers.set(url, "network-error");
    expect(await request(() => outcomeOf(read({ window: LONG_WINDOW })))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
    expect(directReadsPaused(pauseKeyFor(LONG_WINDOW), Date.now())).toBe(true);
    expect(directReadsPaused(pauseKeyFor(WINDOW), Date.now())).toBe(false);

    // The API is back: the page's reader still waits for a new answer, and is served
    // the new answer, not the copy from before the quiet spell.
    origin.answers.set(url, ok({ name: "Anvil v2" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(3);
  });

  it("a page reader that joined the long window's failing read pauses for its own window only", async () => {
    const { directReadsPaused } = await import("@/lib/api/anon-read-cache");
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(read()));
    await pass(PAST_TWO_LONG_WINDOWS);

    // One read, started under the long window, and the page's reader waits
    // for it too. It fails for both.
    const held = heldAnswer();
    origin.answers.set(url, held.answer);
    const long = request(() => outcomeOf(read({ window: LONG_WINDOW })));
    const page = request(() => outcomeOf(read()));
    await asked(2);
    held.give("network-error");
    expect(await Promise.all([long, page])).toEqual([{ name: "Anvil" }, { name: "Anvil" }]);
    expect(origin.reads).toHaveLength(2);
    expect(directReadsPaused(pauseKeyFor(LONG_WINDOW), Date.now())).toBe(true);
    expect(directReadsPaused(pauseKeyFor(WINDOW), Date.now())).toBe(true);

    // One page window later the page's pause is over and the long one is
    // not: the page's reader waits for a new answer again.
    await pass(PAST_THE_WINDOW);
    expect(directReadsPaused(pauseKeyFor(LONG_WINDOW), Date.now())).toBe(true);
    expect(directReadsPaused(pauseKeyFor(WINDOW), Date.now())).toBe(false);
    origin.answers.set(url, ok({ name: "Anvil v2" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(3);
  });
});

describe("a read says when the copy it serves was read", () => {
  it("the copy's own read time, not the request's, and the seed's age from it", async () => {
    const { readAnonCachedWithAge } = await import("@/lib/api/anon-read-cache");
    const { bccFetchAnonSeed } = await import("@/lib/api/client");
    origin.answers.set(url, ok({ name: "Anvil" }));

    const before = Date.now();
    const first = await request(() => readAnonCachedWithAge<{ name: string }>(path, undefined, WINDOW));
    expect(first.data).toEqual({ name: "Anvil" });
    expect(first.fetchedAt).toBeGreaterThanOrEqual(before);
    expect(first.fetchedAt).toBeLessThanOrEqual(Date.now());

    await pass(300);
    const second = await request(() => readAnonCachedWithAge<{ name: string }>(path, undefined, WINDOW));
    expect(second.fetchedAt).toBe(first.fetchedAt);

    const seed = await request(() => bccFetchAnonSeed<{ name: string }>(path, WINDOW));
    expect(seed).toMatchObject({ data: { name: "Anvil" }, fetchedAt: first.fetchedAt, windowMs: 1_000 });
    expect(seed.ageMs).toBeGreaterThanOrEqual(300);
    expect(origin.reads).toHaveLength(1);
  });

  it("an uncached window is read now", async () => {
    const { readAnonCachedWithAge } = await import("@/lib/api/anon-read-cache");
    origin.answers.set(url, ok({ name: "Anvil" }));
    const before = Date.now();
    const out = await request(() => readAnonCachedWithAge<{ name: string }>(path, undefined, 0));
    expect(out.fetchedAt).toBeGreaterThanOrEqual(before);
    expect(origin.reads).toHaveLength(1);
  });
});

// ── The guards that keep a read out of the shared cache ───────────────
//
// Each test is written so that removing ONE guard fails it: the read it
// names must reach the origin every time, however often it is repeated.

describe("a request that is not an anonymous GET is never shared", () => {
  async function readsFor(options: Record<string, unknown>): Promise<number> {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(readWith(options)));
    await request(() => outcomeOf(readWith(options)));
    return origin.reads.length;
  }

  it.each([
    ["an Authorization header", { headers: { Authorization: "Bearer viewer-token" } }],
    ["an authorization header in lower case", { headers: { authorization: "Bearer viewer-token" } }],
    ["a Cookie header", { headers: { Cookie: "session=abc" } }],
    ["a COOKIE header in capitals", { headers: { COOKIE: "session=abc" } }],
  ])("%s: every request reads the origin", async (_name: string, options: Record<string, unknown>) => {
    expect(await readsFor(options)).toBe(2);
  });

  it("a header that is not a credential does not stop the read being cached", async () => {
    // The control for the four above: they fail because of the credential,
    // not because any header at all disables the cache.
    expect(await readsFor({ headers: { "Accept-Language": "fr" } })).toBe(1);
  });

  it.each([["POST"], ["PUT"], ["PATCH"], ["DELETE"]])("a %s is never cached", async (method: string) => {
    expect(await readsFor({ method })).toBe(2);
  });

  it("a GET that carries a body is refused by the guard itself", async () => {
    // `fetch` refuses a GET with a body before the origin sees it, so the
    // guard is pinned directly: were it to let this through, the cache would
    // quietly drop the body and share the answer.
    const { isAnonymousRead } = await import("@/lib/api/client");
    const plain = { method: "GET", body: undefined, token: null, headers: undefined };
    expect(isAnonymousRead(plain)).toBe(true);
    expect(isAnonymousRead({ ...plain, body: { anything: 1 } })).toBe(false);
    expect(isAnonymousRead({ ...plain, body: "" })).toBe(false);
    expect(isAnonymousRead({ ...plain, method: "POST" })).toBe(false);
    for (const token of [undefined, null, ""]) expect(isAnonymousRead({ ...plain, token })).toBe(true);
    expect(isAnonymousRead({ ...plain, token: "t" })).toBe(false);
    expect(isAnonymousRead({ ...plain, headers: { Authorization: "x" } })).toBe(false);
    expect(isAnonymousRead({ ...plain, headers: { cookie: "x" } })).toBe(false);
    expect(isAnonymousRead({ ...plain, headers: { Accept: "x" } })).toBe(true);
  });

  it("a plain GET with no body, token or credential header is cached (the control)", async () => {
    expect(await readsFor({})).toBe(1);
  });

  it("a request the guard refuses still sends its credential to the origin", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(readWith({ headers: { Authorization: "Bearer viewer-token" } })));
    expect(origin.reads[0]?.authorization).toBe("Bearer viewer-token");
  });
});

describe("a window of zero or less is an uncached read, not an error", () => {
  it.each([[0], [-1], [Number.NaN], [Number.POSITIVE_INFINITY]])(
    "revalidate %s reads the origin every time and does not throw",
    async (window: number) => {
      origin.answers.set(url, ok({ name: "Anvil" }));
      expect(await request(() => outcomeOf(read({ window })))).toEqual({ name: "Anvil" });
      expect(await request(() => outcomeOf(read({ window })))).toEqual({ name: "Anvil" });
      expect(origin.reads).toHaveLength(2);
    },
  );
});

describe("what the cache key is made of", () => {
  it("the version and the API base are key parts", () => {
    // `unstable_cache` is made once per window, so by now it has been made.
    expect(cacheKeyParts.length).toBeGreaterThan(0);
    for (const parts of cacheKeyParts) expect(parts).toEqual(["bcc-anon-read-v2", "https://wp.example"]);
  });

  it("the same path under another API base is another entry", async () => {
    origin.answers.set(url, ok({ name: "From the first API" }));
    expect(await request(() => outcomeOf(read()))).toEqual({ name: "From the first API" });

    // The app is pointed at another API (another environment sharing the
    // cache). A fresh copy of the module reads the new base, as a new
    // deployment would; the incremental cache is the same one.
    vi.resetModules();
    env.BCC_API_URL = "https://other.example";
    try {
      const otherUrl = url.replace("https://wp.example", "https://other.example");
      origin.answers.set(otherUrl, ok({ name: "From the second API" }));
      const { bccFetch } = await import("@/lib/api/client");
      const second = await request(() => bccFetch<{ name: string }>(path, { revalidate: WINDOW }));
      expect(second).toEqual({ name: "From the second API" });
      expect(origin.reads.map((r) => r.url)).toEqual([url, otherUrl]);
    } finally {
      env.BCC_API_URL = "https://wp.example";
      vi.resetModules();
    }
  });

  it("the same path with different headers is a different entry", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(readWith({ headers: { "Accept-Language": "en" } })));
    await request(() => outcomeOf(readWith({ headers: { "Accept-Language": "fr" } })));
    expect(origin.reads).toHaveLength(2);
    // And each of them is then served from its own entry.
    await request(() => outcomeOf(readWith({ headers: { "Accept-Language": "en" } })));
    await request(() => outcomeOf(readWith({ headers: { "Accept-Language": "fr" } })));
    expect(origin.reads).toHaveLength(2);
  });

  it("the same headers in another order or case are one entry", async () => {
    origin.answers.set(url, ok({ name: "Anvil" }));
    await request(() => outcomeOf(readWith({ headers: { "Accept-Language": "en", "X-Probe": "1" } })));
    await request(() => outcomeOf(readWith({ headers: { "x-probe": "1", "accept-language": "en" } })));
    expect(origin.reads).toHaveLength(1);
  });
});

// ── The greatest age, also while the API isn't answering ──────────────

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** One read of any path, as its reader sees it: data, a "gone" answer, or the error's code and status. */
async function readerSees(apiPath: string): Promise<unknown> {
  const { bccFetch } = await import("@/lib/api/client");
  try {
    return await bccFetch(apiPath, { token: null, revalidate: WINDOW });
  } catch (err) {
    // By its fields: a test above reloads the modules, and with them the class.
    const { code, status } = err as BccApiError;
    return { code, status };
  }
}

/** Read `work`'s URLs now, and save the copies as if that had been `seconds` ago. */
async function savedAgo<T>(seconds: number, work: () => Promise<T>): Promise<T> {
  const realNow = Date.now.bind(Date);
  const clock = vi.spyOn(Date, "now").mockImplementation(() => realNow() - seconds * 1000);
  try {
    return await request(work);
  } finally {
    clock.mockRestore();
  }
}

/** A member's address nobody has read yet, and the origin's URL for it. */
function memberAddress(name = `member-${slug}`): { member: string; memberUrl: string } {
  return { member: `users/${name}`, memberUrl: `https://wp.example/wp-json/bcc/v1/users/${name}` };
}

const UNAVAILABLE = { code: "bcc_unavailable", status: 503 };

const FAILURES: Array<[string, Answer]> = [
  ["a 500", fail(500, "bcc_internal")],
  ["a 503", fail(503, "bcc_unavailable")],
  ["a 429", fail(429, "bcc_rate_limited")],
  ["a network error", "network-error"],
  ["no proper answer", "html"],
];

describe("a saved copy has a greatest age, also while the API isn't answering", () => {
  it.each(FAILURES)("past it, %s: the page's own \"unavailable\" error, not the copy", async (_name, answer) => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    expect(await savedAgo(15 * MINUTE + 5, () => readerSees(member))).toEqual({ name: "Anvil" });

    origin.answers.set(memberUrl, answer);
    expect(await request(() => readerSees(member))).toEqual(UNAVAILABLE);
    expect(origin.reads).toHaveLength(2);
  });

  it.each(FAILURES)("just inside it, %s: the copy", async (_name, answer) => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    await savedAgo(15 * MINUTE - 5, () => readerSees(member));

    origin.answers.set(memberUrl, answer);
    expect(await request(() => readerSees(member))).toEqual({ name: "Anvil" });
    expect(origin.reads).toHaveLength(2);
  });

  it.each([
    ["private", 403, "bcc_forbidden"],
    ["not found", 404, "bcc_not_found"],
  ])("past it, the API says %s: that answer", async (_name, status, code) => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    await savedAgo(48 * HOUR, () => readerSees(member));

    origin.answers.set(memberUrl, fail(status, code));
    expect(await request(() => readerSees(member))).toEqual({ code, status });
    expect(origin.reads).toHaveLength(2);
  });

  it("a saved \"not found\" stays one at any age", async () => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, fail(404));
    await savedAgo(30 * 24 * HOUR, () => readerSees(member));

    origin.answers.set(memberUrl, "network-error");
    expect(await request(() => readerSees(member))).toEqual({ code: "bcc_not_found", status: 404 });
  });

  it("a visit right after a failure asks again, and gets the new answer", async () => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    await savedAgo(HOUR, () => readerSees(member));
    origin.answers.set(memberUrl, "network-error");
    expect(await request(() => readerSees(member))).toEqual(UNAVAILABLE);

    origin.answers.set(memberUrl, ok({ name: "Anvil v2" }));
    expect(await request(() => readerSees(member))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(3);
  });

  it("a slow API: the reader waits up to ten seconds, not three, and the late answer is the new copy", async () => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    await savedAgo(HOUR, () => readerSees(member));
    const slow = heldAnswer();
    origin.answers.set(memberUrl, slow.answer);

    const waits: number[] = [];
    const timed = async () => {
      const started = Date.now();
      const seen = await readerSees(member);
      waits.push(Date.now() - started);
      return seen;
    };
    // One visit that reads the URL twice, one after the other.
    const first = visit(async () => [await timed(), await timed()]);
    expect(await servedInTime(first.served)).toEqual([UNAVAILABLE, UNAVAILABLE]);
    // The second gets the first one's answer: no second wait, no second read.
    expect(waits).toEqual([10_000, 0]);
    expect(origin.reads).toHaveLength(2);

    slow.give(ok({ name: "Anvil v2" }));
    await first.done;
    expect(await request(() => readerSees(member))).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(2);
  });

  it("a slow API that answers within the ten seconds is served", async () => {
    const { member, memberUrl } = memberAddress();
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    await savedAgo(HOUR, () => readerSees(member));
    const slow = heldAnswer();
    origin.answers.set(memberUrl, slow.answer);

    const reader = request(() => readerSees(member));
    await asked(2);
    await pass(9_999);
    slow.give(ok({ name: "Anvil v2" }));
    expect(await reader).toEqual({ name: "Anvil v2" });
    expect(origin.reads).toHaveLength(2);
  });

  it("a validator's card keeps its copy past a member's limit, and not past a day", async () => {
    const card = `cards/validator/v-${slug}`;
    const cardUrl = `https://wp.example/wp-json/bcc/v1/${card}`;
    origin.answers.set(cardUrl, ok({ name: "Anvil" }));
    await savedAgo(24 * HOUR - 5, () => readerSees(card));
    origin.answers.set(cardUrl, "network-error");
    expect(await request(() => readerSees(card))).toEqual({ name: "Anvil" });

    const other = `${card}-old`;
    origin.answers.set(`${cardUrl}-old`, ok({ name: "Anvil" }));
    await savedAgo(24 * HOUR + 5, () => readerSees(other));
    origin.answers.set(`${cardUrl}-old`, "network-error");
    expect(await request(() => readerSees(other))).toEqual(UNAVAILABLE);
  });
});

describe("the greatest age costs no reads: an outage asks the API as often as before", () => {
  /** How often the origin is asked, by copies on either side of the limit. */
  async function readsInOutage(ageSeconds: number, name: string, work: (member: string) => Promise<unknown>): Promise<number> {
    const { member, memberUrl } = memberAddress(`${name}-${slug}`);
    origin.answers.set(memberUrl, ok({ name: "Anvil" }));
    await savedAgo(ageSeconds, () => readerSees(member));
    origin.answers.set(memberUrl, fail(503, "bcc_unavailable"));
    const before = origin.reads.length;
    await work(member);
    return origin.reads.length - before;
  }

  it.each<[string, number, (member: string) => Promise<unknown>]>([
    ["five visits, one after the other", 5, async (member) => {
      for (let i = 0; i < 5; i += 1) await request(() => readerSees(member));
    }],
    ["one visit that reads the URL twice (a post's title, then the post)", 1, (member) =>
      request(async () => [await readerSees(member), await readerSees(member)])],
    ["one visit that reads it twice at once", 1, (member) =>
      request(() => Promise.all([readerSees(member), readerSees(member)]))],
    ["five visits at once", 1, (member) =>
      Promise.all([1, 2, 3, 4, 5].map(() => request(() => readerSees(member))))],
  ])("%s", async (_name, reads, work) => {
    expect(await readsInOutage(10 * MINUTE, "inside", work)).toBe(reads);
    expect(await readsInOutage(HOUR, "past", work)).toBe(reads);
  });
});

describe("which reads may keep a copy for longer", () => {
  it.each([
    "cards",
    "cards?kind=validator&page=2",
    "cards/validator/anvil",
    "/cards/project/anvil",
    "cards/creator/anvil?x=1",
    "halls",
    "halls?page_size=50",
    "halls/cosmos-hall",
    "hashtags/trending?limit=5",
  ])("%s: a day", (apiPath) => {
    expect(maxCopyAgeSeconds(apiPath)).toBe(24 * HOUR);
  });

  it.each([
    "users/anvil",
    "users/anvil/activity?limit=20",
    "feed/42",
    "feed/tag?tag=halls",
    "feed/hot?limit=3",
    "articles?limit=20",
    "groups/anvil",
    "groups?kind=hall",
    "members?page=1",
    "floor/ledger?limit=8",
    "entities/validator/7/attestations",
    // A member's own card, and addresses below or beside the listed ones.
    "cards/member/anvil",
    "cards/validator/anvil/backers",
    "halls/cosmos-hall/members",
    "hallsoffame",
    "users/cards",
    "something/nobody/has/written/yet",
  ])("%s: a quarter of an hour", (apiPath) => {
    expect(maxCopyAgeSeconds(apiPath)).toBe(15 * MINUTE);
  });
});

describe("a new share picture shows what the page shows", () => {
  const crest = { initials: "AN", monogram_color: "#123456" };
  const card = (name: string, kind: string) => ({ id: 7, name, handle: "anvil", card_kind: kind, crest, trust_score: 50, is_claimed: false });
  const PICTURES: Array<[string, string, (name: string) => unknown, () => Promise<{ default: unknown }>]> = [
    ["a member", "users/", (name) => ({ id: 7, display_name: name, handle: "anvil", trust_score: 50, card: { crest } }),
      () => import("@/app/(main)/(app)/u/[handle]/opengraph-image")],
    ["a validator", "cards/validator/", (name) => card(name, "validator"), () => import("@/app/(main)/(app)/v/[slug]/opengraph-image")],
    ["a project", "cards/project/", (name) => card(name, "project"), () => import("@/app/(main)/(app)/p/[slug]/opengraph-image")],
    ["a creator", "cards/creator/", (name) => card(name, "creator"), () => import("@/app/(main)/(app)/c/[slug]/opengraph-image")],
    ["a community", "groups/", (name) => ({ id: 7, name, slug: "anvil", type: "user", member_count: 1, verification: null, privacy: "open" }),
      () => import("@/app/(main)/(app)/communities/[slug]/opengraph-image")],
  ];

  it.each(PICTURES)("%s: a change is in a picture made more than two minutes later", async (_kind, prefix, view, load) => {
    const id = `picture-${slug}`;
    const pictureUrl = `https://wp.example/wp-json/bcc/v1/${prefix}${id}`;
    const { default: route } = await load();
    const picture = () => (route as (props: unknown) => Promise<unknown>)({ params: Promise.resolve({ handle: id, slug: id }) });

    origin.answers.set(pictureUrl, ok(view("Anvil")));
    expect(await savedAgo(2 * ANON_SSR_REVALIDATE_SECONDS + 5, picture)).toEqual({ name: "Anvil" });
    origin.answers.set(pictureUrl, ok(view("Hammer")));
    expect(await request(picture)).toEqual({ name: "Hammer" });
  });
});

// ── The limits themselves, on a clock the test controls ───────────────

describe("the age limit is two windows, and a copy with no read time is too old", () => {
  it.each<[string, unknown, boolean]>([
    ["exactly two windows", 10_000 - 2_000, true],
    ["one millisecond past two windows", 10_000 - 2_001, false],
    ["read just now", 10_000, true],
    ["no read time", undefined, false],
    ["a read time that is not a number", "8000", false],
    ["NaN", Number.NaN, false],
    ["minus infinity", Number.NEGATIVE_INFINITY, false],
    ["plus infinity (it would never age)", Number.POSITIVE_INFINITY, false],
  ])("%s", async (_label, fetchedAt, served) => {
    const { withinMaxAge } = await import("@/lib/api/anon-read-cache");
    expect(withinMaxAge(fetchedAt === undefined ? {} : { fetchedAt }, 1, 10_000)).toBe(served);
  });
});

describe("a paused key", () => {
  it("is paused for one window from the failure, then not", async () => {
    const { directReadsPaused, pauseDirectReads } = await import("@/lib/api/anon-read-cache");
    pauseDirectReads("unit:a", 60, 1_000);
    expect(directReadsPaused("unit:a", 1_000)).toBe(true);
    expect(directReadsPaused("unit:a", 60_999)).toBe(true);
    expect(directReadsPaused("unit:a", 61_000)).toBe(false);
    expect(directReadsPaused("unit:never", 1_000)).toBe(false);
  });

  it("at most 500 keys are kept: the oldest goes first, and a key paused again is the newest", async () => {
    const { directReadsPaused, pauseDirectReads } = await import("@/lib/api/anon-read-cache");
    const now = 5_000_000;
    for (let i = 0; i < 500; i++) pauseDirectReads(`unit:cap:${i}`, 60, now);
    // Paused again, so no longer the oldest.
    pauseDirectReads("unit:cap:0", 60, now);
    pauseDirectReads("unit:cap:new", 60, now);
    expect(directReadsPaused("unit:cap:1", now)).toBe(false);
    expect(directReadsPaused("unit:cap:0", now)).toBe(true);
    expect(directReadsPaused("unit:cap:2", now)).toBe(true);
    expect(directReadsPaused("unit:cap:499", now)).toBe(true);
    expect(directReadsPaused("unit:cap:new", now)).toBe(true);
  });

  it("ended pauses are dropped before a live one", async () => {
    const { directReadsPaused, pauseDirectReads } = await import("@/lib/api/anon-read-cache");
    const now = 9_000_000;
    pauseDirectReads("unit:sweep:live", 600, now);
    for (let i = 0; i < 499; i++) pauseDirectReads(`unit:sweep:${i}`, 1, now);
    // Two seconds later the 499 one-second pauses have ended; the next key
    // makes room by dropping them, not the older live one.
    pauseDirectReads("unit:sweep:new", 1, now + 2_000);
    expect(directReadsPaused("unit:sweep:live", now + 2_000)).toBe(true);
    expect(directReadsPaused("unit:sweep:new", now + 2_000)).toBe(true);
  });
});
