/**
 * LandingFloorPosts — the server half of "on the floor right now".
 *
 * Reads the three posts on the server for a signed-out visitor and hands
 * them to `LandingFloorPeek`, so a search engine or a reader without
 * scripts gets the posts and not three placeholders.
 *
 * One token-less read, shared by every signed-out visitor for
 * ANON_SSR_REVALIDATE_SECONDS (the endpoint's own `max-age=60`). A signed-in
 * visitor who opens /welcome gets no seed: their feed can differ, so the
 * browser loads it as them. A failed or malformed read gives no seed either,
 * and the browser loads the posts as it did before.
 */

import { Suspense } from "react";
import { getServerSession } from "next-auth";

import { LandingFloorPeek, LandingFloorPeekSkeleton } from "@/components/landing/LandingFloorPeek";
import type { HotFeedPeekSeed } from "@/hooks/useFeed";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getHotFeedPeekAnon } from "@/lib/api/feed-endpoints";
import { authOptions } from "@/lib/auth";

export const PEEK_COUNT = 3;

async function readSeed(): Promise<HotFeedPeekSeed | undefined> {
  if ((await getServerSession(authOptions)) !== null) return undefined;
  try {
    const updatedAt = Date.now();
    const data = await getHotFeedPeekAnon(PEEK_COUNT, ANON_SSR_REVALIDATE_SECONDS);
    return Array.isArray(data?.items) ? { data, updatedAt } : undefined;
  } catch {
    return undefined;
  }
}

/** Exported for its test; mount `LandingFloorPosts`. */
export async function SeededFloorPeek() {
  const seed = await readSeed();
  return <LandingFloorPeek count={PEEK_COUNT} {...(seed !== undefined ? { seed } : {})} />;
}

/** The page around it streams without waiting for the read. */
export function LandingFloorPosts() {
  return (
    <Suspense fallback={<LandingFloorPeekSkeleton count={PEEK_COUNT} />}>
      <SeededFloorPeek />
    </Suspense>
  );
}
