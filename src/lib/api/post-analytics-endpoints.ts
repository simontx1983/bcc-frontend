/**
 * F-324 — `GET /bcc/v1/me/posts/:id/analytics` (contract §4): a post's
 * stats, for its author only. `:id` is the post's act_id.
 *
 * A foreign, missing or malformed id is the same 404, so callers only ask
 * for a post whose `permissions.can_view_analytics` allows it.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { PostAnalytics } from "@/lib/api/types";

export function getMyPostAnalytics(actId: number, signal?: AbortSignal): Promise<PostAnalytics> {
  return bccFetchAsClient<PostAnalytics>(`me/posts/${encodeURIComponent(String(actId))}/analytics`, {
    signal,
  });
}
