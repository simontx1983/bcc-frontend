"use client";

/**
 * useReplyInConversation — POST /me/conversations/{id}/messages (§4.19).
 *
 * Composer's submit handler. On success: invalidate the conversation
 * thread (so the new message surfaces) + the inbox roots (so the row's
 * preview + last_activity update), and the badges while messages are unread.
 */

import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";

import { replyInConversation } from "@/lib/api/messages-endpoints";
import type { BadgesResponse, BccApiError, SendMessageResponse } from "@/lib/api/types";
import { BADGES_QUERY_KEY_ROOT } from "@/hooks/useBadges";
import { CONVERSATIONS_QUERY_KEY_ROOT } from "@/hooks/useConversations";
import { CONVERSATION_QUERY_KEY_ROOT } from "@/hooks/useConversation";

export interface ReplyVariables {
  conversationId: number;
  body: string;
}

export function useReplyInConversationMutation(
  options: Omit<
    UseMutationOptions<SendMessageResponse, BccApiError, ReplyVariables>,
    "mutationFn"
  > = {},
) {
  const queryClient = useQueryClient();

  return useMutation<SendMessageResponse, BccApiError, ReplyVariables>({
    mutationFn: ({ conversationId, body }) => replyInConversation(conversationId, body),
    ...options,
    onSuccess: (...args) => {
      const [, variables] = args;
      void queryClient.invalidateQueries({
        queryKey: [...CONVERSATION_QUERY_KEY_ROOT, variables.conversationId],
      });
      void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_QUERY_KEY_ROOT });
      // Reading the conversation again may have cleared unread messages, so
      // a badge that shows some is asked at once. At 0 it can wait:
      // a message of one's own never counts as unread, and the poll beside
      // an open conversation comes within 10 s anyway. That poll also brings
      // what the read above may have missed: somebody else's message that
      // was stored a moment after it. ⛔ So the read it starts is needed,
      // even when the newest message is one's own.
      void queryClient.invalidateQueries({
        queryKey: BADGES_QUERY_KEY_ROOT,
        predicate: ({ state }) => (state.data as BadgesResponse | undefined)?.messages_unread !== 0,
      });
      return options.onSuccess?.(...args);
    },
  });
}
