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

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { useConversation } from "@/hooks/useConversation";
import { getConversation } from "@/lib/api/messages-endpoints";
import type { ConversationThreadResponse } from "@/lib/api/types";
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
    const before = loaded !== null && loaded.id === id ? loaded.history : null;
    current = { id, latest, history: foldLatest(before, latest) };
    setLoaded(current);
  }
  const history = current !== null && current.id === id ? current.history : NOTHING;

  const earlier = useMutation({
    mutationFn: async (from: { id: number; history: ThreadHistory }) => {
      const page = await readEarlier(from.history, (window) => getConversation(from.id, window));
      if (foldEarlier(from.history, page) === null) {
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
