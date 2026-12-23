/**
 * Pending recovery email — the hand-off between a sign-up that typed an
 * email and onboarding's "Secure your account" step (F-332).
 *
 * Three sign-ups write it: /login's wallet-signup modal, when the optional
 * email was filled in (bcc-trust #658); /signup's wallet button, when the
 * page's email was (F-263 M23); and /signup/complete-profile, when the
 * provider confirmed no email and the form asked for one (X always; any
 * other provider without a confirmed address). In each, the server mailed a
 * 6-digit code to the address at signup. It is recorded here so the step can
 * say where the code went and verify it, without asking the new member to
 * type the address a second time.
 *
 * Viewer-scoped by KEY (`bcc:pending-recovery-email::<user id>`, see
 * lib/auth/viewer-scope): if a session ages out with no teardown and
 * someone else signs in on the same tab, they must not see — or Resend
 * to — the previous member's address. Unknown (null) and anonymous scopes
 * neither read nor write; the bare unscoped key is a legacy key the
 * arrival sweep deletes, and is never read.
 *
 * sessionStorage, not localStorage: the code is short-lived and the
 * address should not outlive the tab. Every accessor is SSR-safe and
 * swallows storage errors (private mode, quota, disabled storage) — the
 * worst case is that the step asks for the address.
 */

import { ANON_SCOPE, scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";

export const PENDING_RECOVERY_EMAIL_KEY = "bcc:pending-recovery-email";

/** The key for a signed-in member's scope; null for unknown or anonymous. */
function keyFor(scope: ViewerScope): string | null {
  if (scope === ANON_SCOPE) return null;
  return scopedKey(PENDING_RECOVERY_EMAIL_KEY, scope);
}

export function readPendingRecoveryEmail(scope: ViewerScope): string | null {
  if (typeof window === "undefined") return null;
  const key = keyFor(scope);
  if (key === null) return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw !== null && raw.trim() !== "" ? raw : null;
  } catch {
    return null;
  }
}

export function writePendingRecoveryEmail(email: string, scope: ViewerScope): void {
  if (typeof window === "undefined") return;
  const key = keyFor(scope);
  if (key === null) return;
  try {
    window.sessionStorage.setItem(key, email);
  } catch {
    // Ignore — the step asks for the address instead.
  }
}

export function clearPendingRecoveryEmail(scope: ViewerScope): void {
  if (typeof window === "undefined") return;
  const key = keyFor(scope);
  if (key === null) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore — the sign-out sweep clears the family anyway.
  }
}
