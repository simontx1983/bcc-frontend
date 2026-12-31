"use client";

/**
 * useMentionSearch — debounced @-mention autocomplete query.
 *
 * Backed by GET /users/mention-search (api-contract-v1.md §3.3.12 +
 * §4.4). Server-side privacy filters (PeepSoUserSearch) are inherited
 * for free; the hook just owns the keystroke debounce + React Query
 * cache.
 *
 * V1d posture (per §3.3.12 deferred):
 *   - Empty/whitespace query → no fetch, empty result list. The picker
 *     does not surface "recent contacts" candidates pre-typing.
 *   - 300ms debounce window — same shape as `useGiphySearch`. Tight
 *     enough to feel responsive, loose enough that a 4-char prefix
 *     burst hits the server once at the end.
 *   - 8-row hard cap mirrors the server (`MENTION_SEARCH_MAX_LIMIT`).
 *
 * Returns `{data, isLoading, isError, isCurrent}`. While somebody types on,
 * `data` still answers the text from before the pause; `isCurrent` says
 * whether it belongs to the text typed now.
 * Consumers (MentionPopover) render inline loading/error states.
 */

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { searchMentions } from "@/lib/api/mentions-endpoints";
import type { MentionSearchCandidate } from "@/lib/api/types";

const SEARCH_DEBOUNCE_MS = 300;
const RESULT_LIMIT       = 8;

interface UseMentionSearchOptions {
  query: string;
  /** When false the hook idles. Used to defer fetching until the picker is open. */
  enabled: boolean;
}

export function useMentionSearch({ query, enabled }: UseMentionSearchOptions) {
  const [debouncedQuery, setDebouncedQuery] = useState(query);

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [query]);

  const trimmed = debouncedQuery.trim();
  const isReady = enabled && trimmed !== "";

  const search = useQuery<MentionSearchCandidate[], Error>({
    queryKey: ["mentions", "search", trimmed],
    enabled: isReady,
    // The signal aborts a term's request once the next term replaces it.
    queryFn: async ({ signal }) => {
      const response = await searchMentions(trimmed, RESULT_LIMIT, signal);
      return response.items;
    },
    staleTime: 10_000,
    // Retries follow the app default (`retryTransientRead`): once, and only
    // when a second try can pass.
  });

  return {
    data: search.data,
    isLoading: search.isLoading,
    isError: search.isError,
    isCurrent: trimmed === query.trim(),
  };
}
