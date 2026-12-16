/**
 * Team posts: statuses, announcements and review replies a validator's team
 * member wrote on the page's behalf.
 *
 * Every reader here is fail-closed over the wire value (`unknown`), because
 * these fields ship ahead of the backend:
 *
 *   - `posted_by` null or ABSENT is the only "the owner posted". Any other
 *     value is a team post, including `{user: null}` (the person is hidden
 *     from this viewer) and a malformed value. A team post must never read
 *     as authored by the owner.
 *   - A team post's body is plain text. The only clickable spans are exact
 *     occurrences of the server's `body_links` HTTP(S) URLs.
 */

import { isWebUrl } from "@/components/blog/markdown/url-allowlist";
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
  const fallback = roleLabel(role);
  if (fallback === null) return null;
  if (typeof label === "string" && label.trim() !== "") return label;
  return fallback;
}

/** The bounded, well-formed HTTP(S) entries of `body_links`; anything else is dropped. */
export function readTeamPostLinks(links: unknown): TeamPostLink[] {
  if (!Array.isArray(links)) return [];
  const out = new Map<string, TeamPostLink>();
  for (const item of (links as unknown[]).slice(0, 100)) {
    if (item === null || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const url = record["url"];
    if (typeof url !== "string" || url.length > 2048 || !isWebUrl(url)) continue;
    // Only an explicit `false` skips the interstitial.
    const previous = out.get(url);
    out.set(url, { url, interstitial: previous?.interstitial === true || record["interstitial"] !== false });
  }
  return [...out.values()];
}

export type TeamPostSegment =
  | { kind: "text"; text: string }
  | { kind: "external"; text: string; url: string; interstitial: boolean };

/** Only complete URL tokens found in the server allowlist become links. */
export function segmentTeamPostBody(body: string, links: unknown): TeamPostSegment[] {
  const allowed = new Map(readTeamPostLinks(links).map((link) => [link.url, link]));
  if (allowed.size === 0) return body === "" ? [] : [{ kind: "text", text: body }];
  const out: TeamPostSegment[] = [];
  let cursor = 0;
  for (const match of body.matchAll(/https?:\/\/[^\s<>"\u0000-\u0020]+/giu)) {
    const url = match[0].replace(/[.,;:!?)\]}]+$/u, "");
    const link = allowed.get(url);
    if (link === undefined) continue;
    const start = match.index;
    if (start > cursor) out.push({ kind: "text", text: body.slice(cursor, start) });
    out.push({ kind: "external", text: url, url, interstitial: link.interstitial });
    cursor = start + url.length;
  }
  if (cursor < body.length) out.push({ kind: "text", text: body.slice(cursor) });
  return out;
}
