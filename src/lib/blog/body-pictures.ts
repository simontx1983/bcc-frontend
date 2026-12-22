/**
 * Pictures in an article's markdown text: writing one, putting it in at the
 * cursor, and leaving them out of the word count.
 */

/**
 * The markdown for one uploaded picture. The description is plain words, so
 * the characters that would end it early are swapped for plain ones. A
 * backslash can't protect them: the server drops backslashes when it saves.
 */
export function pictureMarkup(url: string, description: string): string {
  const words = description
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/`/g, "'")
    .replace(/[\\<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return `![${words}](${url})`;
}

/** `block` put into `text` as a paragraph of its own, and where the cursor goes after it. */
export function insertBlock(text: string, at: number, block: string): { text: string; cursor: number } {
  const position = Math.min(Math.max(0, at), text.length);
  const before = text.slice(0, position);
  const after = text.slice(position);
  const lead = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const trail = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const inserted = lead + block + trail;
  return { text: before + inserted + after, cursor: position + inserted.length };
}

/** The text without its pictures: an address and a description are not words of the article. */
export function withoutPictures(text: string): string {
  return text.replace(/!\[[^\]\n]{0,500}\]\([^)\n]{0,2000}\)/g, " ");
}
