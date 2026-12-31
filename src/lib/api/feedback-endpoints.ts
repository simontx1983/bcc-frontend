/** POST /bcc/v1/me/feedback: a member's message to the team. */

import { bccFetchAsClient } from "@/lib/api/client";

export type FeedbackKind = "good" | "bad" | "ugly" | "idea";

/** What the form adds by itself. A value it can't read is null. */
export interface FeedbackContext {
  path: string | null;
  device: "phone" | "tablet" | "computer" | null;
  browser: "chrome" | "safari" | "firefox" | "edge" | "opera" | "samsung" | null;
  /** The main version only. */
  browser_version: number | null;
  window_width: number | null;
  window_height: number | null;
  theme: "light" | "dark" | null;
  site_version: string | null;
}

export interface SendFeedbackRequest {
  kind: FeedbackKind;
  message: string;
  follow_up: string | null;
  may_message: boolean;
  /** One per message: sending the same one again is not a second message. */
  client_key: string;
  context: FeedbackContext;
}

export interface SendFeedbackResponse {
  received: true;
}

export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_FOLLOW_UP_MAX = 500;

export function sendFeedback(request: SendFeedbackRequest): Promise<SendFeedbackResponse> {
  return bccFetchAsClient<SendFeedbackResponse>("me/feedback", {
    method: "POST",
    body: request,
    onlyAsShownMember: true,
  });
}
