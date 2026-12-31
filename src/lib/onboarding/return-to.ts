/**
 * Where to go when onboarding finishes (F-332, #288 review).
 *
 * A wallet signup from /login's modal goes through onboarding first (user
 * decision), but the visitor may have arrived on /login from a deep link
 * (`?callbackUrl=/v/atlas?tab=reviews`). The modal records that target
 * here; the onboarding send-off reads it once and goes there instead of
 * the Floor, so the deep link isn't lost.
 *
 * The wizard owns its own query string (`?step=…`), which is why this is
 * sessionStorage rather than a URL param. Only same-origin relative paths
 * are ever stored or returned (safeCallbackPath). Every accessor is
 * SSR-safe and swallows storage errors — the worst case is the Floor.
 *
 * Viewer-scoped by KEY (`bcc:onboarding-return-to::<user id>`, see
 * lib/auth/viewer-scope), and cleared by the sign-out sweep
 * (lib/auth/viewer-storage): one member's navigation is never followed
 * by another who signs in on the same tab. Unknown (null) and anonymous
 * scopes neither read nor write; the bare unscoped key is a legacy key
 * the arrival sweep deletes, and is never read. It is kept for a day at
 * most, as the Cookie Policy says.
 *
 * ## Before the account exists
 *
 * A sign-up by email or with Google, X or GitHub leaves the page before
 * there is an account to key anything to: to /verify-email, or to the
 * provider and back to /signup/complete-profile. Until then the target
 * waits in this tab under a key of its own (`rememberSignupReturnTo`), for a
 * day at most.
 *
 * The link in the confirmation email opens another tab, so a sign-up by
 * email also leaves a copy in localStorage (`keepForEmailLink`). That one
 * is for one person and one day: it carries a check value made from the
 * path and the handle, never the handle itself, and is used only when the
 * confirmed account has that handle, or the one that signs in with a password
 * (`readEmailLinkReturnTo`). It goes when it is used, when anybody
 * signs in on this browser (`clearCrossViewerStorage`) or loads a page signed
 * in, when another sign-up starts, and once the day is over
 * (`tidySignupReturnTo`). A signed-out page load leaves it alone.
 */

import type { Route } from "next";

import { safeCallbackPath } from "@/lib/auth/safe-callback";
import { ANON_SCOPE, scopedKey, scopePrefix, type ViewerScope } from "@/lib/auth/viewer-scope";

export const ONBOARDING_RETURN_TO_KEY = "bcc:onboarding-return-to";
export const SIGNUP_RETURN_TO_KEY = "bcc:signup-return-to";

/**
 * Null for what isn't kept. The Floor, also with `?compose=1`: it is the
 * default, and a new member meets it without an open composer. /onboarding:
 * it comes first anyway.
 */
function worthKeeping(path: string | null | undefined): Route | null {
  const safe = safeCallbackPath(path);
  return safe === null || /^\/(onboarding\/?)?([?#]|$)/.test(safe) ? null : safe;
}

/** The key for a signed-in member's scope; null for unknown or anonymous. */
function keyFor(scope: ViewerScope): string | null {
  if (scope === ANON_SCOPE) return null;
  return scopedKey(ONBOARDING_RETURN_TO_KEY, scope);
}

export function writeOnboardingReturnTo(
  path: string | null | undefined,
  scope: ViewerScope,
): void {
  if (typeof window === "undefined") return;
  const key = keyFor(scope);
  if (key === null) return;
  keep("sessionStorage", forADay(path), key);
}

/** Read AND clear: the target is used once. Null when none (go to "/"). */
export function takeOnboardingReturnTo(scope: ViewerScope): Route | null {
  if (typeof window === "undefined") return null;
  const key = keyFor(scope);
  if (key === null) return null;
  const path = readKept("sessionStorage", key)?.path ?? null;
  keep("sessionStorage", null, key);
  return path;
}

/** As long as the link in the confirmation email works. */
const KEPT_MS = 24 * 60 * 60 * 1000;

/** `owner`: only in localStorage, see `ownerOf`. */
interface Kept {
  path: Route;
  until: number;
  owner?: string;
}

function forADay(path: string | null | undefined): Kept | null {
  const target = worthKeeping(path);
  return target === null ? null : { path: target, until: Date.now() + KEPT_MS };
}

type Store = "localStorage" | "sessionStorage";

function keep(store: Store, kept: Kept | null, key: string = SIGNUP_RETURN_TO_KEY): void {
  try {
    if (kept === null) window[store].removeItem(key);
    else window[store].setItem(key, JSON.stringify(kept));
  } catch {
    // Ignore — onboarding ends on the Floor instead.
  }
}

/** What is kept, or null. One that is over, or that isn't ours, is removed as it is read. */
function readKept(store: Store, key: string = SIGNUP_RETURN_TO_KEY): Kept | null {
  try {
    const raw = window[store].getItem(key);
    if (raw === null) return null;
    const kept = JSON.parse(raw) as Partial<Kept> | null;
    const path = worthKeeping(kept?.path);
    const until = typeof kept?.until === "number" ? kept.until : 0;
    const left = until - Date.now();
    if (path !== null && left > 0 && left <= KEPT_MS) {
      return { path, until, owner: String(kept?.owner) };
    }
  } catch {
    // Unreadable: nothing to use.
  }
  keep(store, null, key);
  return null;
}

/** Tells whose page it is without writing down the handle. */
async function ownerOf(path: string, handle: string): Promise<string> {
  const text = `${path}\n${handle.trim().toLowerCase()}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest).slice(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Made for this handle? "No" also when it can't be worked out. */
async function belongsTo(kept: Kept, handle: string): Promise<boolean> {
  try {
    return (await ownerOf(kept.path, handle)) === kept.owner;
  } catch {
    return false;
  }
}

/** A sign-up starts: this tab remembers its page, and an earlier sign-up's is forgotten. */
export function rememberSignupReturnTo(path: string | null): void {
  keep("localStorage", null);
  rememberInTab(path);
}

/** The same sign-up goes on (its email still has to be confirmed): only the tab's page changes. */
export function rememberInTab(path: string | null): void {
  keep("sessionStorage", forADay(path));
}

/** The page this tab remembers. */
export function readSignupReturnTo(): Route | null {
  return readKept("sessionStorage")?.path ?? null;
}

/** After a sign-up by email: for the link that opens another tab. */
export async function keepForEmailLink(path: string | null, handle: string): Promise<void> {
  const kept = forADay(path);
  if (kept === null) return;
  try {
    keep("localStorage", { ...kept, owner: await ownerOf(kept.path, handle) });
  } catch {
    // Not kept: the code still leads there, in the tab they signed up in.
  }
}

/**
 * On every page load, so a sign-up that was never finished leaves nothing
 * after a day, and nothing at all once somebody is signed in here.
 */
export function tidySignupReturnTo(signedIn: boolean): void {
  try {
    const steps = Object.keys(window.sessionStorage).filter((key) => key.startsWith(scopePrefix(ONBOARDING_RETURN_TO_KEY)));
    for (const key of steps) readKept("sessionStorage", key);
  } catch {
    // No storage, nothing kept.
  }
  if (signedIn) {
    rememberSignupReturnTo(null);
    return;
  }
  readKept("localStorage");
  readKept("sessionStorage");
}

/**
 * Once an email is confirmed: the page for the account with this handle, used
 * once. Null when what is kept belongs to somebody else's sign-up.
 *
 * Call it before signing in, which clears both copies.
 */
export async function takeSignupReturnTo(handle: string): Promise<Route | null> {
  const inTab = readSignupReturnTo();
  const kept = readKept("localStorage");
  rememberSignupReturnTo(null);
  if (kept === null) return inTab;
  return (await belongsTo(kept, handle)) ? (inTab ?? kept.path) : null;
}

/**
 * For a sign-in with a password: the page this account signed up from, when
 * the link in its email opened another tab and didn't sign it in. Only the
 * copy that says whose it is. This tab's own page doesn't: it may be from
 * whoever used the tab before.
 *
 * Call it before signing in, which clears the copy. It never throws, and
 * leaves the copy alone: a sign-in that fails can be tried again.
 */
export async function readEmailLinkReturnTo(handle: string): Promise<Route | null> {
  const kept = readKept("localStorage");
  return kept !== null && (await belongsTo(kept, handle)) ? kept.path : null;
}
