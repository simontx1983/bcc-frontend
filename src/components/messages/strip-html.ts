/**
 * Takes PeepSo's tags out of a message body, for example the `<a>` around a
 * web address. The result is only ever rendered as React text.
 *
 * Only a COMPLETE tag goes: `<` or `</`, a letter, and a `>` with no other
 * `<` before it. That is PeepSo's own rule for what it keeps as a tag; every
 * other `<` somebody types is saved as `&lt;`. A server that sends the text
 * already decoded has "5 < 6 and 7 > 3" in the body, and all of it stays.
 *
 * The replace runs until the string stops changing, so no complete tag is
 * left behind when one was split by another.
 */
export function stripHtml(html: string): string {
  let text = html;
  let previous: string;
  do {
    previous = text;
    text = text.replace(/<\/?[a-zA-Z][^<>]*>/g, "");
  } while (text !== previous);
  return text;
}
