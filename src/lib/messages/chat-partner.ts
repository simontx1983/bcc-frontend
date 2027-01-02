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
 * When it couldn't read the blocks it marks everybody's, and says so in
 * `can_reply`; then nothing here reads as a block.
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
  chat: Pick<ConversationDetail, "is_group" | "peer" | "can_reply">,
  items: ReadonlyArray<Pick<MessageItem, "author" | "sender_blocked_by_viewer">>,
  viewerId: number | null,
): ChatPartner | "several" | null {
  if (viewerId === null) return null;
  if (chat.is_group) return "several";

  const blocksKnown = chat.can_reply?.reason_code !== "unavailable";
  const others = new Map<number, ChatPartner>();
  if (chat.peer !== null && chat.peer.id !== viewerId) {
    others.set(chat.peer.id, { person: chat.peer, blocked: false });
  }
  for (const { author, sender_blocked_by_viewer } of items) {
    if (author === null || author.id === viewerId) continue;
    // Oldest first, so the newest message decides: pages the reader loaded
    // earlier keep the mark from before. With a `peer` there is no block.
    others.set(author.id, {
      person: author,
      blocked: chat.peer === null && blocksKnown && sender_blocked_by_viewer,
    });
  }
  if (others.size > 1) return "several";
  const [only] = others.values();
  return only !== undefined && only.person.handle !== "" ? only : null;
}
