/**
 * The post box's text while it is being written: the words as the member sees
 * them, and which parts of them are mentions. A mention reads "@Mara Quinn" in
 * the box; the token the server stores (`buildMentionToken`) is only written
 * by `draftToWire`, when the post is sent or measured.
 *
 * A textarea holds plain text only, so each edit moves the mentions along
 * (`editDraft`). One that is changed is no longer a mention: what's left of it
 * is ordinary text. When the name comes back whole (cut and pasted, brought
 * back with Ctrl+Z, or repaired) it is a mention again (`relink`).
 */

import { buildMentionToken, MENTION_TOKEN_RE } from "@/lib/api/types";
import { mentionLabel } from "@/lib/format/stored-text";

interface PickedMember {
  userId: number;
  handle: string;
  displayName: string;
}

export interface DraftMention extends PickedMember {
  /** Where it stands in `text`, "@" included: `[start, end)`. */
  start: number;
  end: number;
}

export interface MentionDraft {
  text: string;
  /** In the order of the text, never overlapping. */
  mentions: readonly DraftMention[];
  /** Everyone picked while this post was written, each once. */
  picked: readonly PickedMember[];
  /** The draft before the last edit that cost a mention: what an undo brings back. */
  lost?: Pick<MentionDraft, "text" | "mentions"> | undefined;
}

export const EMPTY_DRAFT: MentionDraft = { text: "", mentions: [], picked: [] };

/** How a member reads in the box. */
const labelOf = (m: PickedMember) => mentionLabel(m.displayName.replace(/\s+/g, " ").trim() || m.handle);

/** A letter, digit or underscore: right behind a name, it makes it another name. */
const WORD = /[\p{L}\p{N}_]/u;

/**
 * Puts `insert` in place of `[from, to)`. A mention that is touched becomes
 * ordinary text, and so does one that gets letters right behind it, typed or
 * moved up by a deletion: "@Bo" with "bby" is "@Bobby", somebody else.
 */
function replaceRange(draft: MentionDraft, from: number, to: number, insert: string): MentionDraft {
  const { text, mentions } = draft;
  const shift = insert.length - (to - from);
  const behind = insert.charAt(0) || text.charAt(to);
  const kept = mentions.flatMap((m) => {
    if (m.end < from || (m.end === from && !WORD.test(behind))) return [m];
    if (m.start >= to) return [{ ...m, start: m.start + shift, end: m.end + shift }];
    return [];
  });
  return {
    ...draft,
    text: text.slice(0, from) + insert + text.slice(to),
    mentions: kept,
    ...(kept.length < mentions.length ? { lost: { text, mentions } } : {}),
  };
}

/**
 * Makes a picked member's name a mention again where the edit `[from, to)`
 * completed it. The whole name must be there, and nothing that makes it
 * another name or an address. Two picked members can share a name; the text
 * can't say which one is meant, so theirs stays ordinary text, unless the edit
 * brought back exactly the text that was there (`lost`).
 */
function relink(draft: MentionDraft, lost: MentionDraft["lost"], from: number, to: number): MentionDraft {
  const { text, picked } = draft;
  if (text === lost?.text) return { ...draft, mentions: lost.mentions };
  const mentions = [...draft.mentions];
  for (let at = text.indexOf("@"); at !== -1 && at < to; at = text.indexOf("@", at + 1)) {
    const matches = picked.filter((m) => {
      const end = at + labelOf(m).length;
      return end > from && text.startsWith(labelOf(m), at) && !WORD.test(text.charAt(end));
    });
    const longest = Math.max(...matches.map((m) => labelOf(m).length));
    const [member, namesake] = matches.filter((m) => labelOf(m).length === longest);
    if (member === undefined || namesake !== undefined || WORD.test(text.charAt(at - 1))) continue;
    const end = at + longest;
    if (mentions.some((m) => m.start < end && m.end > at)) continue;
    mentions.push({ ...member, start: at, end });
  }
  return { ...draft, mentions: mentions.sort((a, b) => a.start - b.start) };
}

/**
 * The draft after the member changed the text to `next`, with the caret at
 * `caret` afterwards. The caret says which of two equal letters was typed.
 *
 * Deleting any part of a mention deletes the whole of it, so a name that no
 * longer works as a mention is never left behind. `caret` in the answer is
 * where the caret belongs.
 *
 * A single typed letter never makes a mention: a name written by hand notifies
 * nobody. One exception: the space (or comma) that a deletion took from behind
 * a mention, put back in the same place, brings that mention back.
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

  if (insert !== "" || from === to) {
    const edited = replaceRange(draft, from, to, insert);
    // The whole text, not only the place: another text can be as long up to here.
    const parted =
      edited.text === draft.lost?.text &&
      WORD.test(text.charAt(from)) &&
      draft.lost.mentions.some((m) => m.end === from);
    return {
      draft: insert.length > 1 || parted ? relink(edited, draft.lost, from, from + insert.length) : edited,
      caret,
    };
  }

  for (const m of mentions) {
    if (m.start < to && m.end > from) {
      from = Math.min(from, m.start);
      to = Math.max(to, m.end);
    }
  }
  return { draft: relink(replaceRange(draft, from, to, ""), draft.lost, from, from), caret: from };
}

/** Puts a mention and a space in place of `[from, to)`, the "@" and the letters typed to find it. */
export function insertMention(
  draft: MentionDraft,
  from: number,
  to: number,
  member: { user_id: number; handle: string; display_name: string },
): { draft: MentionDraft; caret: number } {
  const picked: PickedMember = { userId: member.user_id, handle: member.handle, displayName: member.display_name };
  const label = labelOf(picked);
  const edited = replaceRange(draft, from, to, `${label} `);
  const mention: DraftMention = { ...picked, start: from, end: from + label.length };
  return {
    draft: {
      ...edited,
      mentions: [...edited.mentions, mention].sort((a, b) => a.start - b.start),
      lost: undefined, // a new pick: the text from before may now mean somebody else
      picked: [...draft.picked.filter((m) => m.userId !== picked.userId), picked],
    },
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

/**
 * The text as it is sent. The server's 500 characters count this text, tokens
 * included. A token carries the handle, not the member's name.
 */
export function draftToWire(draft: MentionDraft): string {
  return writeMentions(draft, (m) => buildMentionToken(m.userId, m.handle));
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
