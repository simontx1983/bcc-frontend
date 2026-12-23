/**
 * The description a validator's operator writes about themselves: what the
 * page shows and the words around it. The text is theirs, not ours, and the
 * page says so. Plain text only: it is stored sanitised, entities and all,
 * so it is decoded here and rendered as a text node, never as markup.
 */

import { decodeHtmlEntities } from "@/lib/format/stored-text";

/** The server's limit, counted in characters. */
export const OPERATOR_BIO_MAX = 1000;

export const OPERATOR_DESCRIPTION_COPY = {
  heading: "From the operator",
  note: "Written by this validator's operator. Blue Collar Crypto has not checked it.",
  emptyPrompt: "Tell delegators who you are and how you run this validator.",
  add: "Add a description",
  edit: "Edit description",
  showAll: "Show all",
  showLess: "Show less",
} as const;

/** The editor's place on the operator's dashboard. */
export const OPERATOR_DESCRIPTION_ANCHOR = "your-description";
export const OPERATOR_DESCRIPTION_HREF = `/me/validator-pages#${OPERATOR_DESCRIPTION_ANCHOR}`;

export function readOperatorText(stored: string | null | undefined): string {
  return decodeHtmlEntities(stored ?? "").replace(/\r\n?/g, "\n").trim();
}

/** Characters as the server counts them, not UTF-16 units. */
export function operatorTextLength(text: string): number {
  return [...text].length;
}

/** A phone shows this many lines before "Show all". */
const FOLD_LINES = 6;
/** Characters on one line of the narrowest screen we support. */
const CHARS_PER_LINE = 32;

/**
 * Whether a phone would need more than the folded lines. It errs towards
 * folding, so text is never cut off without the button that opens it.
 */
export function needsFolding(text: string): boolean {
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(operatorTextLength(line) / CHARS_PER_LINE)), 0);
  return lines > FOLD_LINES;
}
