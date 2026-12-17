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
 * ## Same reads as before
 *
 * The window, the shared entry per URL and the stale-while-revalidate
 * refresh are the same as the fetch cache gave: one origin read per URL per
 * window. Two callers with different windows (the page's 60 s, a share
 * image's 1 h) still share one entry, each judging staleness by its own
 * window. Inside a share image's own scheduled refresh Next waits for the
 * fresh read instead of serving the stale one.
 *
 * ## Old saved copies
 *
 * The entries this replaces live in the fetch cache, under keys derived
 * from the request. This module never looks there, and its own keys carry
 * `CACHE_VERSION` (bump it to retire every entry written here).
 *
 * Server-only: it imports `next/cache`. Do not import it from a module that
 * a client component can reach; `bccFetch` loads it lazily behind a
 * server-runtime check.
 */

import { unstable_cache } from "next/cache";

import { clientEnv } from "@/lib/env";
import { bccFetch } from "./client";
import { BccApiError, type ApiErrorBody } from "./types";

/** Part of every key written here. Bump it to retire all saved entries. */
const CACHE_VERSION = "bcc-anon-read-v1";

/** The answers that mean "this page is not available to a reader". */
const GONE_STATUSES: ReadonlySet<number> = new Set([403, 404, 410]);

type Outcome =
  | { kind: "ok"; data: unknown }
  | { kind: "gone"; code: string; message: string; status: number; body: ApiErrorBody };

type HeaderPairs = Array<[string, string]>;

/**
 * One origin read, as an outcome. Throws for every answer that must not be
 * stored. Its source text and arguments are part of the cache key.
 */
async function readOutcome(path: string, headerPairs: HeaderPairs): Promise<Outcome> {
  try {
    const data = await bccFetch<unknown>(path, {
      method: "GET",
      headers: Object.fromEntries(headerPairs),
    });
    return { kind: "ok", data };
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
      };
    }
    throw err;
  }
}

// One cached reader per window: `revalidate` is fixed when the reader is
// made, but it is not part of the key, so every window shares one entry.
const readers = new Map<number, (path: string, headerPairs: HeaderPairs) => Promise<Outcome>>();

function readerFor(revalidate: number) {
  let reader = readers.get(revalidate);
  if (reader === undefined) {
    reader = unstable_cache(readOutcome, [CACHE_VERSION, clientEnv.BCC_API_URL], { revalidate });
    readers.set(revalidate, reader);
  }
  return reader;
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
  // `unstable_cache` rejects a window of 0 or less; those reads stay uncached.
  if (!(revalidate > 0) || !Number.isFinite(revalidate)) {
    return bccFetch<T>(path, { method: "GET", headers });
  }
  const headerPairs: HeaderPairs = Object.entries(headers ?? {})
    .map(([name, value]): [string, string] => [name.toLowerCase(), value])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const outcome = await readerFor(revalidate)(path, headerPairs);
  if (outcome.kind === "gone") {
    // The request id belonged to the read that wrote this entry, not to
    // this request, so it is not carried over.
    throw new BccApiError(outcome.code, outcome.message, outcome.status, outcome.body, null);
  }
  return outcome.data as T;
}
