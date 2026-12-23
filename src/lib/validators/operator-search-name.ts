/**
 * An operator's name as our search text writes it: a page's <title>, its
 * description and its share card. The page itself always shows the name in
 * full.
 *
 * Operators type these names on chain, and some add a slogan ("100%
 * Uptime", "Lowest Commission"). In a search result that claim would stand
 * under our name, and we can't check it, so the parts of a name that make
 * one are left out (Phillip, 2026-12-16).
 *
 * The name is split at a bar, a spaced dash, brackets or an emoji, and only
 * the parts that hold a claim are dropped. Not "keep what comes before the
 * first bar": "GalaxyStaking - Neptune" and "GalaxyStaking - Saturn" are two
 * validators, and "NO! Fee to 2025 | melea.xyz" has its name last.
 *
 * ⚠ A WARNING STAYS WHOLE. "Please redelegate" or "Shutting down" is the
 * operator telling people to leave; a reader needs it. It comes back marked
 * as a notice, and the caller puts it in quotation marks.
 *
 * ⚠ BOTH WORD LISTS ARE KEPT BY HAND. A slogan in other words gets through
 * until someone adds it here, with a case in the test beside this file.
 */

/** The operator is telling people to leave. */
const NOTICE =
  /redel[ei]gat|re-delegat|relegate|shut(ting)?[ _]?down|decommission|sunset|discontinued|retiring|legacy|do not delegate|no longer/iu;

/** A part of a name that makes a claim or advertises something. */
const CLAIM =
  /\d\s?%|\*%|\bfees?\b|commission|uptime|insur|lowest|slash.?protect|airdrop|cash.?back|compound|\bpoints\b|claim drop|delegate for|stake ?drop|tedlotto|\brewards?\b|^restake( on)?$|guarant/iu;

/** The same claims with no separator before them, as whole phrases. */
const CLAIM_PHRASE =
  /^cash.?back to delegators\s+|\s+(100% )?slash.?protected$|\s+lowest fee$|\s+minimal commission$/iu;

const EMOJI =
  "(?:[0-9]\\uFE0F?\\u20E3|[\\u{1F000}-\\u{1F16F}\\u{1F1E6}-\\u{1F1FF}\\u{1F300}-\\u{1FAFF}\\u2300-\\u23FF\\u2600-\\u27BF\\u2B00-\\u2BFF\\uFE0F\\u200D])";

/** A bar, a spaced dash, a run of emoji, or a bracketed part; captured, so split() keeps it. */
const SEPARATOR = new RegExp(
  `(\\s*\\|\\s*|\\s+[-–—]\\s+|\\s*${EMOJI}(?:\\s*${EMOJI})*\\s*|\\s*\\([^)]*\\)\\s*)`,
  "u",
);

export interface OperatorSearchName {
  /** The name to write. Never empty: a name that is all claim stays as it is. */
  name: string;
  /** A warning from the operator, kept whole: quote it. */
  isNotice: boolean;
}

/** Whether the text holds a letter or a digit, so it reads as a name at all. */
export function hasLetters(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text);
}

export function operatorSearchName(rawName: string): OperatorSearchName {
  const name = rawName.replace(/\s+/gu, " ").trim();
  if (NOTICE.test(name)) return { name, isNotice: true };

  // split() with a capture group: even places are text, odd ones separators.
  const parts = name.split(SEPARATOR);
  let kept = "";
  let joiner = "";
  parts.forEach((part, index) => {
    if (index % 2 === 1) {
      const separator = part.trim();
      if (separator.startsWith("(")) {
        if (!CLAIM.test(separator) && hasLetters(separator)) {
          kept += `${kept === "" ? "" : " "}${separator}`;
        }
        joiner = " ";
      } else if (separator.includes("|")) {
        joiner = " | ";
      } else if (/[-–—]/u.test(separator)) {
        joiner = " - ";
      } else if (joiner.trim() === "") {
        joiner = " ";
      }
      return;
    }
    const text = part.trim().replace(CLAIM_PHRASE, "");
    if (!hasLetters(text) || CLAIM.test(text)) return;
    kept += `${kept === "" ? "" : joiner}${text}`;
    joiner = "";
  });

  kept = kept.replace(/\s+\//gu, "/").replace(/^[\s|\-–—/]+|[\s|\-–—/]+$/gu, "");
  if (hasLetters(kept)) return { name: kept, isNotice: false };

  const withoutEmoji = name.replace(new RegExp(EMOJI, "gu"), "").replace(/\s+/gu, " ").trim();
  return { name: hasLetters(withoutEmoji) ? withoutEmoji : name, isNotice: false };
}
