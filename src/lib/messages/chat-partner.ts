/**
 * Whom "More actions" in an open conversation is about: the one other person
 * in it.
 *
 * After a block, in either direction, the server sends `peer: null`, but the
 * messages keep their author. So the person is also found through what they
 * wrote; the reader can report somebody who has blocked them, and unblock
 * somebody they blocked.
 *
 * ⛔ Nothing here may tell the reader that they were blocked. `blocked` is
 * about the reader's own block alone, which the server marks on the message.
 */

import type { ConversationDetail, MessageItem, MessageUserMini } from "@/lib/api/types";

export interface ChatPartner {
  person: MessageUserMini;
  /** The reader has blocked them. */
  blocked: boolean;
}

/**
 * null: nobody known here, as with a deleted account.
 * "several": more than one other person. A group that has shrunk to two is no
 * longer sent as a group, and may not be offered as a chat with one person.
 */
export function chatPartner(
  chat: Pick<ConversationDetail, "is_group" | "peer">,
  items: ReadonlyArray<Pick<MessageItem, "author" | "sender_blocked_by_viewer">>,
  viewerId: number | null,
): ChatPartner | "several" | null {
  if (viewerId === null) return null;
  if (chat.is_group) return "several";

  const others = new Map<number, ChatPartner>();
  if (chat.peer !== null && chat.peer.id !== viewerId) {
    others.set(chat.peer.id, { person: chat.peer, blocked: false });
  }
  for (const { author, sender_blocked_by_viewer } of items) {
    if (author === null || author.id === viewerId) continue;
    // Oldest first, so the newest message decides: pages the reader loaded
    // earlier keep the mark from before. With a `peer` there is no block. The
    // server marks everybody's messages when it can't read the blocks.
    others.set(author.id, { person: author, blocked: chat.peer === null && sender_blocked_by_viewer });
  }
  if (others.size > 1) return "several";
  const [only] = others.values();
  return only !== undefined && only.person.handle !== "" ? only : null;
}
