"use client";

/**
 * "Posts from others" on a profile (E-342): the list, and writing one.
 *
 * The pages are kept as ordinary feed pages (`FeedItem`s), under a root that
 * `FEED_PAGE_ROOTS` names. So a stoke, a comment and a delete change a row
 * here with the same code as in every feed.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { createProfilePost, getProfilePosts } from "@/lib/api/profile-posts-endpoints";
import { retryUnlessProfilePrivate } from "@/lib/api/errors";
import { profilePostAsFeedItem } from "@/lib/post/profile-post-item";
import type {
  BccApiError,
  CreateProfilePostResponse,
  FeedResponse,
  ProfilePostsResponse,
} from "@/lib/api/types";

export const PROFILE_POSTS_QUERY_KEY_ROOT = ["users", "profile-posts"] as const;

export interface ProfilePostsPage extends FeedResponse, Pick<
  ProfilePostsResponse,
  "posting_enabled" | "owner_allows" | "max_length" | "permissions"
> {
  /** The feed id of the post the bell led to. It is this page's first item. Null: there is none to show. */
  linked_id: string | null;
}

export function profilePostsQueryKey(handle: string, post: number | null) {
  return [...PROFILE_POSTS_QUERY_KEY_ROOT, handle, post] as const;
}

/** The server's page as the lists keep it. Only the first page shows the linked post. */
function asPage(response: ProfilePostsResponse, handle: string, isFirst: boolean): ProfilePostsPage {
  const linked = isFirst ? response.linked_post : null;
  const posts = linked === null ? response.items : [linked, ...response.items];
  const { next_cursor } = response.pagination;
  return {
    items: posts.map((post) => profilePostAsFeedItem(post, handle)),
    pagination: { next_cursor, has_more: next_cursor !== null },
    linked_id: linked?.feed_id ?? null,
    posting_enabled: response.posting_enabled,
    owner_allows: response.owner_allows,
    max_length: response.max_length,
    permissions: response.permissions,
  };
}

/** `post`: the one a bell leads to, which then comes first. */
export function useProfilePosts(handle: string, post: number | null) {
  return useInfiniteQuery<
    ProfilePostsPage,
    BccApiError,
    InfiniteData<ProfilePostsPage>,
    QueryKey,
    string | null
  >({
    queryKey: profilePostsQueryKey(handle, post),
    initialPageParam: null,
    queryFn: async ({ pageParam, signal }) =>
      asPage(await getProfilePosts(handle, { cursor: pageParam, post }, signal), handle, pageParam === null),
    getNextPageParam: (lastPage) => lastPage.pagination.next_cursor ?? undefined,
    retry: retryUnlessProfilePrivate,
    enabled: handle !== "",
    staleTime: 30_000,
  });
}

interface NewProfilePost {
  handle: string;
  body: string;
}

/**
 * The list is read again after every answer, a refusal too: the third post of
 * the day ends the writing, and a post whose answer got lost may be there.
 */
export function useCreateProfilePostMutation(
  options: Pick<
    UseMutationOptions<CreateProfilePostResponse, BccApiError, NewProfilePost>,
    "onSuccess" | "onError"
  > = {},
) {
  const queryClient = useQueryClient();
  return useMutation<CreateProfilePostResponse, BccApiError, NewProfilePost>({
    mutationFn: ({ handle, body }) => createProfilePost(handle, body),
    ...options,
    onSettled: (_data, _error, { handle }) => {
      void queryClient.invalidateQueries({ queryKey: [...PROFILE_POSTS_QUERY_KEY_ROOT, handle] });
    },
  });
}
