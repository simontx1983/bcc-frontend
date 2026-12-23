/**
 * The error code an auth form keys its copy on (UI audit B-09).
 *
 * bccFetch turns every answer from the server into a BccApiError, but a
 * request that never reaches the server rejects from `fetch` itself with a
 * TypeError ("Failed to fetch" in Chrome, "Load failed" in Safari,
 * "NetworkError …" in Firefox). The forms read anything that wasn't a
 * BccApiError as `bcc_unknown`, so a dropped connection said "Sign-in
 * failed … contact support", which sends the visitor the wrong way.
 *
 * Named here, for the auth forms only, instead of in bccFetch: changing
 * what bccFetch throws would change it for every caller (82 of them check
 * `instanceof BccApiError`), and an aborted request (a DOMException, not
 * a TypeError) must keep its own type there. `bcc_network_error` is the
 * code the wallet sign-in already uses for the same failure (lib/auth.ts).
 */

import { BccApiError } from "@/lib/api/types";

export const NETWORK_ERROR_CODE = "bcc_network_error";

export const NETWORK_ERROR_COPY = "Couldn't reach BCC. Check your connection and try again.";

export function authErrorCode(err: unknown): string {
  if (err instanceof BccApiError) return err.code;
  if (err instanceof TypeError) return NETWORK_ERROR_CODE;
  return "bcc_unknown";
}
