/**
 * anon-seed — a shared anonymous copy handed from a server render to a
 * browser query, together with how old the copy is.
 *
 * A seed lets a signed-out page carry a list in its HTML, so the browser
 * does not ask WordPress for it again. The copy comes from the shared
 * anonymous read cache (`anon-read-cache.ts`), which serves a copy at most
 * two windows old, so the seed says when the copy was read and the browser
 * trusts it only until that read plus one window. It then reads for itself.
 *
 * A server render need not wait for its seed: it can start the read bounded
 * by `withinDeadline` and hand the promise down, and the component reads it
 * with `use()` inside its own Suspense (the right rail, a member profile's
 * tabs).
 *
 * Pure and import-safe from both sides: no `next/cache`, no React, no
 * globals beyond `Date` and timers.
 */

/**
 * A copy older than this many of its windows is served only while the API is
 * not answering, and only up to its greatest age (`anon-read-cache.ts`, "How
 * old a served copy can be").
 */
export const MAX_AGE_WINDOWS = 2;

export interface AnonSeed<T> {
  data: T;
  /** When the shared copy was read from the API, by the server's clock (ms). */
  fetchedAt: number;
  /** How old the copy was when the page was rendered (ms, never negative). */
  ageMs: number;
  /** The copy's window (ms): the browser trusts it until it is this old. */
  windowMs: number;
}

/** A seed for `data`, read at `fetchedAt`, from a cache with this window (s). */
export function toAnonSeed<T>(data: T, fetchedAt: number, windowSeconds: number, now: number = Date.now()): AnonSeed<T> {
  return {
    data,
    fetchedAt,
    ageMs: Math.max(0, now - fetchedAt),
    windowMs: Number.isFinite(windowSeconds) && windowSeconds > 0 ? windowSeconds * 1000 : 0,
  };
}

/**
 * When the browser should take the copy to have been read: the EARLIER of
 * two estimates, so an error only ever makes the copy look older (one more
 * browser read), never younger.
 *
 *   - `now - ageMs` holds whatever the device's clock says, but a page
 *     replayed later (Back/Forward restores the earlier render) still
 *     carries the age it had then.
 *   - `fetchedAt` holds for a replay, but is read against the device's
 *     clock, so a clock that runs behind would make it look younger.
 */
export function seedUpdatedAt(seed: AnonSeed<unknown>, now: number = Date.now()): number {
  return Math.min(now - seed.ageMs, seed.fetchedAt);
}

/** The React Query options a seed adds. */
export interface AnonSeedQueryOptions<TInitial> {
  initialData: TInitial;
  initialDataUpdatedAt: () => number;
  staleTime: number;
}

/** The same seed with its copy reshaped (an infinite query wants `{ pages, pageParams }`). */
export function mapAnonSeed<T, U>(seed: AnonSeed<T> | undefined, shape: (data: T) => U): AnonSeed<U> | undefined {
  return seed === undefined ? undefined : { data: shape(seed.data), fetchedAt: seed.fetchedAt, ageMs: seed.ageMs, windowMs: seed.windowMs };
}

/**
 * React Query options that seed a query from a shared copy, or none.
 * Spread them AFTER the hook's own `staleTime`: seeded, the browser trusts
 * the copy for its window from when it was read, and no longer. The time is
 * taken when React Query builds the query, not when this runs.
 */
export function anonSeedQueryOptions<T>(seed: AnonSeed<T> | undefined): Partial<AnonSeedQueryOptions<T>> {
  if (seed === undefined) return {};
  return {
    initialData: seed.data,
    initialDataUpdatedAt: () => seedUpdatedAt(seed),
    staleTime: seed.windowMs,
  };
}

/**
 * How long a server render's seed read may take before the browser reads
 * instead. A warm shared copy answers in milliseconds; a cold read of a
 * right-rail list took about 0.4 s against production. Five times that is
 * still well under a page's own render, and past it the browser's own read
 * is no slower.
 */
export const SEED_DEADLINE_MS = 2_000;

/**
 * `read()`'s value, or `undefined` if it fails or takes longer than `ms`.
 * Never rejects, also when `read` throws before it returns its promise (a
 * path built from a malformed handle, say). A read past the deadline keeps
 * running and fills the shared cache for the next visitor.
 */
export async function withinDeadline<T>(read: () => Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });
  try {
    return await Promise.race([
      (async () => read())().catch(() => undefined),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}
