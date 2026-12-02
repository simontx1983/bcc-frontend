/**
 * F-324 — the post view beacon, `POST /bcc/v1/posts/:id/view` (contract §4).
 *
 * Fire-and-forget. The server always answers 204 and owns de-duplication
 * (30 minutes per reader per post, plus daily uniques), so the client sends
 * one beacon per seen post and never branches on the outcome. A lost view
 * must never break a render: nothing here throws, retries or surfaces an
 * error.
 *
 * Not product analytics: this is server-side counting of post views (see
 * the privacy policy's "Post view counts" paragraph), not the consent-gated
 * PostHog layer in `lib/analytics`.
 *
 * Views are queued and flushed every FLUSH_MS, and when the tab is hidden,
 * so a fast scroll through a long feed reads the session ONCE per flush
 * rather than once per post. It deliberately uses `bccFetch` with the
 * session's token, not `bccFetchAsClient`: a beacon must never refresh a
 * token or end a session. A flush whose session can't be read, or whose
 * token has expired, is dropped rather than sent as a signed-out reader's,
 * so a view is never attributed to a different kind of reader.
 *
 * No `keepalive`: the request carries a Bearer header and a JSON body, so it
 * needs a CORS preflight, which keepalive requests do not reliably support.
 * The cost is at most one flush interval of views lost when a tab closes.
 */

import { getSession } from "next-auth/react";

import { bccFetch, tokenFromSession } from "@/lib/api/client";
import type { PostViewKind, PostViewSource } from "@/lib/api/types";

/** How long views wait to be sent together. */
export const POST_VIEW_FLUSH_MS = 1500;

/** Bound on queued views, so an offline tab never grows without limit. */
export const POST_VIEW_QUEUE_MAX = 200;

interface PendingView {
  actId: number;
  source: PostViewSource;
  kind: PostViewKind;
}

let queue: PendingView[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function onVisibilityChange(): void {
  if (document.visibilityState === "hidden") void flushPostViews();
}

/**
 * Queue one beacon. `actId` is the post's peepso act_id (see
 * `postActId`). Call it once per seen post, or once per click-through to
 * the author's profile with `kind: "profile_visit"`.
 */
export function sendPostView(actId: number, source: PostViewSource, kind: PostViewKind = "view"): void {
  if (typeof window === "undefined") return;
  if (queue.length >= POST_VIEW_QUEUE_MAX) return;
  queue.push({ actId, source, kind });
  if (!listening) {
    document.addEventListener("visibilitychange", onVisibilityChange);
    listening = true;
  }
  if (timer === null) {
    timer = setTimeout(() => {
      void flushPostViews();
    }, POST_VIEW_FLUSH_MS);
  }
}

/** Send everything queued now. Resolves when every request has settled; never rejects. */
export async function flushPostViews(): Promise<void> {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  const batch = queue;
  queue = [];
  if (batch.length === 0) return;

  let token: string | null = null;
  try {
    const session = await getSession();
    const expiresAt = session?.bccTokenExpiresAt;
    if (typeof expiresAt === "number" && Date.now() >= expiresAt) return;
    token = tokenFromSession(session);
  } catch {
    // Who the reader is can't be read, so don't guess: a signed-in reader
    // sent as signed-out would be counted as a different reader. Drop.
    return;
  }

  await Promise.all(
    batch.map((v) =>
      bccFetch<void>(`posts/${v.actId}/view`, {
        method: "POST",
        token,
        body: v.kind === "view" ? { source: v.source } : { source: v.source, kind: v.kind },
      }).catch(() => undefined),
    ),
  );
}

/** Tests only: drop queued views, the timer and the listener. */
export function resetPostViewBeaconForTests(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  queue = [];
  if (listening) {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    listening = false;
  }
}
