/**
 * §3.3.12 mention overlay rendering helpers.
 *
 * Single source of truth for two operations BCC's UI does in many
 * places:
 *
 *   - `renderTextWithMentions(text, mentions)` walks raw body text +
 *     the §3.3.12 overlay and returns ReactNode (text fragments +
 *     `<Link href="/u/:handle">@displayName</Link>` mention pills).
 *
 *   - `readMentions(body)` defensively narrows an arbitrary body
 *     `Record<string, unknown>` to a `Mention[]` — used by feed
 *     bodies (status / photo / gif) where the body shape is loose.
 *
 * §3.3.12 INVARIANT: range offsets reference RAW stored content
 * (UTF-16 code units, matching JS `String.prototype.substring`).
 * No markdown / emoji / format passes are allowed before this step.
 *
 * Visual treatment is intentionally minimal: a `--bcc-accent-text` link
 * with hover underline. The pill UX (rounded-full background, etc.)
 * is a v2 refinement — keeping V1d "just a link" matches the rest of
 * BCC's prose surfaces (author handles in headers, etc.) and avoids
 * fighting whitespace-pre-line layout in long captions.
 */

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";

import { MentionHovercard } from "@/components/identity/MentionHovercard";

import type { Mention } from "@/lib/api/types";
import { decodeHtmlEntities, mentionLabel } from "@/lib/format/stored-text";

export { readMentions } from "@/lib/format/stored-text";

export function renderTextWithMentions(
  text: string,
  mentions: Mention[]
): ReactNode {
  if (text === "") return null;
  if (mentions.length === 0) return decodeHtmlEntities(text);

  // Defensive sort — server emits in document order today, but we
  // never trust unordered overlays. Overlapping ranges (server bug
  // OR future formatting layer that violates §3.3.12) are dropped
  // first-wins to keep the slice math monotonic.
  const sorted = [...mentions].sort((a, b) => a.range[0] - b.range[0]);

  const out: ReactNode[] = [];
  let cursor = 0;
  let key    = 0;

  for (const m of sorted) {
    const [start, end] = m.range;
    if (start < cursor) continue;
    if (start > cursor) {
      out.push(
        <Fragment key={`t-${key++}`}>
          {decodeHtmlEntities(text.substring(cursor, start))}
        </Fragment>
      );
    }
    out.push(
      <MentionHovercard
        key={`m-${key++}-${m.user_id}`}
        handle={m.handle}
        userId={m.user_id}
        displayName={m.display_name}
      >
        <Link
          href={`/u/${m.handle}` as Route}
          className="text-[var(--bcc-accent-text)] hover:underline"
        >
          {mentionLabel(m.display_name)}
        </Link>
      </MentionHovercard>
    );
    cursor = end;
  }
  if (cursor < text.length) {
    out.push(
      <Fragment key={`t-${key++}`}>{decodeHtmlEntities(text.substring(cursor))}</Fragment>
    );
  }
  return out;
}
