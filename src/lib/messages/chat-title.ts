/**
 * What a conversation is called, in the inbox and at the top of the thread.
 *
 * With nobody else to show, the server sends `peer: null` and the reader as
 * the only participant. The reader's own name must not become the title then.
 *
 * ⛔ One title for every reason. The other person may have deleted their
 * account, or one of the two blocked the other, and nothing here may tell the
 * reader that they were blocked. A second title for deleted accounts
 * (`peer_deleted`, contract §4.19) would leave this one to blocks alone.
 */

import type { ConversationDetail, MessageUserMini } from "@/lib/api/types";

type Chat = Pick<ConversationDetail, "is_group" | "participants" | "peer">;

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
export const TITLE_WITHOUT_PEOPLE = "Conversation";
