/**
 * Does a searched text hold a whole address on a chain? Then it stays out of
 * our own page addresses (hooks/useHeldSearch, lib/search/held-text).
 *
 * Wider than what the server searches by, on purpose: a pasted address often
 * has something around it (quotes, a link in front, a character too many).
 * The shortest addresses have 32 letters and digits in a row; a name that
 * long would still be searched and only lose its shareable link.
 */
const WHOLE_ADDRESS = /[a-z0-9]{32}|[a-z0-9_-]\.near(?![a-z0-9])/i;

export function holdsWholeAddress(text: string): boolean {
  return WHOLE_ADDRESS.test(text);
}

/**
 * Must this searched text stay out of the URL? A whole address does, and so
 * does a piece of it, left over while somebody shortens or empties the box.
 * `lastAddress` keeps the address searched last, until another text is.
 */
export function staysOutOfUrl(text: string, lastAddress: { current: string }): boolean {
  const searched = text.trim();
  if (holdsWholeAddress(searched)) {
    lastAddress.current = searched;
    return true;
  }
  if (searched !== "" && lastAddress.current.includes(searched)) return true;
  lastAddress.current = "";
  return false;
}
