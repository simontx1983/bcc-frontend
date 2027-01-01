"use client";

/**
 * useDisputes — React Query hooks for the dispute system (open
 * community voting — Rank Phase 6).
 *
 * Two flows:
 *
 *   OPEN
 *     - useDisputableVotes(pageId)  — picker data for the OpenDisputeModal
 *     - useOpenDispute()            — POST /disputes mutation
 *     - useMyDisputes()             — the reporter's filed-case list
 *
 *   COMMUNITY VOTE
 *     - useDisputeRoom()            — disputes to vote on, and ended votes
 *     - useDisputeVote(id)          — one dispute: its text and the viewer's vote
 *     - useCastDisputeVote()        — POST /disputes/:id/vote (cast/change)
 *     - useWithdrawDisputeVote()    — DELETE /disputes/:id/vote
 *
 * The ballot mutations invalidate the dispute room and prime the
 * per-dispute vote cache themselves (the server returns the fresh
 * viewer state); additional side effects stay caller-owned via the
 * standard mutation options. The filed-case list isn't touched: whoever
 * filed a dispute can't vote on it. DISPUTES_QUERY_KEY_ROOT is
 * exported for the OpenDisputeModal's post-file invalidation; the
 * other roots are module-local because this module owns all their
 * invalidation.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
  type UseMutationOptions,
} from "@tanstack/react-query";

import {
  DISPUTABLE_VOTES_PER_PAGE,
  castDisputeVote,
  getDisputableVotes,
  getDisputeRoom,
  getDisputeVote,
  getMyDisputes,
  openDispute,
  withdrawDisputeVote,
} from "@/lib/api/disputes-endpoints";
import {
  BccApiError,
  type CastDisputeVoteRequest,
  type DisputableVote,
  type Dispute,
  type DisputeRoomResponse,
  type DisputeVoteChoice,
  type DisputeVoteViewerState,
  type OpenDisputeRequest,
  type OpenDisputeResponse,
} from "@/lib/api/types";

/** Every read about disputes. */
export const DISPUTES_QUERY_KEY_ROOT = ["disputes"] as const;
const DISPUTABLE_VOTES_QUERY_KEY_ROOT = ["disputes", "votes"] as const;
const MY_DISPUTES_QUERY_KEY_ROOT = ["disputes", "mine"] as const;
const DISPUTE_ROOM_QUERY_KEY_ROOT = ["disputes", "open"] as const;
const DISPUTE_VOTE_QUERY_KEY_ROOT = ["disputes", "vote"] as const;

/**
 * GET /bcc/v1/disputes/votes/:page_id — feeds the OpenDisputeModal's
 * vote picker. Owner-only on the server. Caller MUST gate the query
 * on viewer-owns-page (pass enabled=false otherwise) — the server will
 * 403 a non-owner request and React Query would surface the error
 * as a noisy console message.
 *
 * Stable for 60s — votes don't change often, and the picker is a
 * short-lived modal surface. By page number, so a vote can slip from one page
 * to the next while the picker is open: show the rows through dedupeById.
 */
export function useDisputableVotes(
  pageId: number,
  options: { enabled?: boolean } = {},
) {
  const enabled = (options.enabled ?? true) && pageId > 0;
  return useInfiniteQuery<DisputableVote[], BccApiError, InfiniteData<DisputableVote[]>, QueryKey, number>({
    queryKey: [...DISPUTABLE_VOTES_QUERY_KEY_ROOT, pageId],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => getDisputableVotes(pageId, pageParam, signal),
    getNextPageParam: (lastPage, _pages, page) =>
      lastPage.length >= DISPUTABLE_VOTES_PER_PAGE ? page + 1 : undefined,
    enabled,
    staleTime: 60_000,
  });
}

/**
 * POST /bcc/v1/disputes — file a dispute. Caller drives invalidation +
 * the notice (DISPUTES_QUERY_KEY_ROOT, plus the user's profile
 * USER_DISPUTES_QUERY_KEY_ROOT).
 */
export function useOpenDispute(
  options: Omit<
    UseMutationOptions<OpenDisputeResponse, BccApiError, OpenDisputeRequest>,
    "mutationFn"
  > = {},
) {
  return useMutation<OpenDisputeResponse, BccApiError, OpenDisputeRequest>({
    mutationFn: (request) => openDispute(request),
    ...options,
  });
}

/**
 * GET /bcc/v1/disputes/mine — disputes the viewer filed as a page owner.
 * C10: rows never carry tallies; a reviewing row is status-only (it says
 * whether it waits for staff) and the closed tally lives on the per-dispute
 * vote state.
 *
 * Stable for 30s. Resolution events (poll close / staff decision) will
 * lag by up to 30s on this view.
 */
export function useMyDisputes(options: { enabled?: boolean } = {}) {
  return useQuery<Dispute[], BccApiError>({
    queryKey: [...MY_DISPUTES_QUERY_KEY_ROOT],
    queryFn: ({ signal }) => getMyDisputes(signal),
    enabled: options.enabled ?? true,
    staleTime: 30_000,
  });
}

/**
 * GET /bcc/v1/disputes/open — the dispute room, by cursor. A page can come
 * back empty while there are more, so go by `hasNextPage`, never by the rows.
 */
export function useDisputeRoom() {
  return useInfiniteQuery<
    DisputeRoomResponse,
    BccApiError,
    InfiniteData<DisputeRoomResponse>,
    QueryKey,
    string | null
  >({
    queryKey: [...DISPUTE_ROOM_QUERY_KEY_ROOT],
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) => getDisputeRoom(pageParam, signal),
    getNextPageParam: ({ pagination }) =>
      pagination.has_more ? (pagination.next_cursor ?? undefined) : undefined,
    staleTime: 30_000,
  });
}

/**
 * GET /bcc/v1/disputes/:id/vote — one dispute: its text, the viewer's own
 * vote, and the result once there is one.
 *
 * Stable for 15s — the state is per-viewer and cheap, but mutations
 * prime the cache directly so a short window is enough.
 */
export function useDisputeVote(
  disputeId: number,
  options: { enabled?: boolean } = {},
) {
  const enabled = (options.enabled ?? true) && disputeId > 0;
  return useQuery<DisputeVoteViewerState, BccApiError>({
    queryKey: [...DISPUTE_VOTE_QUERY_KEY_ROOT, disputeId],
    queryFn: ({ signal }) => getDisputeVote(disputeId, signal),
    enabled,
    staleTime: 15_000,
  });
}

/** Made here, never sent by the server: nobody can say whether the vote was stored. */
export const VOTE_UNCLEAR = "bcc_vote_unclear";

/**
 * A server error or a lost connection doesn't say whether the vote was
 * stored. Read it before reporting a failure: when it is what the member
 * asked for (null = taken back), that is the answer. When that read fails
 * too, the error is VOTE_UNCLEAR.
 */
async function voteOrRead(
  disputeId: number,
  wanted: DisputeVoteChoice | null,
  send: () => Promise<DisputeVoteViewerState>,
): Promise<DisputeVoteViewerState> {
  try {
    return await send();
  } catch (err) {
    if (err instanceof BccApiError && err.status > 0 && err.status < 500) throw err;
    const now = await getDisputeVote(disputeId).catch(() => {
      throw new BccApiError(VOTE_UNCLEAR, "The vote and the read after it both failed", 0, null);
    });
    if (now.viewer.my_choice === wanted) return now;
    throw err;
  }
}

type BallotVariables = { disputeId: number; request: CastDisputeVoteRequest };

async function storeVote(queryClient: QueryClient, disputeId: number, state: DisputeVoteViewerState): Promise<void> {
  const queryKey = [...DISPUTE_VOTE_QUERY_KEY_ROOT, disputeId];
  // A read that began before the vote was stored would put the old state back.
  await queryClient.cancelQueries({ queryKey, exact: true });
  queryClient.setQueryData(queryKey, state);
  void queryClient.invalidateQueries({ queryKey: DISPUTE_ROOM_QUERY_KEY_ROOT });
}

/**
 * Refusals that mean the page shows an old state: the vote ended, or it was
 * cast, changed or taken back in another tab. Read the dispute again.
 */
const OUT_OF_DATE: ReadonlySet<string> = new Set([
  "bcc_dispute_vote_closed",
  "bcc_dispute_vote_cooldown",
  "bcc_dispute_vote_forbidden",
  "bcc_dispute_vote_not_found",
  "bcc_dispute_vote_recast_exhausted",
]);

function readAgainIfOutOfDate(queryClient: QueryClient, disputeId: number, err: unknown): void {
  if (err instanceof BccApiError && OUT_OF_DATE.has(err.code)) {
    void queryClient.invalidateQueries({ queryKey: [...DISPUTE_VOTE_QUERY_KEY_ROOT, disputeId] });
    void queryClient.invalidateQueries({ queryKey: DISPUTE_ROOM_QUERY_KEY_ROOT });
  }
}

/**
 * POST /bcc/v1/disputes/:id/vote — cast, or change the active ballot.
 *
 * Built-in cache upkeep:
 *   - primes the per-dispute vote cache with the returned viewer state
 *   - invalidates the dispute room
 *   - reads the dispute again after a refusal that says the page is out of date
 * Caller-supplied onSuccess/onError run after the built-ins.
 */
export function useCastDisputeVote(
  options: Omit<
    UseMutationOptions<DisputeVoteViewerState, BccApiError, BallotVariables>,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient();
  return useMutation<DisputeVoteViewerState, BccApiError, BallotVariables>({
    mutationFn: ({ disputeId, request }) =>
      voteOrRead(disputeId, request.choice, () => castDisputeVote(disputeId, request)),
    ...options,
    onSuccess: async (state, variables, onMutateResult, context) => {
      await storeVote(queryClient, variables.disputeId, state);
      options.onSuccess?.(state, variables, onMutateResult, context);
    },
    onError: (err, variables, onMutateResult, context) => {
      readAgainIfOutOfDate(queryClient, variables.disputeId, err);
      options.onError?.(err, variables, onMutateResult, context);
    },
  });
}

/**
 * DELETE /bcc/v1/disputes/:id/vote — withdraw the active ballot, from 24h
 * after the last action on it. Voting again is possible at once and uses one
 * of the two changes. Same built-in cache upkeep as useCastDisputeVote.
 */
export function useWithdrawDisputeVote(
  options: Omit<
    UseMutationOptions<
      DisputeVoteViewerState,
      BccApiError,
      { disputeId: number }
    >,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient();
  return useMutation<
    DisputeVoteViewerState,
    BccApiError,
    { disputeId: number }
  >({
    mutationFn: ({ disputeId }) => voteOrRead(disputeId, null, () => withdrawDisputeVote(disputeId)),
    ...options,
    onSuccess: async (state, variables, onMutateResult, context) => {
      await storeVote(queryClient, variables.disputeId, state);
      options.onSuccess?.(state, variables, onMutateResult, context);
    },
    onError: (err, variables, onMutateResult, context) => {
      readAgainIfOutOfDate(queryClient, variables.disputeId, err);
      options.onError?.(err, variables, onMutateResult, context);
    },
  });
}
