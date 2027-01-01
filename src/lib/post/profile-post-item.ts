import { PROFILE_POST_KIND } from "@/components/feed/postBody";
import type { FeedItem, FeedItemPermission, ProfilePost } from "@/lib/api/types";

/** The number of the post a bell leads to, out of `?profile_post=`. Null for anything else. */
export function profilePostFromAddress(value: string | null | undefined): number | null {
  if (value === null || value === undefined || !/^[1-9]\d{0,14}$/.test(value)) return null;
  return Number(value);
}

/** Where such a post is read: the section of the profile it stands on, that post first. */
export function profilePostHref(handle: string, id: number): string {
  return `/u/${encodeURIComponent(handle)}?tab=activity&profile_post=${id}`;
}

/**
 * A post on a profile in the shape every post card, its menu and the cached
 * lists read, so that they need no second version. Nothing is decided here:
 * each field is the server's, under the other name.
 */
export function profilePostAsFeedItem(post: ProfilePost, profileHandle: string): FeedItem {
  const { author } = post;
  const permissions: Record<string, FeedItemPermission> = { ...post.permissions };
  return {
    id: post.feed_id,
    post_kind: PROFILE_POST_KIND,
    external_id: post.id,
    posted_at: post.posted_at,
    scope_tags: [],
    author: {
      user_id: author.id,
      id: author.id,
      handle: author.handle,
      display_name: author.display_name,
      avatar_url: author.avatar_url,
      rank_label: author.rank_label,
      reputation_tier: author.reputation_tier,
      reputation_tier_label: author.reputation_tier_label,
      trust_score: author.trust_score,
    },
    body: { text: post.body },
    reactions: {
      kind_grammar: "social",
      counts: {},
      viewer_reaction: null,
      viewer_has_stoked: post.viewer_has_stoked,
      stoke_count: post.stoke_count,
    },
    comment_count: post.comment_count,
    permissions,
    links: {
      self: profilePostHref(profileHandle, post.id),
      author: `/u/${author.handle}`,
    },
  };
}
