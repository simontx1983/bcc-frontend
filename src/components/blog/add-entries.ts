/**
 * Add what was typed or pasted into a chip field (tags, tickers) to its list.
 *
 * Commas and spaces part one entry from the next, so "staking, nodes" is two
 * tags and not "stakingnodes". Each part is cleaned by `normalize`; empty
 * ones and ones already in the list are left out, and the list stops at
 * `max`. Returns `list` itself when nothing was added.
 */
export function addEntries(
  list: string[],
  text: string,
  normalize: (raw: string) => string,
  max: number,
): string[] {
  const next = [...list];
  for (const part of text.split(ENTRY_BREAK)) {
    const entry = normalize(part);
    if (entry === "" || next.includes(entry)) continue;
    if (next.length >= max) break;
    next.push(entry);
  }
  return next.length === list.length ? list : next;
}

/** What parts two entries. */
export const ENTRY_BREAK = /[\s,]+/;
