/**
 * §4.19 typed client for the Direct Messages REST surface.
 *
 * Sibling shape to `messages-prefs-endpoints.ts` — every call rides
 * `bccFetchAsClient`, which auto-attaches the Bearer JWT + handles
 * the canonical envelope (data / error). Auth is required on every
 * route; anonymous calls return `bcc_unauthorized 401`.
 */

import { bccFetchAsClient } from "@/lib/api/client";
import type {
  ConversationListResponse,
  ConversationThreadResponse,
  QueuedMessagesResponse,
  RevealedMessageResponse,
  SendMessageResponse,
  StartConversationRequest,
  StartConversationResponse,
} from "@/lib/api/types";

export interface ListConversationsParams {
  page?: number;
  perPage?: number;
}

export function listConversations(
  params: ListConversationsParams = {},
  signal?: AbortSignal,
): Promise<ConversationListResponse> {
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.perPage !== undefined) search.set("per_page", String(params.perPage));
  const qs = search.toString();
  const path = `me/conversations${qs !== "" ? `?${qs}` : ""}`;
  const init: { method: "GET"; signal?: AbortSignal } = { method: "GET" };
  if (signal !== undefined) init.signal = signal;
  return bccFetchAsClient<ConversationListResponse>(path, init);
}

/**
 * GET /me/queued-messages — the viewer's pending pre-claim validator
 * messages (the "Queued" tab). See QueuedMessagesResponse.
 */
export function listQueuedMessages(
  params: ListConversationsParams = {},
  signal?: AbortSignal,
): Promise<QueuedMessagesResponse> {
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.perPage !== undefined) search.set("per_page", String(params.perPage));
  const qs = search.toString();
  const path = `me/queued-messages${qs !== "" ? `?${qs}` : ""}`;
  const init: { method: "GET"; signal?: AbortSignal } = { method: "GET" };
  if (signal !== undefined) init.signal = signal;
  return bccFetchAsClient<QueuedMessagesResponse>(path, init);
}

/**
 * POST /me/conversations — start a 1-on-1 OR append to the existing
 * 1-on-1 between sender and recipient. Backend's find-or-create
 * guarantees idempotency: the response's `is_new_conversation`
 * surfaces which path ran (the frontend uses it to decide whether to
 * navigate to a new id or reuse the current view).
 *
 * The request addresses EITHER a member (`recipient_id`) or a page
 * (`page_id`) — never both. When a `page_id` resolves to a page with
 * no verified operator, the server parks the message and answers with
 * the `QueuedMessageResponse` variant instead; callers must narrow the
 * union before reaching for `conversation_id`.
 */
export function startConversation(
  request: StartConversationRequest,
): Promise<StartConversationResponse> {
  return bccFetchAsClient<StartConversationResponse>("me/conversations", {
    method: "POST",
    body: request,
    onlyAsShownMember: true,
  });
}

export interface GetConversationParams {
  page?: number;
  perPage?: number;
}

/**
 * GET /me/conversations/{id}/messages — paginated thread. The server
 * also marks every unread message in the conversation as viewed for
 * the current user as a side-effect of this read (typical "open thread
 * → mark read" stays one round-trip).
 */
export function getConversation(
  id: number,
  params: GetConversationParams = {},
  signal?: AbortSignal,
): Promise<ConversationThreadResponse> {
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.perPage !== undefined) search.set("per_page", String(params.perPage));
  const qs = search.toString();
  const path = `me/conversations/${id}/messages${qs !== "" ? `?${qs}` : ""}`;
  const init: { method: "GET"; signal?: AbortSignal } = { method: "GET" };
  if (signal !== undefined) init.signal = signal;
  return bccFetchAsClient<ConversationThreadResponse>(path, init);
}

/**
 * GET /me/conversations/{id}/messages/{message_id}/reveal — fetch the
 * withheld body of a message from a sender the viewer has blocked.
 * Read-only: it never unblocks or records anything. Call it only via
 * `useRevealBlockedMessages`, which decides whether a fetch is needed.
 */
export function getRevealedMessage(
  conversationId: number,
  messageId: number,
  signal?: AbortSignal,
): Promise<RevealedMessageResponse> {
  const path = `me/conversations/${conversationId}/messages/${messageId}/reveal`;
  const init: { method: "GET"; signal?: AbortSignal } = { method: "GET" };
  if (signal !== undefined) init.signal = signal;
  return bccFetchAsClient<RevealedMessageResponse>(path, init);
}

export function replyInConversation(
  id: number,
  body: string,
): Promise<SendMessageResponse> {
  return bccFetchAsClient<SendMessageResponse>(`me/conversations/${id}/messages`, {
    method: "POST",
    body: { body },
    onlyAsShownMember: true,
  });
}
