/**
 * Post views, `POST /posts/views` (contract §4): which posts were on the
 * reader's screen, and in which place. Nothing about the reader.
 *
 * ## It has to stay cheap
 *
 * Signed-out visitors send it too, and the server can open only so many
 * database connections a second for everybody together. So, in one tab:
 *
 *   - each post is counted once per visit, a visit being until the page is
 *     loaded again or another member is here. The server doesn't recognize a
 *     repeat;
 *   - views are collected and go together: POST_VIEW_PAUSE_MS after the
 *     first one, and when the reader leaves the page or hides the tab. At
 *     most POST_VIEW_BATCH_MAX in one request; the rest goes with the next;
 *   - the first failure, whatever it is, ends the counting for this visit.
 *     Over the limit the server answers 204 as well, so we wouldn't know.
 *
 * It goes as form fields, not JSON, and a signed-out visitor's has no other
 * header: the browser then sends it without asking the server first (the
 * CORS preflight), which would be a second request. A signed-in member's
 * carries their token and can't do without.
 *
 * Nothing here throws, tries again or tells the reader. A view that is lost
 * is only a lower figure.
 *
 * Not product analytics, the consent-gated layer in `lib/analytics`. The
 * Privacy Policy has to describe it before it goes on (`lib/legal/post-view-counts`).
 *
 * ## Whose views
 *
 * The server leaves out a member's own posts and counts the ones only they
 * may see, so a member's views need their token. next-auth's `getSession()`
 * says `null` for a failed read exactly as for "signed out", so a `null`
 * alone proves nothing. While there is doubt, the views WAIT, and go with the
 * next ones. Each carries the viewer epoch it was seen in; one of a member
 * who has left is dropped, never sent as whoever is here now. And when
 * another tab has signed somebody else in, this one's views wait too: the
 * session's token would count them as that member's.
 *
 * The session is read when the first view is collected, because there is no
 * time to read it while the page is being left.
 *
 * It uses `bccFetch` with the session's token, not `bccFetchAsClient`: a
 * view must never refresh a token or end a session.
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

/** From the first view collected to the request that sends it. */
export const POST_VIEW_PAUSE_MS = 30_000;

/** The route's own limit on different posts in one request. */
export const POST_VIEW_BATCH_MAX = 50;

/** How long one reading of the session is used. Longer than the pause. */
export const POST_VIEW_SENDER_MS = 60_000;

interface PendingView {
  actId: number;
  source: PostViewSource;
  epoch: number;
}

/** Who the views are sent as. */
interface Sender {
  /** `null` for a reader proven signed out. */
  token: string | null;
  member: string | null;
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

let pending: PendingView[] = [];
let visit: Visit | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastRead: Sender | null = null;
let listening = false;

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
  if (over || counted.has(actId)) return;
  counted.add(actId);
  pending.push({ actId, source, epoch });
  if (!listening) {
    // Both: a phone may never fire pagehide, and hiding the tab is the last
    // that is certain to be heard.
    document.addEventListener("visibilitychange", onLeaving);
    window.addEventListener("pagehide", onLeaving);
    listening = true;
  }
  schedule();
}

function schedule(): void {
  if (timer !== null) return;
  timer = setTimeout(() => {
    timer = null;
    void (async () => {
      // In doubt: they wait for the next view, so nothing keeps asking.
      const sender = knownSender() ?? (await readSender());
      if (sender !== null) await send(sender.token, false);
    })();
  }, POST_VIEW_PAUSE_MS);
  if (knownSender() === null) void readSender();
}

function onLeaving(event: Event): void {
  if (event.type !== "pagehide" && document.visibilityState !== "hidden") return;
  const sender = knownSender();
  if (sender === null || pending.length === 0) return;
  if (timer !== null) clearTimeout(timer);
  timer = null;
  void send(sender.token, true);
}

/** Sends the oldest views, in one request. Never rejects. */
async function send(token: string | null, keepalive: boolean): Promise<void> {
  pending = pending.filter((view) => !isStaleEpoch(view.epoch));
  const batch = pending.splice(0, POST_VIEW_BATCH_MAX);
  if (batch.length === 0) return;
  if (pending.length > 0) schedule();
  const epoch = currentViewerEpoch();
  const body = new FormData();
  for (const view of batch) body.append(`views[${view.source}][]`, String(view.actId));
  try {
    await bccFetch<void>("posts/views", { method: "POST", token, body, keepalive });
  } catch {
    if (!isStaleEpoch(epoch)) {
      currentVisit().over = true;
      pending = [];
    }
  }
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

/** What the last reading of the session said, while it still holds. */
function knownSender(): Sender | null {
  if (lastRead === null || sessionInDoubt() || isStaleEpoch(lastRead.epoch) || Date.now() >= lastRead.until) return null;
  const holds = lastRead.member === null ? provenSignedOut() : isShown(lastRead.member, getEstablishedViewer());
  return holds ? lastRead : null;
}

/** Reads the session. `null` while there is doubt. */
async function readSender(): Promise<Sender | null> {
  lastRead = null;
  if (sessionInDoubt()) return null;
  // Before the session is read: the tab may be told of a new member during it.
  const shown = getEstablishedViewer();
  const epoch = currentViewerEpoch();
  let session: Awaited<ReturnType<typeof getSession>>;
  try {
    // No broadcast: this read must not make every other open tab read too.
    session = await getSession({ broadcast: false });
  } catch {
    return null;
  }
  if (sessionInDoubt() || isStaleEpoch(epoch)) return null;
  const expiresAt = session?.bccTokenExpiresAt ?? Infinity;
  const until = Math.min(Date.now() + POST_VIEW_SENDER_MS, expiresAt);
  if (session === null) {
    if (!provenSignedOut()) return null;
    lastRead = { token: null, member: null, epoch, until };
  } else {
    const token = tokenFromSession(session);
    if (token === null || Date.now() >= expiresAt || !isShown(session.user.id, shown)) return null;
    lastRead = { token, member: session.user.id, epoch, until };
  }
  return lastRead;
}

/** Tests only: a page just loaded. */
export function resetPostViewBeaconForTests(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  pending = [];
  visit = null;
  lastRead = null;
  document.removeEventListener("visibilitychange", onLeaving);
  window.removeEventListener("pagehide", onLeaving);
  listening = false;
}
