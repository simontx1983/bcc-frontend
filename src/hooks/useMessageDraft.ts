"use client";

/**
 * useMessageDraft — the text of a message that hasn't been sent, kept while
 * the member looks at another page.
 *
 * Text belongs to the conversation or person it will be sent to, never to
 * the page or link it was typed on. While nobody is chosen it is only in the
 * box and nothing is kept. When another recipient is chosen, the text in the
 * box goes along, and the first one no longer has it.
 *
 * It also remembers a text whose sending failed (`notSent`): somebody who
 * left the page didn't see the error, and finds only the text.
 *
 * In memory only, in the query cache: a private message is never stored on
 * the device, and signing out clears the cache, this text included. Kept
 * per viewer; while the viewer isn't known, nothing is kept.
 */

import { notifyManager, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const MESSAGE_DRAFT_KEY_ROOT = "message-draft";
/** The third part of the key: the text itself, or the one that failed. */
type Kept = "text" | "failed";

/** `recipient` names the conversation or person, or is null while there is none. */
export function useMessageDraft(viewerId: number | null, recipient: string | null) {
  const queryClient = useQueryClient();
  const keyOf = (to: string, kept: Kept) => [MESSAGE_DRAFT_KEY_ROOT, viewerId, to, kept] as const;

  const read = (to: string | null, kept: Kept = "text") =>
    viewerId === null || to === null ? undefined : queryClient.getQueryData<string>(keyOf(to, kept));
  const keep = (to: string | null, next: string, kept: Kept = "text") => {
    if (viewerId === null || to === null) return;
    // Kept until sign-out or a reload; unused entries normally go after
    // two minutes.
    queryClient.setQueryDefaults([MESSAGE_DRAFT_KEY_ROOT], { gcTime: Infinity });
    queryClient.setQueryData(keyOf(to, kept), next);
  };

  const subscribe = useCallback(
    (changed: () => void) => queryClient.getQueryCache().subscribe(notifyManager.batchCalls(changed)),
    [queryClient],
  );
  const kept = useSyncExternalStore(subscribe, () => read(recipient) ?? "", () => "");
  const failed = useSyncExternalStore(subscribe, () => read(recipient, "failed") ?? "", () => "");
  const [text, setBox] = useState(kept);
  // An empty box takes what is kept for this recipient: on opening, after
  // choosing one, and when a send from an earlier visit failed.
  if (text === "" && kept !== "") setBox(kept);

  const shownRef = useRef(recipient);
  const ownerRef = useRef(recipient);
  useEffect(() => {
    if (recipient === shownRef.current) return;
    shownRef.current = recipient;
    if (recipient === null) return;
    if (ownerRef.current !== recipient) keep(ownerRef.current, "");
    ownerRef.current = recipient;
    keep(recipient, text);
  });

  return {
    text,
    /** The text in the box is the one that couldn't be sent, unchanged. */
    notSent: text !== "" && text === failed,
    setText: (next: string) => {
      keep(recipient, next);
      setBox(next);
    },
    /**
     * Call when a send starts: from then on the text isn't "unsent", also
     * when the member leaves and comes back before the answer. Returns what
     * to call when the send fails. That puts the text back, unless something
     * newer was written or the member has signed out.
     */
    take: () => {
      keep(recipient, "");
      keep(recipient, "", "failed");
      return () => {
        if (read(recipient) !== "") return;
        keep(recipient, text, "failed");
        keep(recipient, text);
      };
    },
    /** After a send that worked. Only this box: a newer text may be kept by now. */
    clearBox: () => setBox(""),
  };
}
