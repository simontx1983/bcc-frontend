/**
 * FileRail — top status strip shared across every "profile-style" page
 * (member profile, entity profile, group/community, local).
 *
 * Originally inlined in /u/[handle]/page.tsx as the canonical shape;
 * extracted here so /v, /p, /c can read identically. The dashed
 * bottom-border + the FLOOR // {kind} // @subject vocabulary anchors
 * the page in the "operator file" metaphor.
 *
 * Visual rhythm (left → right):
 *
 *   ● FLOOR // {KIND}  {@subject}  · YOU (owner-only)
 *                                       JOINED {date}   FILE 0042 // OPEN
 *
 * The FILE segment prints only when the page has a file number to give
 * (entities and groups); member profiles carry JOINED alone.
 *
 *  Server component, no state.
 */

import type { ReactNode } from "react";

export interface FileRailProps {
  /**
   * The kind label rendered after `FLOOR //`. Examples: `"OPERATOR"`
   * (member profiles), `"VALIDATOR"`, `"PROJECT"`, `"CREATOR"`,
   * `"COMMUNITY"`, `"HALL"`. Caller passes UPPER-CASE; the rail
   * doesn't transform.
   */
  kind: string;
  /**
   * The page's primary subject identifier. Rendered in safety-cream
   * after the kicker. Caller pre-formats (e.g. `@PHILLIP`, the entity
   * handle, the group slug) so the rail stays a dumb layout.
   */
  subject: string;
  /**
   * Owner viewpoint tag — when true, the trailing `· YOU` chip renders.
   * Quietly confirms "this is your public view." For non-self / non-
   * applicable surfaces, omit or pass false.
   */
  isOwner?: boolean;
  /**
   * Pre-formatted joined / created label (e.g. `"MAY 2026"`,
   * `"OCT 2025"`). Surfaces as `JOINED {label}` on the right. Pass
   * null when the surface has no meaningful creation date.
   */
  joinedLabel?: string | null;
  /**
   * The file number rendered on the right, zero-padded by the caller
   * (`fileNumber()` in `@/lib/format/file-rail`: the card id on /v and
   * /p, the group id on /c). Omit it and the rail prints no FILE segment
   * at all: it used to default to `"0001"`, so every member profile read
   * "FILE 0001 // OPEN", which a visitor could only take as a placeholder
   * (credibility audit 2026-12-03, #4; second pass 2026-12-08, #7). A
   * member's user id is not a file number either: padded, it publishes
   * how many accounts there are.
   */
  fileNumber?: string;
  /**
   * Status word after the file number; read only when `fileNumber` is
   * given. Defaults to `"OPEN"`. Other canonical values: `"CLOSED"`,
   * `"PENDING"`, `"SECRET"` (per the group-privacy taxonomy),
   * `"UNCLAIMED"` (an entity nobody has claimed).
   */
  status?: string;
  /**
   * Optional extra meta nodes inserted between JOINED and FILE on the
   * right side. Caller-rendered (already formatted as
   * `<span className="bcc-mono">…</span>` etc).
   */
  extraMeta?: ReactNode;
}

export function FileRail({
  kind,
  subject,
  isOwner = false,
  joinedLabel,
  fileNumber,
  status = "OPEN",
  extraMeta,
}: FileRailProps) {
  return (
    <div className="border-b border-dashed border-bcc-border">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-7">
        <span className="bcc-mono inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-bcc-text-secondary">
          <span className="bcc-rail-dot" aria-hidden />
          <span className="whitespace-nowrap">FLOOR &nbsp;//&nbsp; {kind.toUpperCase()}</span>
          <span className="text-bcc-text">{subject}</span>
          {isOwner && (
            <span className="text-verified">&nbsp;·&nbsp;YOU</span>
          )}
        </span>
        <span className="bcc-mono inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-bcc-text-secondary">
          {joinedLabel !== null && joinedLabel !== undefined && joinedLabel !== "" && (
            <span>JOINED&nbsp;{joinedLabel}</span>
          )}
          {extraMeta !== undefined && extraMeta !== null && extraMeta}
          {fileNumber !== undefined && fileNumber !== "" && (
            <span>FILE {fileNumber}&nbsp;//&nbsp;{status.toUpperCase()}</span>
          )}
        </span>
      </div>
    </div>
  );
}
