/**
 * F-324 — the post view beacon, `POST /bcc/v1/posts/:id/view` (contract §4).
 *
 * Fire-and-forget. The server always answers 204 and owns de-duplication
 * (30 minutes per reader per post, plus daily uniques), so the client sends
 * one beacon per seen post and never branches on the outcome. A lost view
 * must never break a render: nothing here throws, retries a send or
 * surfaces an error.
 *
 * Not product analytics: this is server-side counting of post views (see
 * the privacy policy's "Post view counts" paragraph), not the consent-gated
 * PostHog layer in `lib/analytics`.
 *
 * Views are queued and flushed every FLUSH_MS, and when the tab is hidden.
 * One flush runs at a time and sends at most SEND_CONCURRENCY beacons at
 * once, and the queue holds at most QUEUE_MAX: the server takes 240
 * beacons per reader per five minutes and silently drops the rest, so no
 * burst from one tab can spend that or tie up the server's workers. It
 * deliberately uses `bccFetch` with the session's token, not
 * `bccFetchAsClient`: a beacon must never refresh a token or end a session.
 *
 * A signed-in reader's token is reused across flushes for up to
 * TOKEN_REUSE_MS, so a scroll doesn't read the session before every flush.
 * The reuse ends early at the token's own expiry, when the viewer boundary
 * moves (sign-out, account switch), and on a 401. A signed-out answer is
 * never reused: signing in doesn't move the boundary, so a reused "signed
 * out" could send a just-signed-in reader's views without their token.
 *
 * A view goes without a token only when the reader is KNOWN to be signed
 * out, never on a guess: a signed-in reader sent tokenless would be counted
 * a second time, as an anonymous reader, with a code derived from their IP
 * address and browser, which the privacy policy says happens only when
 * signed out. next-auth's `getSession()` resolves `null` for a failed read
 * exactly as for a signed-out reader, so a `null` proves nothing on its
 * own. While a session teardown runs, while the app can't confirm the
 * session, when the token has expired, and when a `null` arrives in a
 * document where a viewer has been on screen and no readable answer has
 * proved them gone (the same evidence `useViewerScope` uses), the views
 * are HELD: they go back on the queue and ride with the next flush. Each
 * view carries the viewer epoch it was seen in, and a view from a viewer
 * who has since left is dropped, never sent as whoever is here now.
 *
 * Best effort, by design: a held view waits for the next flush something
 * else triggers (a new view, or hiding the tab), so nothing polls while
 * the session is in doubt; one past QUEUE_MAX is dropped; and with no
 * `keepalive` (the request carries a Bearer header and a JSON body, so it
 * needs a CORS preflight, which keepalive requests do not reliably
 * support), views still queued when a tab closes are lost.
 */

import { getSession } from "next-auth/react";

import { bccFetch, tokenFromSession } from "@/lib/api/client";
import { BccApiError, type PostViewKind, type PostViewSource } from "@/lib/api/types";
import {
  currentViewerEpoch,
  isEndingSession,
  isSessionUnknown,
  isStaleEpoch,
} from "@/lib/auth/session-boundary";
import { getEstablishedViewer, getSessionProof } from "@/lib/auth/session-identity";

/** How long views wait to be sent together. */
export const POST_VIEW_FLUSH_MS = 1500;

/**
 * Bound on queued views. A flush normally carries a handful; this bounds a
 * backlog held while the session was in doubt, at a sixth of the server's
 * five-minute allowance.
 */
export const POST_VIEW_QUEUE_MAX = 40;

/** At most this many beacons in flight at once from this tab. */
export const POST_VIEW_SEND_CONCURRENCY = 2;

/** How long a signed-in reader's token is reused before the session is read again. */
export const POST_VIEW_TOKEN_REUSE_MS = 60_000;

interface PendingView {
  actId: number;
  source: PostViewSource;
  kind: PostViewKind;
  /** The viewer epoch it was seen in (`session-boundary`). */
  epoch: number;
}

interface ReusedToken {
  token: string;
  /** The token's own expiry, when the session states one. */
  expiresAt: number | null;
  /** The viewer epoch it was read in. */
  epoch: number;
  /** Read the session again after this. */
  until: number;
}

let queue: PendingView[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;
/** The flush in progress, if any: flushes run one at a time, in order. */
let tail: Promise<void> = Promise.resolve();
let reused: ReusedToken | null = null;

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
  queue.push({ actId, source, kind, epoch: currentViewerEpoch() });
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

const HOLD = "hold";

/** The token to send with, `null` for a reader proven signed out, or HOLD. */
async function sendAs(): Promise<string | null | typeof HOLD> {
  if (sessionInDoubt()) return HOLD;
  const now = Date.now();
  if (
    reused !== null &&
    !isStaleEpoch(reused.epoch) &&
    now < reused.until &&
    (reused.expiresAt === null || now < reused.expiresAt)
  ) {
    return reused.token;
  }
  reused = null;

  const epoch = currentViewerEpoch();
  let session: Awaited<ReturnType<typeof getSession>>;
  try {
    // No broadcast: a beacon's read must not make every other open tab
    // re-read its session, and it writes nothing to `localStorage`.
    session = await getSession({ broadcast: false });
  } catch {
    // getSession() resolves null on a failed read (next-auth 4.24); this
    // only keeps the never-rejects promise if that ever changes.
    return HOLD;
  }
  // A departure during the read needs no check of its own here: `epoch`
  // was taken before it, so the token is never reused, and the batch's
  // views are stale and never sent.
  if (sessionInDoubt()) return HOLD;
  const expiresAt = session?.bccTokenExpiresAt;
  if (typeof expiresAt === "number" && Date.now() >= expiresAt) return HOLD;
  const token = tokenFromSession(session);
  if (token !== null) {
    reused = {
      token,
      expiresAt: typeof expiresAt === "number" ? expiresAt : null,
      epoch,
      until: Date.now() + POST_VIEW_TOKEN_REUSE_MS,
    };
    return token;
  }
  // No token: send as signed out only on evidence (see the header).
  return session === null && provenSignedOut() ? null : HOLD;
}

/** Send `batch`, at most SEND_CONCURRENCY at a time. Never rejects. */
async function send(batch: PendingView[], token: string | null): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    for (let v = batch[next++]; v !== undefined; v = batch[next++]) {
      // The viewer left mid-batch: the rest are not sent at all.
      if (isStaleEpoch(v.epoch)) continue;
      try {
        await bccFetch<void>(`posts/${v.actId}/view`, {
          method: "POST",
          token,
          body: v.kind === "view" ? { source: v.source } : { source: v.source, kind: v.kind },
        });
      } catch (err) {
        // The token is no longer the session's (rotated or revoked): read
        // the session again next time rather than reuse it.
        if (err instanceof BccApiError && err.status === 401 && token !== null && reused?.token === token) {
          reused = null;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(POST_VIEW_SEND_CONCURRENCY, batch.length) }, worker));
}

async function drain(): Promise<void> {
  // A view from a viewer who has since left is never sent as anyone else.
  const batch = queue.filter((v) => !isStaleEpoch(v.epoch));
  queue = [];
  if (batch.length === 0) return;
  const token = await sendAs();
  if (token === HOLD) {
    queue = [...batch, ...queue].slice(0, POST_VIEW_QUEUE_MAX);
    return;
  }
  await send(batch, token);
}

/**
 * Send everything queued now, after any flush already running. Resolves
 * when this flush has settled; never rejects.
 */
export function flushPostViews(): Promise<void> {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  const run = tail.then(drain).catch(() => undefined);
  tail = run;
  return run;
}

/** Tests only: drop queued views, the timer, the listener and the reused token. */
export function resetPostViewBeaconForTests(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  queue = [];
  tail = Promise.resolve();
  reused = null;
  if (listening) {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    listening = false;
  }
}
