/**
 * NextAuth route handler (App Router).
 *
 * Stays deliberately thin — all config lives in @/lib/auth.ts so
 * server components can import authOptions without dragging this
 * route handler into their bundle.
 */

import NextAuth from "next-auth";

import { authOptions } from "@/lib/auth";
import { withoutSessionRewrite } from "@/lib/auth/session-read-cookie";

const handler = NextAuth(authOptions) as (...args: unknown[]) => Promise<Response>;

/** Reading the session must not write it: see lib/auth/session-read-cookie. */
async function GET(...args: unknown[]): Promise<Response> {
  return withoutSessionRewrite(args[0] as Request, await handler(...args));
}

export { GET, handler as POST };
