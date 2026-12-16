/**
 * Feed item ids are `feed_<act_id>`, while the routes keyed by a post take
 * the bare peepso `act_id` (`/feed/{id}/stoke`, `/feed/{id}/helpful`,
 * `/posts/{id}/view`, `/me/posts/{id}/analytics`). One place to strip it.
 */

/** The route id for a feed item: its act_id, or the id unchanged when it has no `feed_` prefix. */
export function actIdFromFeedId(feedId: string): string {
  return feedId.startsWith("feed_") ? feedId.slice("feed_".length) : feedId;
}

/**
 * The numeric act_id of a post's feed id, or `null` when the id is not
 * `feed_<digits>` (a synthetic row). Callers that must not send a request
 * for a non-post (the view beacon) check this instead of guessing.
 */
export function postActId(feedId: string): number | null {
  const match = /^feed_(\d+)$/.exec(feedId);
  if (match === null) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
