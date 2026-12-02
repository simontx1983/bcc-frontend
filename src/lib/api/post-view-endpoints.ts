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
 * token or end a session.
 *
 * A view goes without a token only when the reader is KNOWN to be signed
 * out, never on a guess: a signed-in reader sent tokenless would be counted
 * a second time, as an anonymous reader, with a code derived from their IP
 * address and browser, which the privacy policy says happens only when
 * signed out. next-auth's `getSession()` resolves `null` for a failed read
 * exactly as for a signed-out reader, so a `null` proves nothing on its
 * own. The flush is dropped while a session teardown runs, while the app
 * can't confirm the session, when the token has expired, and when a `null`
 * arrives in a document where a viewer has been on screen and no readable
 * answer has proved them gone (the same evidence `useViewerScope` uses).
 *
 * No `keepalive`: the request carries a Bearer header and a JSON body, so it
 * needs a CORS preflight, which keepalive requests do not reliably support.
 * The cost is at most one flush interval of views lost when a tab closes.
 */

import { getSession } from "next-auth/react";

import { bccFetch, tokenFromSession } from "@/lib/api/client";
import type { PostViewKind, PostViewSource } from "@/lib/api/types";
import { isEndingSession, isSessionUnknown } from "@/lib/auth/session-boundary";
import { getEstablishedViewer, getSessionProof } from "@/lib/auth/session-identity";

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

/** A teardown is running, or the app can't confirm who is here. */
function sessionInDoubt(): boolean {
  return isEndingSession() || isSessionUnknown();
}

/**
 * Whether a session read with no viewer in it can be taken as signed out:
 * a readable `{}` proved it, or no viewer has been on screen in this
 * document. A viewer seen earlier with nothing proved since is doubt.
 */
function provenSignedOut(): boolean {
  const proof = getSessionProof();
  if (proof.kind === "anonymous") return true;
  if (proof.kind === "viewer") return false;
  return getEstablishedViewer() === null;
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
  if (sessionInDoubt()) return;

  let token: string | null = null;
  try {
    const session = await getSession();
    if (sessionInDoubt()) return;
    const expiresAt = session?.bccTokenExpiresAt;
    if (typeof expiresAt === "number" && Date.now() >= expiresAt) return;
    token = tokenFromSession(session);
    // No token: send as signed out only on evidence (see the header).
    if (token === null && (session !== null || !provenSignedOut())) return;
  } catch {
    // getSession() resolves null on a failed read (next-auth 4.24); this
    // only keeps the never-rejects promise if that ever changes.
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
