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

/**
 * Where a picture goes when it arrives while the writer is typing at `at`:
 * after the paragraph they are in, so it splits nothing. On an empty line
 * there is nothing to split, and it goes right there.
 */
export function placeWhileTyping(text: string, at: number): { at: number; onEmptyLine: boolean } {
  const lineStart = at === 0 ? 0 : text.lastIndexOf("\n", at - 1) + 1;
  const nextBreak = text.indexOf("\n", at);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  if (text.slice(lineStart, lineEnd).trim() === "") return { at, onEmptyLine: true };
  const gap = /\n[ \t]*\n/g;
  gap.lastIndex = lineEnd;
  return { at: gap.exec(text)?.index ?? text.length, onEmptyLine: false };
}

/** The text without its pictures: an address and a description are not words of the article. */
export function withoutPictures(text: string): string {
  return text.replace(/!\[[^\]\n]{0,500}\]\([^)\n]{0,2000}\)/g, " ");
}
