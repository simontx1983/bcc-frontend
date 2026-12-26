/**
 * Revoke this session's API token as part of a session teardown (F-282).
 *
 * Signing out used to clear only the NextAuth cookie. The bcc bearer JWT
 * inside it stayed valid on the server until it expired (up to 7 days),
 * so a copied token kept working after "Sign out". bcc-trust's
 * POST /auth/logout (F-120) revokes exactly the presented token.
 *
 * A token that has ended but could still be renewed is switched off too
 * (the server accepts it here), and so is a renewed one that could not be
 * put in the session yet. The teardown holds the session lock around
 * this (SessionBoundaryBridge), so a renewal in this or another tab has
 * either finished, and its token is the one read here, or comes too late
 * and switches its own token off.
 *
 * Best-effort and never throws: the teardown bounds it with a timeout and
 * carries on regardless, because a slow or failing logout call must never
 * be the reason someone stays signed in on this device. Returns whether
 * the server confirmed the revocation.
 */

import { getSession } from "next-auth/react";

import { logoutToken } from "@/lib/api/auth-endpoints";
import { discardToken } from "@/lib/auth/discard-token";
import { takeUnsaved } from "@/lib/auth/sign-in-renewal";

export async function revokeTokenForSessionEnd(): Promise<boolean> {
  const kept = takeUnsaved();
  const keptIsOff = kept === null ? Promise.resolve() : discardToken(kept);
  try {
    const session = await getSession();
    const token = session?.bccToken || session?.bccEndedToken || null;
    if (token === null) return false;
    await logoutToken(token);
    return true;
  } catch {
    return false;
  } finally {
    await keptIsOff;
  }
}
