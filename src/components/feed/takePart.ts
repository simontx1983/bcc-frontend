import type { FeedItem } from "@/lib/api/types";

/** What the comments box needs to name a post's community. */
export interface PostCommunity {
  name: string;
  link: string;
  /** The server says that joining would let this reader take part. */
  joinHelps: boolean;
}

/**
 * May this reader react to the post and comment on it? The server says so on
 * a community's post (`permissions.can_interact`). Without that entry nothing
 * is known, and the controls stay on: the server still decides.
 */
export function mayTakePart(item: FeedItem): boolean {
  return item.permissions?.["can_interact"]?.allowed !== false;
}

/** The post's community, when the reader may know its name. */
export function postCommunity(item: FeedItem): PostCommunity | null {
  const { name, link } = item.group ?? {};
  if (!name || !link) return null;
  return { name, link, joinHelps: typeof item.permissions?.["can_interact"]?.unlock_hint === "string" };
}
