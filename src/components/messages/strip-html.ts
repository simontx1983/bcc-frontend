/**
 * PeepSo stores message bodies in `wp_posts.post_content`, which can
 * contain filtered HTML. The server's inbox preview is plain text already,
 * but full bodies aren't stripped on the wire. The thread strips tags here
 * so a stray `<a>` from a paste doesn't show as markup. The result is only
 * ever rendered as React text.
 *
 * One pass already leaves no complete tag: every `<` with a `>` somewhere
 * after it is consumed. The replace still runs until the string stops
 * changing, because that's the form code scanning recognises; the loop
 * changes no output. A `<` with no `>` after it isn't a tag and stays, as
 * in "I <3 you".
 */
export function stripHtml(html: string): string {
  let text = html;
  let previous: string;
  do {
    previous = text;
    text = text.replace(/<[^>]*>/g, "");
  } while (text !== previous);
  return text;
}
