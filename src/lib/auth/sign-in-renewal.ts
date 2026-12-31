/**
 * sign-in-renewal: a sign-in renews itself while in use.
 *
 * The API token lives seven days, and the server renews it until one day
 * after its end. `lib/auth.ts` says on every session read how the sign-in
 * stands (`session.bccSignIn`); the API client (`bearerForRequest` in
 * lib/api/client) acts on it. This module holds what makes that ONE
 * renewal, however many calls and tabs need it:
 *
 *   - calls in this tab share the renewal that is already running;
 *   - other tabs wait for the session lock, and then take over the new
 *     token instead of renewing again;
 *   - after a try without an answer, the next one waits a little.
 *
 * It matters because the server counts renewals: per member while the
 * token is live, but per NETWORK once it has ended.
 *
 * ## Why a try without an answer is repeated soon
 *
 * The server retires the old token BEFORE it makes the new one, and the
 * old one then works for 120 seconds more. If the answer was lost, that is
 * all the time there is to ask again.
 *
 * Tokens stay in module memory here. They are never logged or stored.
 */

import { getSession } from "next-auth/react";

import type { RefreshResult } from "@/lib/api/client";
import { readBearerConsistencyClaims } from "@/lib/auth/bearer-claims";
import { pendingBearer } from "@/lib/auth/current-bearer";
import { isStaleEpoch } from "@/lib/auth/session-boundary";
import { withSessionLock } from "@/lib/auth/session-lock";

/** How long a renewal waits for the lock before it counts as "no answer". */
const LOCK_WAIT_MS = 10_000;
/** Pauses after the first, second and third try without an answer. */
export const RETRY_AFTER_MS = [10_000, 30_000, 60_000] as const;
/** After that, and after "too many", while the token still works... */
const LATER_LIVE_MS = 5 * 60_000;
/** ...and once it has ended, when calls are waiting for it. */
const LATER_ENDED_MS = 60_000;

/** `startedAt`: a sign-out since then means the new token is not wanted. */
type Refresh = (token: string, epoch: number, startedAt: number) => Promise<RefreshResult>;

let running: { token: string; epoch: number; promise: Promise<RefreshResult> } | null = null;
let misses: { token: string; count: number; until: number } | null = null;
let unsaved: { from: string; token: string; expiresIn: number; epoch: number } | null = null;
const renewedListeners = new Set<() => void>();

/**
 * Renew `used` for the viewer of `epoch`, once. `ended` says whether it has
 * already ended, which only decides how long the later pauses are.
 */
export function renewOnce(
  used: string,
  epoch: number,
  ended: boolean,
  refresh: Refresh,
): Promise<RefreshResult> {
  if (running !== null && running.token === used && running.epoch === epoch) {
    return running.promise;
  }
  if (misses !== null && misses.token === used && Date.now() < misses.until) {
    return Promise.resolve({ kind: "indeterminate" });
  }
  const promise = underTheLock(used, epoch, refresh).then((result) => {
    if (running?.promise === promise) running = null;
    if (result.kind === "indeterminate") {
      const count = (misses?.token === used ? misses.count : 0) + 1;
      const soon = result.limited === true ? undefined : RETRY_AFTER_MS[count - 1];
      misses = {
        token: used,
        count,
        until: Date.now() + (soon ?? (ended ? LATER_ENDED_MS : LATER_LIVE_MS)),
      };
    } else {
      misses = null;
    }
    if (result.kind === "refreshed" && result.saved) {
      for (const listener of [...renewedListeners]) listener();
    }
    return result;
  });
  running = { token: used, epoch, promise };
  return promise;
}

function underTheLock(used: string, epoch: number, refresh: Refresh): Promise<RefreshResult> {
  // Before the lock and the read below, so that neither hides a sign-out.
  const startedAt = Date.now();
  return withSessionLock(LOCK_WAIT_MS, async (held): Promise<RefreshResult> => {
    if (!held || isStaleEpoch(epoch)) return { kind: "indeterminate" };
    // Read again: while this one waited, another tab may have renewed,
    // signed out, or signed somebody else in.
    const replacing = pendingBearer();
    const session = await getSession();
    const live = replacing ?? (session?.bccToken || null);
    const now = live ?? (session?.bccEndedToken || null);
    if (session === null || now === null || isStaleEpoch(epoch)) return { kind: "indeterminate" };
    if (now !== used) {
      // Another ended token: the next request renews that one.
      if (live === null) return { kind: "indeterminate" };
      const found = readBearerConsistencyClaims(now);
      const mine = readBearerConsistencyClaims(used);
      // Somebody else's sign-in, or one we can't tell apart from that. A
      // refusal of `used` would end THEIR session, so don't even ask.
      if (found === null || mine === null || found.subject !== mine.subject) {
        return { kind: "indeterminate" };
      }
      if (found.tokenVersion >= mine.tokenVersion) {
        return { kind: "refreshed", token: now, saved: replacing === null };
      }
    }
    return refresh(used, epoch, startedAt);
  }).catch((): RefreshResult => ({ kind: "indeterminate" }));
}

/** When the next try for `used` may start, in ms from now; null when it is not waiting. */
export function nextTryIn(used: string): number | null {
  if (misses === null || misses.token !== used || misses.count > RETRY_AFTER_MS.length) return null;
  return Math.max(0, misses.until - Date.now());
}

/**
 * A new token that could not be put in the session. The session still holds
 * `from`, which the server has retired, so requests must use the new one
 * for as long as they find the old one there.
 */
export function keepUnsaved(from: string, token: string, expiresIn: number, epoch: number): void {
  unsaved = { from, token, expiresIn, epoch };
}

/** The kept token for a session that still holds `found`, if any. */
export function unsavedFor(
  found: string | null,
  epoch: number,
): { token: string; expiresIn: number } | null {
  if (unsaved === null || unsaved.epoch !== epoch || unsaved.from !== found) return null;
  return unsaved;
}

/** The kept token, whoever's it is, for a sign-out to switch off. Forgets it. */
export function takeUnsaved(): string | null {
  const token = unsaved?.token ?? null;
  unsaved = null;
  return token;
}

/** `token` is in the session now. */
export function noteSaved(token: string): void {
  if (unsaved?.token === token) unsaved = null;
}

/** Told each time a new token is in the session. Returns the unsubscribe. */
export function onSignInRenewed(listener: () => void): () => void {
  renewedListeners.add(listener);
  return () => {
    renewedListeners.delete(listener);
  };
}

/** First path segments that are open to signed-out visitors. */
const OPEN_TO_GUESTS = new Set([
  "articles", "c", "communities", "contact", "cookies", "education", "explore",
  "for-validators", "how-to-choose-a-validator", "keep-your-wallet-safe", "members", "p", "post", "privacy", "search", "staking",
  "staking-risks", "t", "terms", "u", "unstaking-times", "v", "what-is-a-crypto-wallet", "what-is-a-validator",
  "what-is-staking", "what-your-wallet-asks", "which-wallet-for-which-chain", "who-we-are",
]);

/** Pages for signing in, up and out, and the ones a link in an email opens. */
const SIGN_IN_PAGES = new Set([
  "auth-error", "forgot-password", "login", "reset-password", "signout", "signup", "verify-email",
]);

/**
 * Where a member lands when their sign-in has ended: on the page they were
 * reading if it is open to everyone, else at the front page. Both show the
 * notice. (A members-only page would send them on to /login, which drops
 * the notice.)
 *
 * null: they stay where they are, and the page treats them as signed out.
 * Someone on a sign-in page, or on one opened from an email, is in the
 * middle of something, and its address may hold a key that must not be
 * passed on.
 */
export function landingAfterSignInEnded(pathname: string, search: string): string | null {
  const [first = "", second = "", third = "", fourth = ""] = pathname.split("/").slice(1);
  if (SIGN_IN_PAGES.has(first)) return null;
  const forMembers =
    !OPEN_TO_GUESTS.has(first) ||
    (first === "communities" && second === "new") ||
    (first === "u" && (second === "me" || (third === "about" && fourth === "edit")));
  return forMembers ? "/" : `${pathname}${search}`;
}

/**
 * Whether a page may be loaded again by itself. Not a sign-in page or one
 * opened from an email, nor the one a connected account comes back to: they
 * take a key or a ticket out of their address, once.
 */
export function mayLoadAgain(pathname: string): boolean {
  const first = pathname.split("/")[1] ?? "";
  return !SIGN_IN_PAGES.has(first) && first !== "connect";
}

/** Test seam. */
export function __resetSignInRenewalForTests(): void {
  running = null;
  misses = null;
  unsaved = null;
  renewedListeners.clear();
}
