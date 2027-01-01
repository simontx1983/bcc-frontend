/**
 * `suspended` on the auth responses and GET /auth/session (contract v1.136,
 * F-305): a suspended member signs in READ-ONLY. The frontend shows a notice
 * from it (F-582); every write is still refused by the server.
 *
 * DISPLAY ONLY. lib/auth.ts reads it from the server's answer at sign-in and
 * leaves it ABSENT (not false) when the answer has no boolean.
 */

/** Whether the session says the member is suspended: exactly `true`, nothing else. */
export function sessionSuspended(session: { user?: { suspended?: unknown } } | null | undefined): boolean {
  return session?.user?.suspended === true;
}

/**
 * Whether the server has one question open for the member (`terms_pending`,
 * sent beside `suspended`, only while it is open). Display only as well: the
 * server holds the writes.
 */
export function sessionTermsPending(session: { user?: { termsPending?: unknown } } | null | undefined): boolean {
  return session?.user?.termsPending === true;
}
