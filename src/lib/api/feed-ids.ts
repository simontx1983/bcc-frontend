/**
 * The post routes (`/feed/{id}/…`, `/posts/{id}/…`) are keyed by the bare
 * activity number, while every FeedItem carries the wire id "feed_<n>".
 */
export function actIdFromFeedId(feedId: string): string {
  return feedId.startsWith("feed_") ? feedId.slice("feed_".length) : feedId;
}

/**
 * The same number, or null when the id isn't a post's ("feed_<digits>"), for
 * a caller that must not send a request about anything else.
 */
export function postActId(feedId: string): number | null {
  const digits = /^feed_(\d+)$/.exec(feedId)?.[1];
  const actId = Number(digits);
  return Number.isSafeInteger(actId) && actId > 0 ? actId : null;
}
