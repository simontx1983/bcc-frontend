/**
 * What a conversation is called, in the inbox and at the top of the thread.
 *
 * With nobody else to show, the server sends `peer: null` and the reader as
 * the only participant. The reader's own name must not become the title then.
 *
 * ⛔ "Deleted member" only when the server says so. Everything else is
 * "Conversation", with no reason given: the other person may have blocked the
 * reader, and nothing here may tell them that (contract §4.19).
 */

import type { ConversationDetail, MessageUserMini } from "@/lib/api/types";

type Chat = Pick<ConversationDetail, "is_group" | "participants" | "peer" | "peer_deleted">;

export const personName = (person: MessageUserMini): string =>
  person.display_name !== "" ? person.display_name : person.handle;

/** The people the title names: the other person, or everybody in a group. Empty when nobody else is there. */
export function peopleInTitle(chat: Chat): MessageUserMini[] {
  if (chat.is_group) {
    // The reader is always one of them, so one alone is the reader.
    return chat.participants.length > 1 ? chat.participants.filter((person) => personName(person) !== "") : [];
  }
  return chat.peer !== null && personName(chat.peer) !== "" ? [chat.peer] : [];
}

/** The title when `peopleInTitle` is empty. */
export function titleWithoutPeople(chat: Chat): string {
  return !chat.is_group && chat.peer_deleted === true ? "Deleted member" : "Conversation";
}
