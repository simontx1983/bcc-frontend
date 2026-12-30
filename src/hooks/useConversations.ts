"use client";

/**
 * useConversations — paginated read of /me/conversations (§4.19).
 *
 * Fixed offset pagination matches the inbox UX (Prev/Next chips); not
 * an infinite list. `staleTime` keeps tab-switches snappy without
 * burning a refetch on every focus. The inbox has no timer of its own: it
 * is read again after sending, when the message badge changes
 * (`BadgesProvider`) and when an unread conversation has been read (below).
 */

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { listConversations } from "@/lib/api/messages-endpoints";
import type { BccApiError, ConversationListResponse } from "@/lib/api/types";
import { readOrForget } from "@/lib/messages/refused-read";

const DEFAULT_PER_PAGE = 20;

export const CONVERSATIONS_QUERY_KEY_ROOT = ["conversations"] as const;

/**
 * A conversation has just been read, which marks it read on the server. Its
 * row loses the unread mark at once, and the list is read again the next
 * time it is shown. A row without a mark costs nothing.
 */
export function conversationWasRead(queryClient: QueryClient, id: number): void {
  let hadMark = false;
  queryClient.setQueriesData<ConversationListResponse>({ queryKey: CONVERSATIONS_QUERY_KEY_ROOT }, (list) => {
    // `undefined` leaves the saved list exactly as it is, its age included.
    if (!list?.items.some((row) => row.id === id && row.unread_count > 0)) return undefined;
    hadMark = true;
    return { ...list, items: list.items.map((row) => (row.id === id ? { ...row, unread_count: 0 } : row)) };
  });
  if (hadMark) void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_QUERY_KEY_ROOT });
}

export interface UseConversationsOptions {
  page?: number;
  perPage?: number;
  enabled?: boolean;
}

export function useConversations(options: UseConversationsOptions = {}) {
  const queryClient = useQueryClient();
  const page = options.page ?? 1;
  const perPage = options.perPage ?? DEFAULT_PER_PAGE;
  const enabled = options.enabled ?? true;

  return useQuery<ConversationListResponse, BccApiError>({
    queryKey: [...CONVERSATIONS_QUERY_KEY_ROOT, page, perPage],
    queryFn: ({ signal, queryKey }) =>
      readOrForget(queryClient, queryKey, () => listConversations({ page, perPage }, signal)),
    enabled,
    staleTime: 10_000,
  });
}
