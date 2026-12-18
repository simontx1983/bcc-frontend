"use client";

/**
 * RightRailOutlet — renders the default `RightSidebar`, or the post rail
 * when a page has registered post context via `useRegisterRightRail`.
 * Kept separate from the context module so the context has no dependency
 * on the (heavier) sidebar components. The server's seeds (see
 * right-rail-seed) go to the default sidebar; the post rail has its own.
 */

import { PostRightRail } from "@/components/layout/PostRightRail";
import { RightSidebar } from "@/components/layout/RightSidebar";
import { useRightRail } from "@/components/layout/RightRailContext";
import type { RightRailSeeds } from "@/components/layout/right-rail-seed";

export function RightRailOutlet({ trendingSeed, newestSeed }: RightRailSeeds) {
  const data = useRightRail();
  return data !== null
    ? <PostRightRail {...data} />
    : <RightSidebar trendingSeed={trendingSeed} newestSeed={newestSeed} />;
}
