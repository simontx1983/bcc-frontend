/**
 * The server refused a write because the member hasn't answered the one
 * question yet (components/auth/TermsQuestion). The API clients raise this
 * window event, since the refusal can come from any form on the page;
 * TermsQuestion listens and brings up its panel.
 */

import { isTermsPending } from "@/lib/api/errors";

export const TERMS_QUESTION_EVENT = "bcc:terms-question";

/** Raise the event when `err` is that refusal. Returns the error, to be thrown. */
export function noteTermsQuestion<E>(err: E): E {
  if (typeof window !== "undefined" && isTermsPending(err)) {
    window.dispatchEvent(new Event(TERMS_QUESTION_EVENT));
  }
  return err;
}
