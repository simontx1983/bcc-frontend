/**
 * The post box's text while it is being written: the words as the member sees
 * them, and which parts of them are mentions. A mention reads "@Mara Quinn" in
 * the box; the token the server stores (`buildMentionToken`) is only written
 * by `draftToWire`, when the post is sent or measured.
 *
 * A textarea holds plain text only, so each edit moves the mentions along
 * (`editDraft`). One that is changed is no longer a mention: what's left of it
 * is ordinary text.
 */

import { buildMentionToken, MENTION_TOKEN_RE } from "@/lib/api/types";

export interface DraftMention {
  /** Where it stands in `text`, "@" included: `[start, end)`. */
  start: number;
  end: number;
  userId: number;
  handle: string;
  displayName: string;
}

export interface MentionDraft {
  text: string;
  /** In the order of the text, never overlapping. */
  mentions: readonly DraftMention[];
}

export const EMPTY_DRAFT: MentionDraft = { text: "", mentions: [] };

/** Puts `insert` in place of `[from, to)`. A mention that is touched becomes ordinary text. */
function replaceRange({ text, mentions }: MentionDraft, from: number, to: number, insert: string): MentionDraft {
  const shift = insert.length - (to - from);
  return {
    text: text.slice(0, from) + insert + text.slice(to),
    mentions: mentions.flatMap((m) => {
      if (m.end <= from) return [m];
      if (m.start >= to) return [{ ...m, start: m.start + shift, end: m.end + shift }];
      return [];
    }),
  };
}

/**
 * The draft after the member changed the text to `next`, with the caret at
 * `caret` afterwards. The caret says which of two equal letters was typed.
 *
 * Deleting any part of a mention deletes the whole of it, so a name that no
 * longer works as a mention is never left behind. `caret` in the answer is
 * where the caret belongs.
 */
export function editDraft(draft: MentionDraft, next: string, caret: number): { draft: MentionDraft; caret: number } {
  const { text, mentions } = draft;
  const shorter = Math.min(text.length, next.length);
  let after = 0;
  while (
    after < Math.min(shorter, next.length - caret) &&
    text[text.length - 1 - after] === next[next.length - 1 - after]
  ) {
    after += 1;
  }
  let from = 0;
  while (from < shorter - after && text[from] === next[from]) from += 1;
  let to = text.length - after;
  const insert = next.slice(from, next.length - after);

  if (insert !== "" || from === to) return { draft: replaceRange(draft, from, to, insert), caret };

  for (const m of mentions) {
    if (m.start < to && m.end > from) {
      from = Math.min(from, m.start);
      to = Math.max(to, m.end);
    }
  }
  return { draft: replaceRange(draft, from, to, ""), caret: from };
}

/** Puts a mention and a space in place of `[from, to)`, the "@" and the letters typed to find it. */
export function insertMention(
  draft: MentionDraft,
  from: number,
  to: number,
  member: { user_id: number; handle: string; display_name: string },
): { draft: MentionDraft; caret: number } {
  const label = `@${member.display_name.replace(/\s+/g, " ").trim() || member.handle}`;
  const { text, mentions } = replaceRange(draft, from, to, `${label} `);
  const mention: DraftMention = {
    start: from,
    end: from + label.length,
    userId: member.user_id,
    handle: member.handle,
    displayName: member.display_name,
  };
  return {
    draft: { text, mentions: [...mentions, mention].sort((a, b) => a.start - b.start) },
    caret: mention.end + 1,
  };
}

function writeMentions({ text, mentions }: MentionDraft, write: (mention: DraftMention) => string): string {
  let out = "";
  let cursor = 0;
  for (const m of mentions) {
    out += text.slice(cursor, m.start) + write(m);
    cursor = m.end;
  }
  return out + text.slice(cursor);
}

/** The text as it is sent. The server's 500 characters count this text, tokens included. */
export function draftToWire(draft: MentionDraft): string {
  return writeMentions(draft, (m) => buildMentionToken(m.userId, m.displayName));
}

/**
 * The text as prose, for an article: a mention is `@handle`. A token somebody
 * pasted in has no handle here and reads as the name written inside it.
 */
export function draftToProse(draft: MentionDraft): string {
  return writeMentions(draft, (m) => `@${m.handle}`).replace(
    MENTION_TOKEN_RE,
    (_token, _id: string, name: string) => `@${name}`,
  );
}
