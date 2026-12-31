/**
 * Does a searched text hold a whole address on a chain? Then it stays out of
 * our own page address (lib/directory/validator-list-url).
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
