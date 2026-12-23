"use client";

/**
 * useMessageDraft — the text of a message that hasn't been sent, kept while
 * the member looks at another page.
 *
 * In memory only, in the query cache: a private message is never stored on
 * the device, and signing out clears the cache, this text included. Kept
 * per viewer; while the viewer isn't known, nothing is kept.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

const MESSAGE_DRAFT_KEY_ROOT = "message-draft";

/** `about` names the conversation or the person the message is for. */
export function useMessageDraft(viewerId: number | null, about: string) {
  const queryClient = useQueryClient();
  const key = [MESSAGE_DRAFT_KEY_ROOT, viewerId, about] as const;

  const [text, setText] = useState(() =>
    viewerId === null ? "" : (queryClient.getQueryData<string>(key) ?? ""),
  );

  const update = (next: string) => {
    setText(next);
    if (viewerId === null) return;
    // Kept until sign-out or a reload; unused entries normally go after
    // two minutes.
    queryClient.setQueryDefaults([MESSAGE_DRAFT_KEY_ROOT], { gcTime: Infinity });
    queryClient.setQueryData(key, next);
  };

  return [text, update] as const;
}
