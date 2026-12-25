"use client";

/**
 * Comments that couldn't be sent.
 *
 * The box empties as soon as a comment is sent, and the photo viewer or the
 * post's page may be closed before the answer comes. When sending then fails,
 * what was written is kept here. It goes back into the comment box of its
 * post: at once when there is one on screen, otherwise when the post is
 * opened again, and never over something newer. Without a box on screen a
 * notice says that it failed, one at a time.
 *
 * What was written and not sent is kept the same way when the member leaves
 * by the browser's back button or a link, without a notice.
 *
 * In memory only, in the query cache, like an unsent message
 * (`useMessageDraft`): nothing is stored on the device. Kept per member;
 * signing out clears the cache, and what fails after that is not kept.
 */

import type { Route } from "next";
import Link from "next/link";
import { notifyManager, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useCallback, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";

import { NoticePanel, VIEW_POST_COPY } from "@/components/composer/PostedNotice";
import type { SendAttempt } from "@/hooks/useComments";
import type { GiphySearchResult } from "@/lib/api/types";
import { focusWhatIsLeft } from "@/lib/dom/focus-after-removal";

/** A reply-in-progress target: the composer sends `parent_id` + shows a chip. */
export interface ReplyTarget {
  parentId: string;
  handle: string;
  displayName: string;
}

export interface UploadedPhoto {
  attachment_id: number;
  url: string;
  width: number;
  height: number;
}

export interface UnsentComment {
  id: string;
  feedId: string;
  draft: string;
  photo: UploadedPhoto | null;
  gif: GiphySearchResult | null;
  reply: ReplyTarget | null;
  /** Why it failed, in the words of the box. Empty: it was never sent. */
  reason: string;
  /** The post can't be opened any more. */
  postGone: boolean;
  /** Set when the server gave no answer: it may have the comment after all. */
  unclear: SendAttempt | null;
  /** No notice: the member closed it, or has seen why. The text is kept. */
  dismissed: boolean;
}

const UNSENT_KEY_ROOT = "unsent-comments";
/** The comment boxes on screen, the one opened last at the end. */
const BOXES_KEY = ["comment-boxes"] as const;
type Box = { box: symbol; feedId: string };

const NONE: readonly never[] = [];

let count = 0;
/** Not the time: a lost connection fails several comments at one moment. */
export const nextUnsentId = (): string => `unsent-${++count}`;

/** Kept until sign-out or a reload; unused entries normally go after two minutes. */
function update<T>(queryClient: QueryClient, key: readonly unknown[], change: (all: readonly T[]) => readonly T[]): void {
  queryClient.setQueryDefaults([key[0]], { gcTime: Infinity });
  queryClient.setQueryData<readonly T[]>(key, (all) => change(all ?? NONE));
}

/** What is kept for the signed-in member, and what can be done with it. */
export function useUnsentComments() {
  const queryClient = useQueryClient();
  const viewerId = useSession().data?.user?.id;
  const subscribe = useCallback(
    (changed: () => void) => queryClient.getQueryCache().subscribe(notifyManager.batchCalls(changed)),
    [queryClient],
  );
  const read = <T,>(key: readonly unknown[]) => () => queryClient.getQueryData<readonly T[]>(key) ?? NONE;
  const all = useSyncExternalStore(subscribe, read<UnsentComment>([UNSENT_KEY_ROOT, viewerId]), () => NONE);
  const boxes = useSyncExternalStore(subscribe, read<Box>(BOXES_KEY), () => NONE);

  const actions = useMemo(() => {
    const change = (next: (all: readonly UnsentComment[]) => readonly UnsentComment[]) => {
      if (viewerId !== undefined) update(queryClient, [UNSENT_KEY_ROOT, viewerId], next);
    };
    return {
      keep: (comment: UnsentComment) => change((list) => [...list, comment]),
      drop: (id: string) => change((list) => list.filter((c) => c.id !== id)),
      dismiss: (id: string) => change((list) => list.map((c) => (c.id === id ? { ...c, dismissed: true } : c))),
      /** The thread was withdrawn: whom a reply was for came from it. */
      dropReplies: (feedId: string) =>
        change((list) => list.map((c) => (c.feedId === feedId ? { ...c, reply: null } : c))),
    };
  }, [queryClient, viewerId]);

  return { all, boxes, ...actions };
}

/**
 * For a comment box: the comment that waits for it, the oldest first. With
 * two boxes for one post (the photo viewer over the post's page) the one on
 * top gets it.
 */
export function useUnsentCommentFor(feedId: string) {
  const queryClient = useQueryClient();
  const { all, boxes, keep, drop } = useUnsentComments();
  const [box] = useState(() => Symbol(feedId));

  useLayoutEffect(() => {
    update<Box>(queryClient, BOXES_KEY, (list) => [...list, { box, feedId }]);
    return () => update<Box>(queryClient, BOXES_KEY, (list) => list.filter((b) => b.box !== box));
  }, [queryClient, box, feedId]);

  const onTop = boxes.filter((b) => b.feedId === feedId).pop()?.box === box;
  return { waiting: onTop ? all.find((c) => c.feedId === feedId) ?? null : null, keep, drop };
}

/** Mounted once, in Providers. */
export function UnsentCommentNotice() {
  const { all, boxes, dismiss } = useUnsentComments();
  const shown = all.find((c) => !c.dismissed && !boxes.some((b) => b.feedId === c.feedId));
  const post = shown?.postGone === false ? /^feed_(\d+)$/.exec(shown.feedId)?.[1] : undefined;

  return (
    <>
      {/* Not role="status": it is on every page, empty. */}
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {shown !== undefined && (
          <span key={shown.id}>
            {shown.reason}
            {post !== undefined && ` — ${VIEW_POST_COPY}`}
          </span>
        )}
      </p>
      {shown !== undefined && (
        <NoticePanel
          key={shown.id}
          onDismiss={() => {
            dismiss(shown.id);
            // Its button is gone with it. The next Tab starts at the content.
            requestAnimationFrame(() => focusWhatIsLeft([], document.getElementById("main")));
          }}
        >
          {shown.reason}
          {post !== undefined && (
            <>
              {" — "}
              <Link href={`/post/${post}` as Route} className="text-bcc-accent-text underline-offset-2 hover:underline">
                {VIEW_POST_COPY}
              </Link>
            </>
          )}
        </NoticePanel>
      )}
    </>
  );
}
