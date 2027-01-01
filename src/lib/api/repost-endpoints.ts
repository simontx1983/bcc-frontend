/**
 * Typed wrappers for /feed/{id}/repost and /feed/{id}/quote.
 *
 * The server keys everything on the chain's ROOT: reposting or quoting a
 * repost acts on the original, and `root_feed_id` in the answer names the
 * post the counts belong to.
 *
 * Two rules: a plain repost is once per member per original (409 on a
 * second, DELETE takes it back); quotes have no such limit.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import { actIdFromFeedId } from "@/lib/api/feed-ids";
import { sendOnce } from "@/lib/api/send-once";
import type { QuoteRepostRequest, QuoteRepostResponse, RepostState } from "@/lib/api/types";

function feedPath(feedId: string, action: "repost" | "quote"): string {
  return `feed/${encodeURIComponent(actIdFromFeedId(feedId))}/${action}`;
}

/** POST: the plain repost. */
export function createRepost(feedId: string): Promise<RepostState> {
  return bccFetchAsClient<RepostState>(feedPath(feedId, "repost"), { method: "POST" });
}

/** DELETE: takes back the viewer's PLAIN repost, never a quote. None: 404. */
export function removeRepost(feedId: string): Promise<RepostState> {
  return bccFetchAsClient<RepostState>(feedPath(feedId, "repost"), { method: "DELETE" });
}

/**
 * POST: a new post with the member's own words and the original attached.
 * Through `sendOnce`, so pressing again after a lost answer can't post it twice.
 */
export function createQuoteRepost(feedId: string, body: string): Promise<QuoteRepostResponse> {
  return sendOnce<QuoteRepostResponse>(feedPath(feedId, "quote"), { body } satisfies QuoteRepostRequest);
}
