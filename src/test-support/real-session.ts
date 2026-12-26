/**
 * The session as the app really hands it out, for a given sign-in cookie.
 *
 * Runs the two callbacks in lib/auth the way next-auth does on a session
 * read. Hand-made sessions can hold combinations the real code never
 * produces, and a test built on one proves nothing.
 */

import type { Session } from "next-auth";
import type { JWT } from "next-auth/jwt";

import { authOptions } from "@/lib/auth";

type Args = Record<string, unknown>;

export async function sessionFromCookie(
  cookie: Partial<JWT>,
  update?: Record<string, unknown>,
): Promise<Session> {
  return (await readSession(cookie, update)).session;
}

/** The session, and the cookie as the callbacks leave it. */
export async function readSession(
  cookie: Partial<JWT>,
  update?: Record<string, unknown>,
): Promise<{ session: Session; cookie: JWT }> {
  const jwt = authOptions.callbacks?.jwt as unknown as (a: Args) => Promise<JWT>;
  const session = authOptions.callbacks?.session as unknown as (a: Args) => Promise<Session>;
  const token = await jwt({
    token: { ...cookie },
    ...(update !== undefined ? { trigger: "update", session: update } : {}),
  });
  return { cookie: token, session: await session({ session: { user: {} }, token }) };
}
