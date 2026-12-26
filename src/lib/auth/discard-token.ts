/**
 * Switch off a token that nobody here will use: one that arrived after its
 * member left, or that could not be put in the session before a sign-out.
 *
 * Best effort, never throws, and never waits long: a caller may be holding
 * the session lock. The token also ends by itself.
 */

import { clientEnv } from "@/lib/env";

const TIMEOUT_MS = 5_000;

export async function discardToken(token: string): Promise<void> {
  try {
    await fetch(`${clientEnv.BCC_API_URL}/wp-json/bcc/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      // Goes on even if the page is left meanwhile.
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    // Nothing more to do here.
  }
}
