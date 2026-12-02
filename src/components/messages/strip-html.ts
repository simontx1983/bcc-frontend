/**
 * PeepSo stores message bodies in `wp_posts.post_content`, which can
 * contain filtered HTML. The server's inbox preview is plain text already,
 * but full bodies aren't stripped on the wire. The thread strips tags here
 * so a stray `<a>` from a paste doesn't show as markup. The result is only
 * ever rendered as React text.
 *
 * The replace runs until the string stops changing, so removing one tag
 * can never leave another behind. A `<` with no `>` after it isn't a tag
 * and stays, as in "I <3 you".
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
