"use client";

/**
 * useConversationThread — one open conversation, with its older messages.
 *
 * `useConversation` keeps reading the newest page, and refetches it when
 * something new arrives. This hook adds the older pages the reader asks
 * for, and joins everything into one list (`lib/messages/thread-history`).
 * The older pages live in this component only: a new message costs one
 * request, however far back the reader has gone.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";

import { CONVERSATION_QUERY_KEY_ROOT, useConversation } from "@/hooks/useConversation";
import { getConversation } from "@/lib/api/messages-endpoints";
import type { ConversationThreadResponse } from "@/lib/api/types";
import { blocksChanged } from "@/lib/messages/reader-blocks";
import { forgetRead, isRefusedRead } from "@/lib/messages/refused-read";
import {
  foldEarlier,
  foldLatest,
  readEarlier,
  type ThreadHistory,
} from "@/lib/messages/thread-history";

interface Loaded {
  id: number;
  latest: ConversationThreadResponse;
  history: ThreadHistory;
}

const NOTHING: ThreadHistory = { items: [], hasEarlier: false };

export function useConversationThread(id: number | null, options: { enabled?: boolean } = {}) {
  const query = useConversation(id, options);
  const latest = query.data;

  // Folded in while rendering, not in an effect: an effect would paint the
  // old list once first.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  let current = loaded;
  if (id !== null && latest !== undefined && (loaded?.latest !== latest || loaded.id !== id)) {
    // Older messages read under other blocks go; they can be loaded again.
    const before =
      loaded !== null && loaded.id === id && !blocksChanged(loaded.history.items, loaded.latest, latest)
        ? loaded.history
        : null;
    current = { id, latest, history: foldLatest(before, latest) };
    setLoaded(current);
  }
  // The conversation was taken away (`refused-read`): the older pages too.
  if (latest === undefined && current !== null) {
    current = null;
    setLoaded(null);
  }
  const history = current !== null && current.id === id ? current.history : NOTHING;

  const queryClient = useQueryClient();
  const onScreenRef = useRef(current);
  useLayoutEffect(() => {
    onScreenRef.current = current;
  });

  const earlier = useMutation({
    // Older messages live in this component only, not in the mutation cache.
    gcTime: 0,
    mutationFn: async (from: { id: number; history: ThreadHistory }) => {
      const reads: ConversationThreadResponse[] = [];
      const page = await readEarlier(from.history, async (window) => {
        const read = await getConversation(from.id, window);
        reads.push(read);
        return read;
      });
      const now = onScreenRef.current?.id === from.id ? onScreenRef.current : null;
      // The reader blocked or unblocked somebody meanwhile, here or in
      // another tab. Whichever of the two reads is the older one, they don't
      // go together: have the newest messages read again.
      if (now !== null && reads.some((read) => blocksChanged(read.items, read, now.latest))) {
        void queryClient.invalidateQueries({ queryKey: [...CONVERSATION_QUERY_KEY_ROOT, from.id] });
        throw new Error("The older messages were read under other blocks.");
      }
      // More than a page may have arrived meanwhile, and the list started
      // again from the newest. Then this page has no place in it any more.
      if (foldEarlier(now?.history ?? from.history, page) === null) {
        throw new Error("The older messages no longer reach the ones on screen.");
      }
      return page;
    },
    onSuccess: (page, from) => {
      // Messages may have arrived meanwhile, so join onto what is there now.
      setLoaded((now) => {
        if (now === null || now.id !== from.id) return now;
        const joined = foldEarlier(now.history, page);
        return joined === null ? now : { ...now, history: joined };
      });
    },
    // Refused is about the whole conversation, not about this page of it.
    // Take it away, and let the page's own read say what is the matter.
    onError: async (error, from) => {
      if (!isRefusedRead(error)) return;
      const queryKey = [...CONVERSATION_QUERY_KEY_ROOT, from.id];
      await queryClient.cancelQueries({ queryKey });
      forgetRead(queryClient, queryKey);
      void queryClient.invalidateQueries({ queryKey });
    },
    onSettled: () => {
      loadingRef.current = false;
    },
  });

  // `isPending` is only true from the next render on; two quick presses
  // would both get through.
  const loadingRef = useRef(false);
  const loadEarlier = () => {
    if (id === null || !history.hasEarlier || loadingRef.current) return;
    loadingRef.current = true;
    earlier.mutate({ id, history });
  };

  return {
    query,
    items: history.items,
    hasEarlier: history.hasEarlier,
    loadEarlier,
    isLoadingEarlier: earlier.isPending,
    earlierFailed: earlier.isError,
  };
}
