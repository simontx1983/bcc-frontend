/**
 * What the reader's blocks do to an open conversation.
 *
 * The server swaps the text of a blocked member's messages and leaves the
 * member out of `participants`, so what was read before a block and what was
 * read after it can't stand side by side. Older messages can't be put right
 * here either; they have to be read again.
 */

import {
  BLOCKED_SENDER_PLACEHOLDER,
  type ConversationThreadResponse,
  type MessageItem,
} from "@/lib/api/types";

type Read = Pick<ConversationThreadResponse, "conversation" | "items">;

/**
 * Were `older` messages, which came with `before`, read under other blocks
 * than `now`? It shows by the marks on the same author's messages, and for an
 * author without any in `now`, by who still takes part.
 */
export function blocksChanged(older: readonly MessageItem[], before: Read, now: Read): boolean {
  const marks = new Map(now.items.map((m) => [m.author?.id, m.sender_blocked_by_viewer]));
  const took = new Set(before.conversation.participants.map((p) => p.id));
  const takes = new Set(now.conversation.participants.map((p) => p.id));
  return older.some(({ author, sender_blocked_by_viewer }) => {
    if (author === null) return false;
    const mark = marks.get(author.id);
    return (
      (mark !== undefined && mark !== sender_blocked_by_viewer) ||
      took.has(author.id) !== takes.has(author.id)
    );
  });
}

/**
 * The conversation as the server sends it once the reader has blocked
 * `userId`. For the moment until it has been read again, and for when that
 * read fails.
 */
export function withBlocked<T extends Read>(thread: T, userId: number): T {
  const { conversation, items } = thread;
  const here =
    conversation.peer?.id === userId ||
    conversation.participants.some((p) => p.id === userId) ||
    items.some((m) => m.author?.id === userId);
  if (!here) return thread;
  return {
    ...thread,
    conversation: {
      ...conversation,
      participants: conversation.participants.filter((p) => p.id !== userId),
      peer: conversation.peer?.id === userId ? null : conversation.peer,
    },
    items: items.map((m) =>
      m.author?.id === userId
        ? { ...m, body: BLOCKED_SENDER_PLACEHOLDER, sender_blocked_by_viewer: true }
        : m,
    ),
  };
}
