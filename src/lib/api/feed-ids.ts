/**
 * The post routes (`/feed/{id}/…`, `/posts/{id}/…`) are keyed by the bare
 * activity number, while every FeedItem carries the wire id "feed_<n>".
 */
export function actIdFromFeedId(feedId: string): string {
  return feedId.startsWith("feed_") ? feedId.slice("feed_".length) : feedId;
}
