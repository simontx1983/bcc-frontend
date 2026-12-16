/**
 * PostedByLine — "Posted by @handle (Representative)" under a team post.
 *
 * Same mono secondary line as feed/PageContextLine, and the same
 * "Invited by @x" shape the group invitations use. Shared by the
 * announcement row, detail and bar slide, and by review replies.
 *
 *   posted_by null / absent → nothing (the owner posted)
 *   user present            → "Posted by @handle (role_label)", handle links the profile
 *   user null               → "Posted by a team member (role_label)": the person is
 *                             hidden from this viewer, so no person field is read
 *
 * `role_label` is server copy, shown verbatim.
 */

import type { Route } from "next";
import Link from "next/link";

import { readPostedBy } from "@/lib/validators/team-posts";

const TONE = {
  paper: { line: "text-ink-ghost", link: "text-ink" },
  panel: { line: "text-bcc-text-secondary", link: "text-bcc-text" },
} as const;

export function PostedByLine({
  postedBy,
  surface,
  as: Tag = "p",
  linked = true,
}: {
  /** The wire `posted_by`, unvalidated. */
  postedBy: unknown;
  /** The host's colour family: fixed cream paper or the theme panel. */
  surface: "paper" | "panel";
  /** "span" inside phrasing-only hosts. */
  as?: "p" | "span";
  /** false inside a host that is itself a link: the handle renders as text. */
  linked?: boolean;
}) {
  const view = readPostedBy(postedBy);
  if (view === null) return null;
  const tone = TONE[surface];

  return (
    <Tag className={`bcc-mono block text-[11px] ${tone.line}`} data-testid="posted-by">
      Posted by{" "}
      {view.handle === null ? (
        "a team member"
      ) : linked ? (
        <Link
          href={`/u/${encodeURIComponent(view.handle)}` as Route}
          className={`${tone.link} underline-offset-2 hover:underline`}
        >
          @{view.handle}
        </Link>
      ) : (
        `@${view.handle}`
      )}
      {view.role !== null && ` (${view.role})`}
    </Tag>
  );
}
