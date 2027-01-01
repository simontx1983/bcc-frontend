/**
 * The post view beacon, `POST /posts/:id/view` (contract §4): a post was
 * read. It says which post and on which surface, nothing about the reader.
 * The route's other kind, a visit to the author's profile, is not sent: it
 * is capped per reader, which takes a code of who the reader is.
 *
 * ## It has to stay cheap
 *
 * Every beacon is a request of its own (the route takes one post), from
 * signed-out visitors too, and the server can open only so many database
 * connections a second for everybody together. So, in one tab:
 *
 *   - each post is counted once per visit, a visit being until the page is
 *     loaded again or another member is here;
 *   - one beacon at a time, and POST_VIEW_PAUSE_MS between two. That is at
 *     most 150 in five minutes, under the server's limit of 240, which it
 *     wouldn't tell us about: it answers 204 then too;
 *   - at most POST_VIEW_QUEUE_MAX wait; more are not counted;
 *   - the first failure, whatever it is, ends the counting for this visit.
 *
 * It goes as form fields, not JSON, and a signed-out visitor's has no other
 * header: the browser then sends it without asking the server first (the
 * CORS preflight), which would be a second request. A signed-in member's
 * carries their token and can't do without.
 *
 * Nothing here throws, tries again or tells the reader. A view that is lost
 * (also the ones still waiting when a tab closes) is only a lower figure.
 *
 * Not product analytics: this is the counting the privacy policy describes
 * under "Post view counts", not the consent-gated layer in `lib/analytics`.
 *
 * ## Never without a token on a guess
 *
 * A member's view sent without their token would be counted as a visitor's,
 * with a code made from their IP address and browser, which the privacy
 * policy says happens only when signed out. next-auth's `getSession()` says
 * `null` for a failed read exactly as for "signed out", so a `null` alone
 * proves nothing. While there is doubt, the views WAIT, and go with the next
 * one that comes. Each carries the viewer epoch it was seen in; one of a
 * member who has left is dropped, never sent as whoever is here now. And
 * when another tab has signed somebody else in, this one's views wait too:
 * the session's token would count them as that member's.
 *
 * It uses `bccFetch` with the session's token, not `bccFetchAsClient`: a
 * beacon must never refresh a token or end a session.
 */

import { getSession } from "next-auth/react";

import { bccFetch, tokenFromSession } from "@/lib/api/client";
import type { PostViewSource } from "@/lib/api/types";
import {
  currentViewerEpoch,
  isEndingSession,
  isPrivateRenderBlocked,
  isSessionUnknown,
  isStaleEpoch,
} from "@/lib/auth/session-boundary";
import { getEstablishedViewer, getSessionProof } from "@/lib/auth/session-identity";
import { POST_VIEW_COUNTS_ON } from "@/lib/legal/post-view-counts";

/** From one beacon's answer to the next beacon. */
export const POST_VIEW_PAUSE_MS = 2_000;

/** How many may wait. */
export const POST_VIEW_QUEUE_MAX = 40;

/** How long a member's token is used again before the session is read again. */
export const POST_VIEW_TOKEN_REUSE_MS = 60_000;

interface PendingView {
  actId: number;
  source: PostViewSource;
  epoch: number;
}

interface ReusedToken {
  token: string;
  /** Whose it is. */
  member: string;
  epoch: number;
  /** Read the session again from then on: a minute, or the token's own end. */
  until: number;
}

/** One reader's visit in this tab. */
interface Visit {
  epoch: number;
  counted: Set<number>;
  over: boolean;
}

let queue: PendingView[] = [];
let visit: Visit | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let sending = false;
/** When the next beacon may go. */
let notBefore = 0;
let reused: ReusedToken | null = null;

function currentVisit(): Visit {
  if (visit === null || isStaleEpoch(visit.epoch)) {
    visit = { epoch: currentViewerEpoch(), counted: new Set(), over: false };
  }
  return visit;
}

/**
 * Count this post. `actId` is the post's activity number (`postActId`).
 * Calling it again in the same visit does nothing.
 */
export function sendPostView(actId: number, source: PostViewSource): void {
  if (!POST_VIEW_COUNTS_ON || typeof window === "undefined") return;
  const { counted, over, epoch } = currentVisit();
  if (over || counted.has(actId) || queue.length >= POST_VIEW_QUEUE_MAX) return;
  counted.add(actId);
  queue.push({ actId, source, epoch });
  schedule();
}

function schedule(): void {
  if (timer !== null || sending) return;
  timer = setTimeout(() => {
    timer = null;
    sending = true;
    void sendNext().then((more) => {
      sending = false;
      if (more) schedule();
    });
  }, Math.max(0, notBefore - Date.now()));
}

/** Sends the oldest view. Never rejects. True when another one may follow. */
async function sendNext(): Promise<boolean> {
  queue = queue.filter((view) => !isStaleEpoch(view.epoch));
  if (queue.length === 0) return false;
  const token = await sendAs();
  // In doubt: they wait for the next view, so nothing keeps asking.
  if (token === HOLD) return false;
  // Who was here may have left while the session was read.
  const view = queue.shift();
  if (view === undefined) return false;
  if (isStaleEpoch(view.epoch)) return true;
  const fields = new FormData();
  fields.set("source", view.source);
  try {
    await bccFetch<void>(`posts/${view.actId}/view`, { method: "POST", token, body: fields });
  } catch {
    if (!isStaleEpoch(view.epoch)) {
      currentVisit().over = true;
      queue = [];
    }
  }
  notBefore = Date.now() + POST_VIEW_PAUSE_MS;
  return queue.length > 0;
}

/** A teardown is running, this page is being left, or the app can't confirm who is here. */
function sessionInDoubt(): boolean {
  return isEndingSession() || isPrivateRenderBlocked() || isSessionUnknown();
}

/** Whether `member` is who this tab shows, as far as it shows anybody yet. */
function isShown(member: string, shown: string | null): boolean {
  return shown === null || shown === member;
}

/**
 * Whether a session read with nobody in it can be taken as signed out: a
 * readable `{}` proved it, or no member has been on screen in this document.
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
  // Before the session is read: the tab may be told of a new member during it.
  const shown = getEstablishedViewer();
  if (
    reused !== null &&
    !isStaleEpoch(reused.epoch) &&
    Date.now() < reused.until &&
    isShown(reused.member, shown)
  ) {
    return reused.token;
  }
  reused = null;

  const epoch = currentViewerEpoch();
  let session: Awaited<ReturnType<typeof getSession>>;
  try {
    // No broadcast: this read must not make every other open tab read too.
    session = await getSession({ broadcast: false });
  } catch {
    return HOLD;
  }
  if (sessionInDoubt() || isStaleEpoch(epoch)) return HOLD;
  if (session !== null && !isShown(session.user.id, shown)) return HOLD;
  const expiresAt = session?.bccTokenExpiresAt ?? Infinity;
  if (Date.now() >= expiresAt) return HOLD;
  const token = tokenFromSession(session);
  if (session !== null && token !== null) {
    // Only a token is used again. "Signed out" is not: signing in doesn't
    // move the epoch.
    reused = { token, member: session.user.id, epoch, until: Math.min(Date.now() + POST_VIEW_TOKEN_REUSE_MS, expiresAt) };
    return token;
  }
  return session === null && provenSignedOut() ? null : HOLD;
}

/** Tests only: a page just loaded. */
export function resetPostViewBeaconForTests(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  queue = [];
  visit = null;
  sending = false;
  notBefore = 0;
  reused = null;
}
