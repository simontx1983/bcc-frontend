"use client";

/**
 * PostRailRegistrar — invisible bridge that feeds the `/post/[id]` server
 * page's author + id into the RightRail slot so the sidebar can render the
 * post-specific rail (author card + more-from-author + ads). Rendered by
 * the permalink page; the actual widgets live in `PostRightRail`. The page
 * adds `guestSeed` when a guest loads it (`lib/post/guest-rail-seed`).
 */

import { useRegisterRightRail, type RightRailData } from "@/components/layout/RightRailContext";

export function PostRailRegistrar({ author, feedId, guestSeed }: RightRailData) {
  useRegisterRightRail({ author, feedId, guestSeed });
  return null;
}
