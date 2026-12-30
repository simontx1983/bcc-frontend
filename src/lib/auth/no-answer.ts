/**
 * "The server refused" and "nobody answered" are different things to tell a
 * visitor who is confirming an email or signing in. Only the second one may
 * pass on another try.
 *
 * Not `retryTransientRead` (lib/api/errors): that is for reads, and also
 * tries again after a rate limit and after an error our server reported
 * itself. Here both are final.
 */

import { isServiceUnavailable, transientRetryDelay } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";

/** What the API client calls an answer that isn't one of our server's (lib/api/client). */
const NOT_OUR_ANSWER_CODES: ReadonlySet<string> = new Set([
  "bcc_invalid_response",
  "bcc_unexpected_status",
  "bcc_invalid_envelope",
]);

/**
 * Our server said nothing about the request: it was never reached, the
 * answer got lost, something in front of it answered instead (the host's
 * database error page, a 502), or it said itself that it is unavailable.
 */
export function gotNoAnswer(err: unknown): boolean {
  if (!(err instanceof BccApiError)) return true;
  return NOT_OUR_ANSWER_CODES.has(err.code) || isServiceUnavailable(err);
}

/** The same, and the next try can go better: not after a 4xx from the host. */
function worthAnotherTry(err: unknown): boolean {
  // `fetch` rejects with a TypeError when the connection fails. Anything
  // else that isn't a BccApiError is a fault of our own.
  if (!(err instanceof BccApiError)) return err instanceof TypeError;
  const refusedByHost = err.status >= 400 && err.status < 500 && err.status !== 408;
  return gotNoAnswer(err) && !refusedByHost;
}

/**
 * Ask, and ask exactly once more when nobody answered, after 0.5 to 1.5
 * seconds. `onNoAnswer` runs before the pause: the first try may have worked
 * and only its answer got lost, so a refusal of the second one can be about
 * the first. `stillWanted` is asked after the pause (the page may be gone).
 */
export async function askOnceMore<T>(
  ask: () => Promise<T>,
  { onNoAnswer, stillWanted = () => true }: { onNoAnswer?: () => void; stillWanted?: () => boolean } = {},
): Promise<T> {
  try {
    return await ask();
  } catch (err) {
    if (!worthAnotherTry(err)) throw err;
    onNoAnswer?.();
    await new Promise((resolve) => setTimeout(resolve, transientRetryDelay(0, err)));
    if (!stillWanted()) throw err;
    return ask();
  }
}
