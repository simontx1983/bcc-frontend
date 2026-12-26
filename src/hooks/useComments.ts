"use client";

/**
 * useComments / useCreateCommentMutation / useDeleteCommentMutation
 * — cursor-paginated comments + write hooks for §4.13.
 *
 * Cache strategy (mirrors useFeed for the list, useReactions for the
 * mutations):
 *   - List uses `useInfiniteQuery` keyed by ["comments", feedId].
 *   - Create optimistically prepends to the first page; on success,
 *     replaces the optimistic row with the server's canonical Comment
 *     view-model (which carries the real act-id and avatar URL).
 *   - Delete optimistically removes the matching row from every
 *     cached page; on success the server response confirms; on error
 *     the snapshot is restored.
 *   - A list that has nothing to show yet has no row to patch. Its loading
 *     goes on, and once the server has answered it is read once more: what
 *     it was loading may be from before the change.
 *
 * A create that ended without an answer may still have arrived. The list is
 * asked first (`findSentComment`), so that nobody sends a comment twice.
 *
 * The list isn't auto-invalidated on the parent FeedItem's
 * `comment_count` — that field on the FeedItem is a count badge, not
 * a list. The parent feed query gets a separate refetch trigger via
 * `setQueryData` to bump the count optimistically; full reconciliation
 * happens on the next feed refetch.
 *
 * Anonymous viewers can list comments on non-gated posts; create + delete
 * fail at the server (`bcc_unauthorized`).
 */

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type Query,
  type QueryKey,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import {
  createComment,
  deleteComment,
  listComments,
  type DeleteCommentParams,
} from "@/lib/api/comment-endpoints";
import { undoForThisViewer, type UndoContext } from "@/hooks/undoForThisViewer";
import { FEED_PAGE_ROOTS, updateFeedItemInLists } from "@/hooks/useFeedCache";
import { StaleViewerError } from "@/lib/api/client";
import {
  BccApiError,
  type Comment,
  type CommentSort,
  type CommentsResponse,
  type CreateCommentRequest,
  type CreateCommentResponse,
  type DeleteCommentResponse,
} from "@/lib/api/types";
import { currentViewerEpoch, isStaleEpoch } from "@/lib/auth/session-boundary";

const PAGE_SIZE = 20;

const DEFAULT_SORT: CommentSort = "relevant";

/**
 * Prefix key — keyed by feed_id so each post's drawer has its own cache.
 * Each sort caches independently under `[...prefix, sort]` (see
 * `commentsListQueryKey`); the write mutations patch across every cached
 * sort variant by matching this prefix, so a new/deleted/stoked comment
 * stays consistent whichever tab the viewer switches to.
 */
export function commentsQueryKey(feedId: string): QueryKey {
  return ["comments", feedId];
}

/** Exact list key for one sort — the dimension that makes each tab its own cache. */
export function commentsListQueryKey(feedId: string, sort: CommentSort): QueryKey {
  return ["comments", feedId, sort];
}

export function useComments(
  feedId: string,
  options: { enabled?: boolean; sort?: CommentSort } = {},
) {
  const enabled = options.enabled ?? true;
  const sort = options.sort ?? DEFAULT_SORT;
  return useInfiniteQuery<
    CommentsResponse,
    BccApiError,
    InfiniteData<CommentsResponse>,
    QueryKey,
    string | null
  >({
    queryKey: commentsListQueryKey(feedId, sort),
    enabled: enabled && feedId !== "",
    initialPageParam: null,
    // The signal aborts a page still loading when nothing waits for it any
    // more (the drawer closed, or the sort changed).
    queryFn: ({ pageParam, signal }) =>
      listComments(
        {
          feedId,
          cursor: pageParam ?? undefined,
          limit: PAGE_SIZE,
          sort,
        },
        signal,
      ),
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    staleTime: 30_000,
    // Keep the current tab's rows on screen while a newly-selected sort
    // loads, so switching Relevant/Top/New doesn't flash the skeleton.
    placeholderData: keepPreviousData,
  });
}

/**
 * Snapshot of every cached sort variant for one feed's comments (each
 * `[queryKey, data]` pair from `getQueriesData`), captured for rollback.
 */
export type CommentsSnapshot = Array<[QueryKey, InfiniteData<CommentsResponse> | undefined]>;

export function restoreCommentsSnapshot(
  queryClient: QueryClient,
  snapshot: CommentsSnapshot,
): void {
  for (const [key, data] of snapshot) {
    queryClient.setQueryData(key, data);
  }
}

/**
 * Stops the loading of the lists that will be patched, so that an answer from
 * before the change can't undo it. Returns the ones with nothing to show yet:
 * stopped, they would stay empty, because nothing starts them again.
 */
async function pauseCommentLists(queryClient: QueryClient, key: QueryKey): Promise<Query[]> {
  const isEmpty = (query: Query) => query.state.data === undefined;
  await queryClient.cancelQueries({ queryKey: key, predicate: (query) => !isEmpty(query) });
  return queryClient.getQueryCache().findAll({ queryKey: key, predicate: isEmpty });
}

/** Reads those lists again, after what they were still loading. */
function readAgain(queryClient: QueryClient, lists: Query[] | undefined): void {
  for (const { promise, queryKey } of lists ?? []) {
    void Promise.resolve(promise)
      .catch(() => undefined)
      .then(() => queryClient.invalidateQueries({ queryKey, exact: true }));
  }
}

/** One try to send a comment: when, and which comments were known before it. */
export interface SendAttempt {
  at: number;
  known: string[];
}

/** The comment may have arrived or not: nobody answered, and it isn't in the list. */
export class UnclearSendError extends Error {
  constructor(readonly attempt: SendAttempt, cause: unknown) {
    super("The comment got no answer.", { cause });
  }
}

/**
 * A refusal is an answer. A server error can come after the comment was
 * stored. The API client's own refusal concerns another member: nothing to ask.
 */
const isAnswer = (err: unknown): boolean =>
  err instanceof StaleViewerError ||
  (err instanceof BccApiError && err.status >= 400 && err.status < 500);

/** The clocks of the device and the server can differ. */
const SENT_AROUND_MS = 60 * 60 * 1000;
/** The server escapes or drops some of these characters. */
const comparable = (text: string) => text.replace(/&(amp|lt|gt|quot|#0?39);|[&<>"'\s]/g, "");

/** The comment of that try, if the server has it after all. */
export async function findSentComment(
  viewerId: string | undefined,
  sent: Pick<CreateCommentRequest, "feed_id" | "body" | "parent_id" | "media">,
  attempt: SendAttempt,
): Promise<Comment | undefined> {
  const { items } = await listComments({ feedId: sent.feed_id, limit: PAGE_SIZE, sort: "new" });
  // `attempt` stays the first one; a later try of the same text counts too.
  const inTime = (postedAt: number) => postedAt > attempt.at - SENT_AROUND_MS && postedAt < Date.now() + SENT_AROUND_MS;
  return items.find(
    (item) =>
      String(item.author.id) === viewerId &&
      !attempt.known.includes(item.id) &&
      inTime(Date.parse(item.posted_at)) &&
      comparable(item.body) === comparable(sent.body) &&
      (item.parent_id ?? null) === (sent.parent_id ?? null) &&
      item.media?.kind === sent.media?.kind,
  );
}

/** `earlier`: the same comment was tried before, and that got no answer. */
export type SendCommentRequest = CreateCommentRequest & { earlier?: SendAttempt };

interface CreateMutationContext extends UndoContext {
  /** Lists that had nothing to show when the comment was sent. */
  emptyLists: Query[];
  /** Optimistic comment id we inserted; used to replace on success. */
  optimisticId: string;
}

export function useCreateCommentMutation(
  options: Omit<
    UseMutationOptions<CreateCommentResponse, Error, SendCommentRequest, CreateMutationContext>,
    "mutationFn"
  > = {}
) {
  const queryClient = useQueryClient();
  const viewerId = useSession().data?.user?.id;

  return useMutation<CreateCommentResponse, Error, SendCommentRequest, CreateMutationContext>({
    mutationFn: async ({ earlier, ...req }) => {
      const epoch = currentViewerEpoch();
      const lists = queryClient.getQueriesData<InfiniteData<CommentsResponse>>({ queryKey: commentsQueryKey(req.feed_id) });
      const attempt = earlier ?? {
        at: Date.now(),
        known: lists.flatMap(([, data]) => data?.pages.flatMap((page) => page.items.map((item) => item.id)) ?? []),
      };
      const find = () => findSentComment(viewerId, req, attempt).catch(() => undefined);
      const before = earlier === undefined ? undefined : await find();
      if (before !== undefined) return { comment: before };
      // A comment is sent only for the member who wrote it.
      if (isStaleEpoch(epoch)) throw new StaleViewerError(`feed/${req.feed_id}/comments`);
      try {
        return await createComment(req);
      } catch (err) {
        if (isAnswer(err)) throw err;
        const arrived = await find();
        if (arrived !== undefined) return { comment: arrived };
        throw new UnclearSendError(attempt, err);
      }
    },
    // Caller options first, the hook's own callbacks after: each one does
    // its cache work and then forwards to the caller's (house pattern, see
    // useCreatePostMutation). Spreading `options` last let a caller's
    // onSuccess/onError silently replace the rollback + reconcile.
    ...options,

    onMutate: async (req, mutationContext) => {
      // Prefix key → patch every cached sort variant at once.
      const key = commentsQueryKey(req.feed_id);
      const emptyLists = await pauseCommentLists(queryClient, key);

      const prevData = queryClient.getQueriesData<InfiniteData<CommentsResponse>>({ queryKey: key });
      const optimisticId = `comment_optimistic_${Date.now()}`;

      const optimistic: Comment = {
        id:         optimisticId,
        comment_id: optimisticId,
        feed_id:    req.feed_id,
        author: {
          // Filled out by the server response; on failure the row is
          // rolled back so this stub never reaches stable cache.
          id: 0,
          handle: "",
          display_name: "You",
          avatar_url: "",
          reputation_tier: "neutral",
          reputation_tier_label: "Neutral",
        },
        body:      req.body,
        // §3.3.12 — server hydrates `mentions[]` on the real response
        // so the optimistic row's empty overlay is replaced before
        // the user sees a re-render. Empty here is a safe placeholder
        // (renders as plain text; Refresh / refetch lands the real
        // overlay within ~200ms via the onSuccess invalidation).
        mentions:  [],
        posted_at: new Date().toISOString(),
        permissions: { can_delete: { allowed: true, unlock_hint: null } },
        // §3.5 optimistic attachment — the composer passes the media it
        // already resolved (uploaded photo URL / picked gif URL) so the
        // image paints instantly; the server row replaces it onSuccess.
        ...(req.media !== undefined ? { media: req.media } : {}),
        // §3.5 threading — a reply carries its parent so the tree builder
        // nests it under the parent immediately; the parent's reply_count
        // is bumped below so the "Follow the thread" control updates too.
        ...(req.parent_id !== undefined ? { parent_id: req.parent_id } : {}),
      };

      // Prepend to the first page of every cached sort, and — for a reply —
      // bump the parent row's reply_count wherever it's cached. For
      // top/relevant this shows the fresh (zero-stoke) comment above its
      // eventual sorted slot; the next refetch reconciles the order. New is
      // exact. The tree builder (lib/comments/thread.ts) nests the reply
      // under its parent from the flat list regardless of page position.
      queryClient.setQueriesData<InfiniteData<CommentsResponse>>({ queryKey: key }, (oldData) => {
        if (oldData === undefined) return oldData;
        const parentId = req.parent_id;
        const bumpReplyCount = (item: Comment): Comment =>
          parentId !== undefined && item.id === parentId
            ? { ...item, reply_count: (item.reply_count ?? 0) + 1 }
            : item;
        const [firstPage, ...rest] = oldData.pages;
        if (firstPage === undefined) return oldData;
        return {
          ...oldData,
          pages: [
            { ...firstPage, items: [optimistic, ...firstPage.items.map(bumpReplyCount)] },
            ...rest.map((page) => ({ ...page, items: page.items.map(bumpReplyCount) })),
          ],
        };
      });

      bumpFeedCommentCount(queryClient, req.feed_id, +1);
      const undo = undoForThisViewer(() => {
        restoreCommentsSnapshot(queryClient, prevData);
        bumpFeedCommentCount(queryClient, req.feed_id, -1);
      });
      const userContext = (await options.onMutate?.(req, mutationContext)) ?? {};
      return { emptyLists, undo, optimisticId, ...userContext };
    },

    onError: (...args) => {
      args[2]?.undo();
      return options.onError?.(...args);
    },

    onSuccess: (...args) => {
      const [response, req, context] = args;
      const key = commentsQueryKey(req.feed_id);
      const optimisticId = context?.optimisticId;
      queryClient.setQueriesData<InfiniteData<CommentsResponse>>({ queryKey: key }, (oldData) => {
        if (oldData === undefined) return oldData;
        const has = (id: string | undefined) => oldData.pages.some((page) => page.items.some((item) => item.id === id));
        // An earlier try had arrived, and the list was read since: the comment
        // and its place in the parent's count are there already.
        if (has(response.comment.id) && has(optimisticId)) {
          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              items: page.items
                .filter((item) => item.id !== optimisticId)
                .map((item) =>
                  item.id === req.parent_id ? { ...item, reply_count: Math.max(0, (item.reply_count ?? 0) - 1) } : item,
                ),
            })),
          };
        }
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            items: page.items.map((item) =>
              item.id === optimisticId ? response.comment : item
            ),
          })),
        };
      });
      readAgain(queryClient, context?.emptyLists);
      return options.onSuccess?.(...args);
    },
  });
}

interface DeleteMutationContext extends UndoContext {
  /** Lists that had nothing to show when the delete was sent. */
  emptyLists: Query[];
}

export function useDeleteCommentMutation(
  options: Omit<
    UseMutationOptions<DeleteCommentResponse, BccApiError, DeleteCommentParams, DeleteMutationContext>,
    "mutationFn"
  > = {}
) {
  const queryClient = useQueryClient();

  return useMutation<DeleteCommentResponse, BccApiError, DeleteCommentParams, DeleteMutationContext>({
    mutationFn: (params) => deleteComment(params),
    // Caller options first; the hook's callbacks below forward to them.
    ...options,

    onMutate: async (params, mutationContext) => {
      const key = commentsQueryKey(params.feedId);
      const emptyLists = await pauseCommentLists(queryClient, key);

      const prevData = queryClient.getQueriesData<InfiniteData<CommentsResponse>>({ queryKey: key });
      queryClient.setQueriesData<InfiniteData<CommentsResponse>>({ queryKey: key }, (oldData) => {
        if (oldData === undefined) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) => ({
            ...page,
            items: page.items.filter((item) => item.id !== params.commentId),
          })),
        };
      });

      bumpFeedCommentCount(queryClient, params.feedId, -1);
      const undo = undoForThisViewer(() => {
        restoreCommentsSnapshot(queryClient, prevData);
        bumpFeedCommentCount(queryClient, params.feedId, +1);
      });
      const userContext = (await options.onMutate?.(params, mutationContext)) ?? {};
      return { emptyLists, undo, ...userContext };
    },

    onSuccess: (...args) => {
      readAgain(queryClient, args[2]?.emptyLists);
      return options.onSuccess?.(...args);
    },

    onError: (...args) => {
      args[2]?.undo();
      return options.onError?.(...args);
    },
  });
}

// ─────────────────────────────────────────────────────────────────────
// Feed comment-count optimistic patch
//
// When a comment is added/removed the parent FeedItem's
// `comment_count` should reflect the change immediately. We walk every list
// the post can be in (`FEED_PAGE_ROOTS`) and patch the matching item in
// place, through the same guarded walker as Stoke's `patchFeedItem`
// (useFeedCache) — the count is one field on `FeedItem`. Naming
// `["feed","hot"]` as well would count the comment twice in the Hot feed.
// ─────────────────────────────────────────────────────────────────────

import type { FeedItem } from "@/lib/api/types";
import type { QueryClient } from "@tanstack/react-query";

function bumpFeedCommentCount(
  queryClient: QueryClient,
  feedId: string,
  delta: number
): void {
  updateFeedItemInLists(
    queryClient,
    FEED_PAGE_ROOTS,
    feedId,
    (item: FeedItem): FeedItem => ({
      ...item,
      comment_count: Math.max(0, (item.comment_count ?? 0) + delta),
    })
  );
}
