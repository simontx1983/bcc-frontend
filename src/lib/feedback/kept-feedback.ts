/**
 * Feedback that is written but not sent, kept in this browser tab, so
 * closing the window or looking something up doesn't lose it.
 *
 * sessionStorage, per viewer (`lib/auth/viewer-scope`), cleared at sign-out
 * (`lib/auth/viewer-storage`). Unknown and anonymous scopes neither read nor
 * write. Storage errors are swallowed: the worst case is that nothing is kept.
 */

import type { FeedbackKind } from "@/lib/api/feedback-endpoints";
import { ANON_SCOPE, scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";
import { FEEDBACK_KINDS } from "@/lib/feedback/copy";

export const FEEDBACK_DRAFT_KEY = "bcc.feedback.draft";

export interface FeedbackDraft {
  kind: FeedbackKind | null;
  message: string;
  /** Per kind: each has its own question. */
  followUps: Partial<Record<FeedbackKind, string>>;
  mayMessage: boolean;
  /**
   * Names this message once it has been sent. Sending it again after a lost
   * answer uses the same one, so it doesn't arrive twice; any change drops it.
   */
  clientKey: string | null;
}

export const EMPTY_FEEDBACK: FeedbackDraft = {
  kind: null,
  message: "",
  followUps: {},
  mayMessage: false,
  clientKey: null,
};

function keyFor(scope: ViewerScope): string | null {
  return scope === ANON_SCOPE ? null : scopedKey(FEEDBACK_DRAFT_KEY, scope);
}

export function readKeptFeedback(scope: ViewerScope): FeedbackDraft | null {
  const key = keyFor(scope);
  if (key === null) return null;
  try {
    const raw: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const kept = raw as Record<string, unknown>;
    const answers = (typeof kept["followUps"] === "object" ? kept["followUps"] : null) as Record<string, unknown> | null;
    const followUps: FeedbackDraft["followUps"] = {};
    for (const { kind } of FEEDBACK_KINDS) {
      const answer = answers?.[kind];
      if (typeof answer === "string") followUps[kind] = answer;
    }
    return {
      kind: FEEDBACK_KINDS.find((k) => k.kind === kept["kind"])?.kind ?? null,
      message: typeof kept["message"] === "string" ? kept["message"] : "",
      followUps,
      mayMessage: kept["mayMessage"] === true,
      clientKey: typeof kept["clientKey"] === "string" ? kept["clientKey"] : null,
    };
  } catch {
    return null;
  }
}

/** Replaces what is kept; null forgets it. */
export function keepFeedback(scope: ViewerScope, draft: FeedbackDraft | null): void {
  const key = keyFor(scope);
  if (key === null) return;
  try {
    if (draft === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Not kept. The text is still in the form.
  }
}
