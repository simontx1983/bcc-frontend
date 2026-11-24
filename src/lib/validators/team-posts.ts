/**
 * Team posts (PR C): announcements and review replies a validator's team
 * member wrote on the page's behalf.
 *
 * Every reader here is fail-closed over the wire value (`unknown`), because
 * these fields ship ahead of the backend:
 *
 *   - `posted_by` null or ABSENT is the only "the owner posted". Any other
 *     value is a team post, including `{user: null}` (the person is hidden
 *     from this viewer) and a malformed value. A team post must never read
 *     as the page's own.
 *   - A team post's body is plain text. The only clickable spans are exact
 *     occurrences of the server's `links[]` URLs, and only when the URL is
 *     a same-site path or http(s).
 */

import { internalPathOf, isWebUrl } from "@/components/blog/markdown/url-allowlist";
import type { TeamPostLink } from "@/lib/api/types";
import { roleLabel } from "@/lib/validators/team-roles";

/** True unless `posted_by` is null or absent: the owner's own post. */
export function isTeamPost(postedBy: unknown): boolean {
  return postedBy !== null && postedBy !== undefined;
}

export interface PostedByView {
  /** null: the person is hidden from this viewer ("a team member"). */
  handle: string | null;
  /** null: no usable role text, so no parenthetical. */
  role: string | null;
}

/**
 * What the byline may show. Reads `user.handle` only when `user` is an
 * object; with `user: null` it reads nothing about the person at all.
 */
export function readPostedBy(postedBy: unknown): PostedByView | null {
  if (!isTeamPost(postedBy)) return null;
  if (typeof postedBy !== "object" || postedBy === null) return { handle: null, role: null };
  const record = postedBy as Record<string, unknown>;
  return {
    handle: userHandle(record["user"]),
    role: roleText(record["role_label"], record["role"]),
  };
}

function userHandle(user: unknown): string | null {
  if (user === null || typeof user !== "object") return null;
  const handle = (user as Record<string, unknown>)["handle"];
  return typeof handle === "string" && handle.trim() !== "" ? handle : null;
}

/** The server's `role_label`; the shared role table only when it sent none. */
function roleText(label: unknown, role: unknown): string | null {
  if (typeof label === "string" && label.trim() !== "") return label;
  return roleLabel(role);
}

/** The well-formed entries of `links[]`; anything else is dropped. */
export function readTeamPostLinks(links: unknown): TeamPostLink[] {
  if (!Array.isArray(links)) return [];
  const out: TeamPostLink[] = [];
  for (const item of links as unknown[]) {
    if (item === null || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const url = record["url"];
    if (typeof url !== "string" || url === "") continue;
    // Only an explicit `false` skips the interstitial.
    out.push({ url, interstitial: record["interstitial"] !== false });
  }
  return out;
}

export type TeamPostSegment =
  | { kind: "text"; text: string }
  | { kind: "internal"; text: string; path: string }
  | { kind: "external"; text: string; url: string; interstitial: boolean };

type LinkTarget = Exclude<TeamPostSegment, { kind: "text" }>;

/**
 * Split a team post's plain-text body into text and link spans. A link span
 * is an exact occurrence of a `links[]` URL that is a same-site path (the
 * markdown renderer's own test) or http(s); every other character, other
 * URLs included, stays text.
 */
export function segmentTeamPostBody(body: string, links: unknown): TeamPostSegment[] {
  const targets: LinkTarget[] = [];
  for (const link of readTeamPostLinks(links)) {
    const path = internalPathOf(link.url);
    if (path !== null) {
      targets.push({ kind: "internal", text: link.url, path });
    } else if (isWebUrl(link.url)) {
      targets.push({ kind: "external", text: link.url, url: link.url, interstitial: link.interstitial });
    }
  }
  // Longest first, so a URL that extends another keeps its own occurrence.
  targets.sort((a, b) => b.text.length - a.text.length);

  const spans: Array<{ start: number; end: number; target: LinkTarget }> = [];
  for (const target of targets) {
    for (let at = body.indexOf(target.text); at !== -1; at = body.indexOf(target.text, at + 1)) {
      const end = at + target.text.length;
      if (!spans.some((s) => at < s.end && end > s.start)) spans.push({ start: at, end, target });
    }
  }
  spans.sort((a, b) => a.start - b.start);

  const out: TeamPostSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) out.push({ kind: "text", text: body.slice(cursor, span.start) });
    out.push(span.target);
    cursor = span.end;
  }
  if (cursor < body.length) out.push({ kind: "text", text: body.slice(cursor) });
  return out;
}
