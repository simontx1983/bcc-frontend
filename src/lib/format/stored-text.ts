/**
 * Text as PeepSo and WordPress store it, read as plain words: entities,
 * markup and §3.3.12 mentions. No component is imported here, so a title or a
 * description can use it without loading what a feed post renders with
 * (lib/format/mentions.tsx).
 */

import { MENTION_TOKEN_RE, type Mention } from "@/lib/api/types";

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/**
 * Comments read straight off PeepSo's `post_excerpt` column via raw SQL
 * (CommentRepository), bypassing every WordPress content-filter that
 * would normally reverse this on output: `add_comment` runs the body
 * through `htmlspecialchars()` (so `'` becomes the literal 6-character
 * string `&#039;`), and WordPress's own `wp_encode_emoji()` converts
 * 4-byte emoji into `&#x1f602;`-style hex entities for pre-utf8mb4 DB
 * compatibility. Feed posts don't go through either path (bcc-trust's
 * own write path), which is why only comments showed this. Decoding is
 * safe here because the result only ever reaches a plain-text React
 * node (Fragment), never `dangerouslySetInnerHTML` — a decoded `<script>`
 * substring still renders as inert text, not markup.
 */
export function decodeHtmlEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity[0] === "#") {
      const isHex = entity[1] === "x" || entity[1] === "X";
      const code = isHex ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      if (Number.isNaN(code)) return match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }
    return NAMED_HTML_ENTITIES[entity] ?? match;
  });
}

/** The markup PeepSo can leave in stored text: a link it made from an address, a line break. */
const STORED_TAG_RE = /<\/?(a|br|p|span|b|i|em|strong)\b[^>]*>/gi;

/** Repeated until nothing changes: taking a tag out can join the text around it into another one. */
function withoutStoredTags(text: string): string {
  let out = text;
  let before: string;
  do {
    before = out;
    out = out.replace(STORED_TAG_RE, (_tag, name: string) => (/^(br|p)$/i.test(name) ? " " : ""));
  } while (out !== before);
  return out;
}

/**
 * A mentioned member's shown name with one "@" in front. For a member without a
 * public name the server sends the handle as the name, "@" included.
 */
export function mentionLabel(displayName: string): string {
  return displayName.startsWith("@") ? displayName : `@${displayName}`;
}

/**
 * The text as a reader sees it, as one plain string: each mention is "@" and
 * the member's name today, and stored markup is dropped but not the words
 * inside it. A token the overlay doesn't cover (a member who is gone) is
 * dropped whole: the name written inside it is the one they had then.
 */
export function textWithMentions(text: string, mentions: Mention[]): string {
  // Markup goes before the entities: a "<b>" somebody typed is stored as "&lt;b&gt;" and stays.
  const plain = (part: string) => decodeHtmlEntities(withoutStoredTags(part.replace(MENTION_TOKEN_RE, "")));
  let out = "";
  let cursor = 0;
  for (const { range, display_name } of [...mentions].sort((a, b) => a.range[0] - b.range[0])) {
    const [start, end] = range;
    if (start < cursor) continue;
    out += `${plain(text.substring(cursor, start))}${mentionLabel(display_name)}`;
    cursor = end;
  }
  return out + plain(text.substring(cursor));
}

/**
 * Defensively narrow an arbitrary body record to a `Mention[]`.
 *
 * Used by feed body renderers (status / photo / gif) where the body
 * shape is loose. Returns `[]` when the field is absent, malformed,
 * or carries individual rows that fail the §3.3.12 shape contract.
 *
 * Comments (which have a strongly-typed `Comment.mentions: Mention[]`
 * field per types.ts) MAY pass `comment.mentions` directly to
 * `renderTextWithMentions` — they don't need this helper.
 */
export function readMentions(body: Record<string, unknown>): Mention[] {
  const value = body["mentions"];
  if (!Array.isArray(value)) return [];
  const out: Mention[] = [];
  for (const raw of value) {
    if (raw === null || typeof raw !== "object") continue;
    const r           = raw as Record<string, unknown>;
    const userId      = typeof r["user_id"] === "number" ? r["user_id"] : -1;
    const handle      = typeof r["handle"] === "string" ? r["handle"] : "";
    const displayName = typeof r["display_name"] === "string" ? r["display_name"] : "";
    const avatarUrl   = typeof r["avatar_url"] === "string" ? r["avatar_url"] : "";
    const range       = r["range"];
    if (
      userId <= 0 ||
      handle === "" ||
      displayName === "" ||
      !Array.isArray(range) ||
      range.length !== 2 ||
      typeof range[0] !== "number" ||
      typeof range[1] !== "number"
    ) {
      continue;
    }
    out.push({
      user_id: userId,
      handle,
      display_name: displayName,
      avatar_url: avatarUrl,
      range: [range[0], range[1]],
    });
  }
  return out;
}
