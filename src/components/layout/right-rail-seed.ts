/**
 * The right rail's seeds: the server's reads of its two public lists, so a
 * wide page doesn't ask WordPress for them from the browser.
 *
 *   - Trending hashtags, for every visitor: the endpoint keeps no
 *     per-viewer state (`public, max-age=300`).
 *   - Newest members, for signed-out visitors only. `/members` answers per
 *     viewer, so a signed-in browser keeps its own read. The (app) layout
 *     may not read the session (the /connect/return link flow,
 *     `connect-return-source.test.ts`), so this list is read for everyone
 *     and the widget uses it only while `useSession()` says signed out.
 *
 * Both are token-less reads through the shared anonymous read cache, so
 * WordPress sees at most one read per list per window, whoever visits.
 *
 * The (app) layout starts them without awaiting, and hands the promises to
 * the rail, which reads them with `use()` when it mounts (wide screens
 * only). No page waits for them.
 *
 * They fail OPEN. A failed, malformed or slow read resolves to `undefined`
 * and never rejects, and the widget then loads in the browser exactly as
 * it did before the seed existed. The deadline also bounds how long a slow
 * WordPress can keep the page's response stream open.
 *
 * The cost, paid on purpose: the seeds ride in every hard load's payload,
 * also where the rail can't use them (a phone, where the rail never
 * mounts; a signed-in visitor, for the members list). About 1.6 KB
 * compressed for the members list and 140 B for trending.
 */

import type { MembersSeed } from "@/hooks/useMembers";
import type { TrendingHashtagsSeed } from "@/hooks/useTrendingHashtags";
import { ANON_SSR_REVALIDATE_SECONDS, TRENDING_HASHTAGS_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getTrendingHashtagsAnonSeed, TRENDING_HASHTAGS_LIMIT } from "@/lib/api/hashtags-endpoints";
import { getMembersAnonSeed } from "@/lib/api/members-endpoints";

/** How many newest members the rail shows. The widget and the seed agree. */
export const NEWEST_MEMBERS_COUNT = 5;

/**
 * How long a seed read may take before the browser reads instead. A warm
 * shared copy answers in milliseconds; a cold read of either list took
 * about 0.4 s against production. Five times that is still well under a
 * page's own render, and past it the browser's own read is no slower.
 */
export const SEED_DEADLINE_MS = 2_000;

/** The seed promises the rail accepts. Each resolves to a seed or `undefined`. */
export interface RightRailSeeds {
  trendingSeed?: Promise<TrendingHashtagsSeed | undefined> | undefined;
  newestSeed?: Promise<MembersSeed | undefined> | undefined;
}

/**
 * `read()`'s value, or `undefined` if it throws or takes longer than `ms`.
 * Never rejects. A read past the deadline keeps running and fills the
 * shared cache for the next visitor.
 */
export async function withinDeadline<T>(read: () => Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });
  try {
    return await Promise.race([
      read().catch(() => undefined),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/*
 * Each seed carries when its shared copy was read from WordPress and how old
 * it was at render (`lib/api/anon-seed`), and the browser trusts it for one
 * window (trending 300 s, members 60 s) from that read. The shared copy is
 * at most two windows old while WordPress answers: past that (a quiet
 * spell) the read waits for a fresh one, and while WordPress is down it
 * serves the last good copy, as before (`lib/api/anon-read-cache`).
 */

export function readTrendingHashtagsSeed(): Promise<TrendingHashtagsSeed | undefined> {
  return withinDeadline(async () => {
    const seed = await getTrendingHashtagsAnonSeed(TRENDING_HASHTAGS_LIMIT, TRENDING_HASHTAGS_REVALIDATE_SECONDS);
    return Array.isArray(seed.data?.items) ? seed : undefined;
  }, SEED_DEADLINE_MS);
}

export function readNewestMembersSeed(): Promise<MembersSeed | undefined> {
  return withinDeadline(async () => {
    const seed = await getMembersAnonSeed({ page: 1, perPage: NEWEST_MEMBERS_COUNT }, ANON_SSR_REVALIDATE_SECONDS);
    return Array.isArray(seed.data?.items) && seed.data.pagination != null
      ? { ...seed, perPage: NEWEST_MEMBERS_COUNT }
      : undefined;
  }, SEED_DEADLINE_MS);
}

/** Both reads, started now and not awaited: for the (app) layout. */
export function startRightRailSeeds(): Required<RightRailSeeds> {
  return { trendingSeed: readTrendingHashtagsSeed(), newestSeed: readNewestMembersSeed() };
}
