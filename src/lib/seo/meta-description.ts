/**
 * A meta description from text people wrote (a member's bio, a group's
 * description, an announcement's summary): one line, at most
 * META_DESCRIPTION_MAX characters, ending in "…" when the text is longer
 * (F-673). Search engines truncate past ~160 characters themselves,
 * mid-word and without saying so; this keeps the cut ours.
 *
 * The cut is `shortenName` from lib/format, the same grapheme-safe rule the
 * titles and share cards use, so an emoji or a flag is never split and a
 * trailing separator never precedes the ellipsis. Only the room differs.
 * It backs up to the last space only when that space lies at or after
 * half the room (80 of 160), so the cut lands at a word for ordinary
 * prose; a single token longer than that (a pasted URL, a hash) is cut
 * hard, mid-token, at the limit.
 *
 * Presentation only (§A2): nothing here reads or derives trust data.
 */

import { shortenName, stripUnshowable } from "@/lib/format";
import { decodeHtmlEntities } from "@/lib/format/stored-text";

/** The longest description emitted whole. */
export const META_DESCRIPTION_MAX = 160;

/**
 * What a person wrote (a bio, a post, a community's description) is a
 * description by itself from this length on. A shorter one is quoted inside
 * a sentence that says whose page it is.
 */
export const OWN_WORDS_MIN = 70;

/**
 * Text a person wrote, ready to quote: one line, its stored "&amp;" read as
 * "&", without the characters that don't show or that reorder the text after
 * them. "" when nothing is left.
 */
export function oneLine(text: string): string {
  // Line breaks become spaces before the control characters are dropped.
  return stripUnshowable(decodeHtmlEntities(text).replace(/\s+/g, " ")).replace(/\s+/g, " ").trim();
}

export function metaDescription(text: string, max: number = META_DESCRIPTION_MAX): string {
  return shortenName(oneLine(text), max);
}
