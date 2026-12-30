/**
 * What the pages that mail or check a code say about a limit and about a
 * wrong code. One place, so every page says the same.
 */

import { tryAgain } from "@/lib/api/errors";
import { formatWaitDuration } from "@/lib/format";

/** A code that is wrong, too old, or replaced by a newer one. */
export const WRONG_OR_OLD_CODE = "That code is wrong or has expired. Try again, or press Resend code.";

/** The server won't mail another code yet. */
export function codeMailLimitCopy(err: unknown): string {
  return `We can't send another code yet. Check your spam folder, or ${tryAgain(err)}.`;
}

/** Too many codes were tried. */
export function codeTriesLimitCopy(err: unknown): string {
  return `Too many attempts. ${tryAgain(err, "Try again")}.`;
}

/** A resend button's label while it rests: "Resend in 45s", "Resend in 12 minutes". */
export function resendInLabel(secondsLeft: number): string {
  return `Resend in ${secondsLeft > 60 ? formatWaitDuration(secondsLeft) : `${String(secondsLeft)}s`}`;
}
