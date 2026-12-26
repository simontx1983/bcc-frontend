/**
 * `can_moderate` on the auth responses (bcc-trust #876): whether the user
 * passes the admin routes' own capability check.
 *
 * DISPLAY ONLY. It shows or hides the avatar menu's Admin group and is
 * never an input to anything else: every admin request is re-checked by
 * the server. It fails closed: absent, false or malformed hides the group.
 *
 * Read by lib/auth.ts from the server's answer at sign-in, kept in the
 * NextAuth JWT as `canModerate` until the next sign-in, and left ABSENT
 * (not false) when the backend did not send it.
 */

/** The Admin group's gate: shown for exactly `true`, hidden otherwise. */
export function sessionCanModerate(session: { user?: { canModerate?: unknown } } | null | undefined): boolean {
  return session?.user?.canModerate === true;
}
