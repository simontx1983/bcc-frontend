/**
 * Typed wrappers for "Posts from others" on a profile (E-342).
 *
 * Signed in only, and never cached by the browser or a proxy: who may see
 * which post is the server's answer for this one viewer.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type { CreateProfilePostResponse, ProfilePostsResponse } from "@/lib/api/types";

export const PROFILE_POSTS_PAGE_SIZE = 10;

export interface ProfilePostsQuery {
  /** The `next_cursor` of the page before. */
  cursor: string | null;
  /**
   * The post a bell leads to. Sent with EVERY page: the server leaves it out
   * of `items` only where it was asked for.
   */
  post: number | null;
}

export function getProfilePosts(
  handle: string,
  { cursor, post }: ProfilePostsQuery,
  signal?: AbortSignal,
): Promise<ProfilePostsResponse> {
  const search = new URLSearchParams({ limit: String(PROFILE_POSTS_PAGE_SIZE) });
  if (cursor !== null) search.set("cursor", cursor);
  if (post !== null) search.set("post", String(post));
  return bccFetchAsClient<ProfilePostsResponse>(
    `users/${encodeURIComponent(handle)}/profile-posts?${search.toString()}`,
    { method: "GET", signal },
  );
}

export function createProfilePost(handle: string, body: string): Promise<CreateProfilePostResponse> {
  return bccFetchAsClient<CreateProfilePostResponse>(`users/${encodeURIComponent(handle)}/profile-posts`, {
    method: "POST",
    body: { body },
  });
}

/** By the writer, the profile's owner or staff; the server decides. The comments go with it. */
export function deleteProfilePost(id: number): Promise<{ deleted: true }> {
  return bccFetchAsClient<{ deleted: true }>(`profile-posts/${id}`, { method: "DELETE" });
}
