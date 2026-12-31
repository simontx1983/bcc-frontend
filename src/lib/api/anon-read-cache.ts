/**
 * anon-read-cache — the shared cache for anonymous server reads.
 *
 * Reached only from `bccFetch`, for a token-less GET that passed
 * `revalidate` (the public card, member, group and post pages, their
 * metadata, and the share images). It keeps the OUTCOME of the read, not
 * the HTTP response, so a "gone" answer is cached like any other.
 *
 * ## Why not `fetch(..., { next: { revalidate } })`
 *
 * Next's fetch cache stores a response only when `res.status === 200`
 * (`server/lib/patch-fetch.js`, checked in 15.5.18 and 15.5.29). Once an
 * entry is stale, the background refresh asks the origin again; a 404 is
 * not stored, and the old 200 keeps being served. A page that was hidden
 * or deleted on the server therefore stayed visible to signed-out readers,
 * well past the window.
 *
 * ## What is kept, and what replaces it
 *
 *   - 200 with data            → `{ kind: "ok", data }`.
 *   - 403 / 404 / 410 envelope → `{ kind: "gone", … }`: a deliberate answer
 *     from the API, replayed as the same `BccApiError`, so every caller's
 *     existing 404 handling is unchanged. A "gone" answer replaces the saved
 *     copy when the entry is refreshed.
 *   - anything else (5xx, 429, 401, a timeout, a non-JSON or shapeless
 *     body, a proxy's 404 page) → the read THROWS and nothing is stored.
 *     `unstable_cache` keeps the last good copy when its background refresh
 *     throws, and a first read that throws stores nothing.
 *
 * ## One read per URL at a time
 *
 * The window, the shared entry per URL and the stale-while-revalidate
 * refresh are the same as the fetch cache gave: one origin read per URL per
 * window. Two callers with different windows still share one entry, each
 * judging staleness by its own window. Inside a share image's own scheduled
 * refresh Next waits for the fresh read instead of serving the stale one.
 *
 * Next shares a refresh only inside one request, and a first read not at
 * all. So every origin read here goes through `sharedRead`: whoever needs
 * the same path with the same headers while a read of it is under way (a
 * first reader, Next's refresh, a direct read, in this request or another)
 * gets that read's answer.
 *
 *   - Only within one server instance. Two instances read twice.
 *   - Everyone who joined gets the same answer, a "gone" one or a failure
 *     included, with the read's own start as `fetchedAt`. Several pages may
 *     hold the same object, so nobody changes what they get.
 *   - A read is joined for its first `JOINABLE_MS` only. One that never
 *     ends (an instance paused in the middle of it) blocks its URL no
 *     longer than that; the next reader starts a new one.
 *
 * ## How old a served copy can be
 *
 * Stale-while-revalidate alone has no ceiling: after a quiet spell, the
 * first reader is served the copy from before the spell, however old. So
 * every outcome carries `fetchedAt`, taken when its origin read STARTS (the
 * copy is at least that old), and a copy older than `MAX_AGE_WINDOWS` of
 * the caller's window is not served. That reader asks the origin directly
 * instead and is served that answer, a "gone" one included.
 * Next's own background refresh, already started by then, is the read it
 * waits for, and rewrites the entry for the readers after it.
 *
 *   - Two windows, not one. Next marks an entry stale once its age passes
 *     the window, and the request that starts each refresh is always
 *     served a copy older than the window. A limit of one window would
 *     turn every refresh into a second, foreground read.
 *   - The cost. Under steady traffic, none. After a quiet spell, the first
 *     reader waits for one origin read, the one Next's refresh has just
 *     started, so that URL is read once. A request that reads the same URL
 *     twice in a row can make it two, if the refreshed copy has not been
 *     written in between: a profile's metadata and then its page, which run
 *     one after the other when the metadata blocks (as it does for
 *     crawlers).
 *   - Bounded. A reader stops waiting after `FRESH_READ_TIMEOUT_MS`. Only
 *     the waiting stops: the read goes on, so a slow API's answer still
 *     rewrites the entry.
 *   - It fails open, up to the greatest age (next section). If the direct
 *     read fails or times out, for any reason other than a "gone" answer,
 *     the old copy is served: a short API outage does not take the
 *     signed-out pages down.
 *   - It pauses after a failure, window by window. Once a direct read of a
 *     key has failed, that key's readers with the same window skip it for
 *     one window and get the old copy at once, so a hanging API costs one
 *     reader per key per window per instance the wait, not every reader.
 *     Each window pauses on its own: a failed read under a long window
 *     never holds back the same key's readers under a short one. A
 *     "gone" answer is an answer, never a failure, so it never starts a
 *     pause. Next's own
 *     refresh is not paused: once the API is back, the first request's
 *     refresh rewrites the entry, and a young copy is served without
 *     looking at the pause.
 *
 * So, while the API answers, a signed-out reader is never served a copy
 * older than two windows (two minutes for the 60 s pages).
 *
 * ## The greatest age
 *
 * A saved copy has a greatest age, also while the API isn't answering
 * (`maxCopyAgeSeconds` in `cache-policy.ts`, or two windows if that is
 * longer). Past it the copy counts as no copy: the reader gets the API's
 * answer, or a 503 `bcc_unavailable`, which every page already handles for a
 * page never read before.
 *
 *   - A "gone" answer stays usable at any age. It shows nothing.
 *   - With no copy to fall back on, a reader waits `ONLY_READ_TIMEOUT_MS`
 *     instead of `FRESH_READ_TIMEOUT_MS`.
 *   - The pause does not hold these readers back, so "try again" can work.
 *     It costs no read: each visit has just started Next's refresh, and the
 *     direct read joins it.
 *   - Except when one visit reads the same URL twice in a row (a post's
 *     title, then the post). Next refreshes once per visit, so the second
 *     would be a read of its own. When no read is under way and one failed
 *     within `SAME_VISIT_MS`, that failure is the answer.
 *
 * ## Old saved copies
 *
 * The entries this replaces live in the fetch cache, under keys derived
 * from the request. This module never looks there, and its own keys carry
 * `CACHE_VERSION` (bump it to retire every entry written here). An entry
 * without `fetchedAt` counts as too old.
 *
 * Server-only: it imports `next/cache`. Do not import it from a module that
 * a client component can reach; `bccFetch` loads it lazily behind a
 * server-runtime check.
 */

import { unstable_cache } from "next/cache";

import { clientEnv } from "@/lib/env";
import { MAX_AGE_WINDOWS, withinDeadline } from "./anon-seed";
import { maxCopyAgeSeconds } from "./cache-policy";
import { bccFetch } from "./client";
import { BccApiError, type ApiErrorBody } from "./types";

/** Part of every key written here. Bump it to retire all saved entries. */
const CACHE_VERSION = "bcc-anon-read-v2";

/** How long a reader waits for a direct read before serving the old copy. */
const FRESH_READ_TIMEOUT_MS = 3_000;

/** The same for a reader whose saved copy is past its greatest age. */
const ONLY_READ_TIMEOUT_MS = 10_000;

/** A read that failed this recently, with none under way, was the same visit's. */
const SAME_VISIT_MS = 1_000;

/** A read under way is joined until it is this old; after that, a new one starts. */
const JOINABLE_MS = 10_000;

/** At most this many keys are remembered as paused (see `pauseDirectReads`). */
const MAX_PAUSED_KEYS = 500;

/** The answers that mean "this page is not available to a reader". */
const GONE_STATUSES: ReadonlySet<number> = new Set([403, 404, 410]);

/** `fetchedAt`: when the origin read that produced it started (ms). */
type Outcome =
  | { kind: "ok"; data: unknown; fetchedAt: number }
  | { kind: "gone"; code: string; message: string; status: number; body: ApiErrorBody; fetchedAt: number };

type HeaderPairs = Array<[string, string]>;

/**
 * One origin read, as an outcome. Throws for every answer that must not be
 * stored. Called only by `sharedRead`.
 */
async function readOutcome(path: string, headerPairs: HeaderPairs): Promise<Outcome> {
  const fetchedAt = Date.now();
  try {
    const data = await bccFetch<unknown>(path, {
      method: "GET",
      headers: Object.fromEntries(headerPairs),
    });
    return { kind: "ok", data, fetchedAt };
  } catch (err) {
    // `responseBody` is set only for a real BCC error envelope. A proxy's or
    // WordPress's own 404 page has none, and is not a deliberate answer.
    if (err instanceof BccApiError && GONE_STATUSES.has(err.status) && err.responseBody !== null) {
      return {
        kind: "gone",
        code: err.code,
        message: err.message,
        status: err.status,
        body: err.responseBody,
        fetchedAt,
      };
    }
    throw err;
  }
}

interface OpenRead {
  startedAt: number;
  outcome: Promise<Outcome>;
}

// Origin reads under way in this server instance, one per path and headers,
// oldest first.
const openReads = new Map<string, OpenRead>();

/**
 * The origin read under way for this path and headers, or a new one. It has
 * no time limit of its own, because Next's refresh may be waiting for it: a
 * reader that can't wait limits its own waiting. Its source text and
 * arguments are part of the cache key.
 */
function sharedRead(path: string, headerPairs: HeaderPairs): Promise<Outcome> {
  const key = JSON.stringify([path, headerPairs]);
  const now = Date.now();
  // Reads too old to join leave the map, whichever key they are for.
  for (const [openKey, open] of openReads) {
    if (now - open.startedAt < JOINABLE_MS) break;
    openReads.delete(openKey);
  }
  const underWay = openReads.get(key);
  if (underWay !== undefined) return underWay.outcome;

  const started: OpenRead = {
    startedAt: now,
    outcome: readOutcome(path, headerPairs).finally(() => {
      // A read that ends late leaves the newer read of its key alone.
      if (openReads.get(key) === started) openReads.delete(key);
    }),
  };
  openReads.set(key, started);
  return started.outcome;
}

// One cached reader per window: `revalidate` is fixed when the reader is
// made, but it is not part of the key, so every window shares one entry.
const readers = new Map<number, (path: string, headerPairs: HeaderPairs) => Promise<Outcome>>();

function readerFor(revalidate: number) {
  let reader = readers.get(revalidate);
  if (reader === undefined) {
    reader = unstable_cache(sharedRead, [CACHE_VERSION, clientEnv.BCC_API_URL], { revalidate });
    readers.set(revalidate, reader);
  }
  return reader;
}

/** Whether a copy is at most this old. One with no usable `fetchedAt` is not. */
function atMostThisOld(outcome: { fetchedAt?: unknown }, seconds: number, now: number): boolean {
  const fetchedAt = outcome.fetchedAt;
  return typeof fetchedAt === "number" && Number.isFinite(fetchedAt) && now - fetchedAt <= seconds * 1000;
}

/** Whether a copy is young enough to serve under this window. Exported for its test. */
export function withinMaxAge(outcome: { fetchedAt?: unknown }, revalidate: number, now: number): boolean {
  return atMostThisOld(outcome, revalidate * MAX_AGE_WINDOWS, now);
}

// Pause keys (path, headers and window) whose last direct read failed, and
// until when (ms) their readers skip the direct read. In insertion order,
// oldest first.
const pausedUntil = new Map<string, number>();

/** Whether a key's readers skip the direct read at `now`. Exported for its test. */
export function directReadsPaused(key: string, now: number): boolean {
  const until = pausedUntil.get(key);
  if (until === undefined) return false;
  if (now < until) return true;
  pausedUntil.delete(key);
  return false;
}

/**
 * A direct read of `key` failed at `now`: its readers skip the direct read
 * for `revalidate` seconds. At most `MAX_PAUSED_KEYS` are kept: past it the
 * ended pauses go, then the oldest, which only costs that key one more try.
 * Exported for its test.
 */
export function pauseDirectReads(key: string, revalidate: number, now: number): void {
  pausedUntil.delete(key);
  if (pausedUntil.size >= MAX_PAUSED_KEYS) {
    for (const [paused, until] of pausedUntil) if (until <= now) pausedUntil.delete(paused);
  }
  while (pausedUntil.size >= MAX_PAUSED_KEYS) {
    const oldest = pausedUntil.keys().next();
    if (oldest.done === true) break;
    pausedUntil.delete(oldest.value);
  }
  pausedUntil.set(key, now + revalidate * 1000);
}

/** Whether this visit has already read the URL and failed (see "The greatest age"). */
function failedInThisVisit(path: string, headerPairs: HeaderPairs, pauseKey: string, revalidate: number, now: number): boolean {
  const open = openReads.get(JSON.stringify([path, headerPairs]));
  if (open !== undefined && now - open.startedAt < JOINABLE_MS) return false;
  const until = pausedUntil.get(pauseKey);
  return until !== undefined && now - (until - revalidate * 1000) < SAME_VISIT_MS;
}

/**
 * The copy to serve: the shared one while it is young enough, otherwise a
 * direct read, and the shared one again if that read fails or takes too
 * long, or if a direct read under the same window did so within that window.
 * Past the copy's greatest age: the direct read, or a 503.
 */
async function servedOutcome(path: string, headerPairs: HeaderPairs, revalidate: number): Promise<Outcome> {
  const shared = await readerFor(revalidate)(path, headerPairs);
  const now = Date.now();
  if (withinMaxAge(shared, revalidate, now)) return shared;
  const pauseKey = JSON.stringify([path, headerPairs, revalidate]);
  const usable = shared.kind === "gone" || atMostThisOld(shared, maxCopyAgeSeconds(path), now);
  if (usable) {
    if (directReadsPaused(pauseKey, now)) return shared;
  } else if (failedInThisVisit(path, headerPairs, pauseKey, revalidate, now)) {
    throw unavailable();
  }
  const fresh = await withinDeadline(
    () => sharedRead(path, headerPairs),
    usable ? FRESH_READ_TIMEOUT_MS : ONLY_READ_TIMEOUT_MS,
  );
  if (fresh !== undefined) return fresh;
  // The API failed or did not answer in time.
  if (!usable) {
    pauseDirectReads(pauseKey, revalidate, Date.now());
    throw unavailable();
  }
  // The last good copy. Every reader pauses its own window, once.
  if (!directReadsPaused(pauseKey, Date.now())) pauseDirectReads(pauseKey, revalidate, Date.now());
  return shared;
}

/** What a page gets when nothing young enough can be served: the API's own code for "not now". */
function unavailable(): BccApiError {
  return new BccApiError("bcc_unavailable", "The API did not answer, and the saved copy is too old.", 503, null, null);
}

/**
 * Read `path` through the shared cache, for at most `revalidate` seconds,
 * and say when the copy served was read. Throws the `BccApiError` the
 * origin answered with.
 */
export async function readAnonCachedWithAge<T>(
  path: string,
  headers: Record<string, string> | undefined,
  revalidate: number
): Promise<{ data: T; fetchedAt: number }> {
  // `unstable_cache` rejects a window of 0 or less; those reads stay uncached.
  if (!(revalidate > 0) || !Number.isFinite(revalidate)) {
    const fetchedAt = Date.now();
    return { data: await bccFetch<T>(path, { method: "GET", headers }), fetchedAt };
  }
  const headerPairs: HeaderPairs = Object.entries(headers ?? {})
    .map(([name, value]): [string, string] => [name.toLowerCase(), value])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const outcome = await servedOutcome(path, headerPairs, revalidate);
  if (outcome.kind === "gone") {
    // The request id belonged to the read that wrote this entry, not to
    // this request, so it is not carried over.
    throw new BccApiError(outcome.code, outcome.message, outcome.status, outcome.body, null);
  }
  return { data: outcome.data as T, fetchedAt: outcome.fetchedAt };
}

/**
 * Read `path` through the shared cache, for at most `revalidate` seconds.
 * Returns the data, or throws the `BccApiError` the origin answered with.
 */
export async function readAnonCached<T>(
  path: string,
  headers: Record<string, string> | undefined,
  revalidate: number
): Promise<T> {
  return (await readAnonCachedWithAge<T>(path, headers, revalidate)).data;
}
