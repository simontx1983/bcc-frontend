"use client";

/**
 * The canonical announcement page body.
 *
 * This page — not the feed card, not the rotator — owns the discussion.
 * Feed cards link here; they never host a second thread.
 *
 * Archived announcements still render in full: an archive is a public
 * record, not a deletion. The permalink keeps working, the original
 * publication date is preserved, the body is intact and the existing
 * discussion stays readable. Only new writes are closed.
 *
 * EDIT and ARCHIVE stand under the title, for whom the server allows them.
 * The writing box takes the place of the title and text; the discussion stays.
 */

import { useEffect, useRef, useState } from "react";

import { BlogMarkdownRenderer } from "@/components/blog/markdown/BlogMarkdownRenderer";
import { AnnouncementComments } from "@/components/announcements/AnnouncementComments";
import { useFocusOpenerOnClose } from "@/components/announcements/AnnouncementComposer";
import {
  AnnouncementPageActions,
  AnnouncementPageEditBox,
} from "@/components/announcements/AnnouncementPageOwnerControls";
import { AnnouncementReportControl } from "@/components/announcements/AnnouncementReportControl";
import { EDIT_PARAM } from "@/lib/announcements/edit-link";
import { formatAbsoluteDateTime, formatShortDate } from "@/lib/format";
import { isAllowed } from "@/lib/permissions";
import type { AnnouncementDetail } from "@/lib/api/types";

/**
 * An edit shows an "updated" line only when it is materially later than
 * publication. A few seconds' drift between the publish write and the
 * row's `updated_at` is bookkeeping, not an edit worth announcing.
 */
export const MATERIAL_UPDATE_THRESHOLD_MS = 60_000;

export function isMateriallyUpdated(
  publishedAt: string | null,
  updatedAt: string | null,
): boolean {
  if (publishedAt === null || updatedAt === null) return false;
  const published = Date.parse(publishedAt);
  const updated = Date.parse(updatedAt);
  if (Number.isNaN(published) || Number.isNaN(updated)) return false;
  return updated - published > MATERIAL_UPDATE_THRESHOLD_MS;
}

interface AnnouncementDetailViewProps {
  announcement: AnnouncementDetail;
  /** The validator page's id: the write routes are under it. */
  pageId: number;
  validatorName: string;
  viewerAuthed: boolean;
  /** Arrived through EDIT on the validator's page. Counts only with the permission. */
  startEditing?: boolean;
}

export function AnnouncementDetailView({
  announcement,
  pageId,
  validatorName,
  viewerAuthed,
  startEditing = false,
}: AnnouncementDetailViewProps) {
  const {
    id,
    title,
    summary,
    body,
    published_at,
    updated_at,
    is_archived,
    archived_at,
    is_pinned,
    capabilities,
    moderation,
  } = announcement;

  const showUpdated = isMateriallyUpdated(published_at, updated_at);
  // F-307 B2 — only the operator ever gets a taken-down row (everyone else
  // gets a 404), so this notice is always addressed to them.
  const takenDown = moderation?.hidden === true;

  const canEdit = isAllowed(capabilities, "can_edit");
  // The server lets a hidden one be archived too. Not offered: it is off the
  // page already, and the question's promise that it stays readable for
  // everybody would be untrue.
  const canArchive = isAllowed(capabilities, "can_archive") && !takenDown;

  const [editing, setEditing] = useState(startEditing && canEdit);
  const editRef = useRef<HTMLButtonElement>(null);
  useFocusOpenerOnClose(editing, editRef);

  // Read once. Left in the address, a reload would open the box again. One
  // tick later, because Next's router only hears of a new address through the
  // replaceState it installs in its own effect, after this one. Unheard, the
  // old address would come back with the refresh after a save.
  useEffect(() => {
    if (!startEditing) return;
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.delete(EDIT_PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }, 0);
    return () => clearTimeout(timer);
  }, [startEditing]);

  // Archiving takes its own button away, and the focus with it.
  const titleRef = useRef<HTMLHeadingElement>(null);
  const wasArchived = useRef(is_archived);
  useEffect(() => {
    if (!wasArchived.current && is_archived) titleRef.current?.focus();
    wasArchived.current = is_archived;
  }, [is_archived]);

  return (
    <article className="bcc-panel mx-auto max-w-3xl">
      <header className="border-b border-bcc-border px-5 py-6 sm:px-8">
        <p
          className="bcc-mono mb-2 text-bcc-text-safety"
          style={{ fontSize: "10px", letterSpacing: "0.24em" }}
        >
          ANNOUNCEMENT · {validatorName.toUpperCase()}
        </p>

        <div className="mb-2 flex flex-wrap items-center gap-2">
          {is_pinned && !is_archived && !takenDown && (
            <span
              className="bcc-mono text-bcc-text-safety"
              style={{ fontSize: "10px", letterSpacing: "0.24em" }}
            >
              PINNED
            </span>
          )}
          {is_archived && (
            <span
              className="bcc-mono text-bcc-text-secondary"
              style={{ fontSize: "10px", letterSpacing: "0.24em" }}
              data-testid="announcement-detail-archived-flag"
            >
              ARCHIVED
            </span>
          )}
          {takenDown && (
            <span
              className="bcc-mono text-bcc-text-safety"
              style={{ fontSize: "10px", letterSpacing: "0.24em" }}
              data-testid="announcement-detail-moderation-flag"
            >
              HIDDEN BY A MODERATOR
            </span>
          )}
        </div>

        {editing ? (
          <AnnouncementPageEditBox
            pageId={pageId}
            announcement={announcement}
            canEdit={canEdit}
            onClose={() => setEditing(false)}
          />
        ) : (
          <>
            <h1
              ref={titleRef}
              tabIndex={-1}
              className="bcc-stencil text-bcc-text outline-none"
              style={{ fontSize: "clamp(1.6rem, 5vw, 2.6rem)", lineHeight: 1.05 }}
            >
              {title}
            </h1>

            <p
              className="font-serif italic text-bcc-text-secondary"
              style={{ fontSize: "17px", lineHeight: 1.5, marginTop: "10px" }}
            >
              {summary}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
              {published_at !== null && (
                <time
                  dateTime={published_at}
                  title={formatAbsoluteDateTime(published_at)}
                  className="bcc-mono text-bcc-text-secondary"
                  style={{ fontSize: "11px" }}
                >
                  {formatShortDate(published_at)}
                </time>
              )}
              {showUpdated && updated_at !== null && (
                <span
                  className="bcc-mono text-bcc-text-secondary"
                  style={{ fontSize: "11px" }}
                  data-testid="announcement-updated-at"
                >
                  Updated {formatShortDate(updated_at)}
                </span>
              )}
            </div>

            {(canEdit || canArchive) && (
              <AnnouncementPageActions
                pageId={pageId}
                announcementId={id}
                canEdit={canEdit}
                canArchive={canArchive}
                editRef={editRef}
                onEdit={() => setEditing(true)}
              />
            )}
          </>
        )}
      </header>

      {is_archived && (
        <p
          role="status"
          className="border-b border-bcc-border bg-bcc-surface-raised px-5 py-3 font-serif italic text-bcc-text-secondary sm:px-8"
          style={{ fontSize: "14px" }}
          data-testid="announcement-archived-notice"
        >
          This announcement was archived
          {archived_at !== null ? ` on ${formatShortDate(archived_at)}` : ""}. It stays
          here as a record — its discussion is read-only.
        </p>
      )}

      {takenDown && (
        <p
          role="status"
          className="border-b border-bcc-border bg-bcc-surface-raised px-5 py-3 font-serif italic text-bcc-text-secondary sm:px-8"
          style={{ fontSize: "14px" }}
          data-testid="announcement-moderation-notice"
        >
          A moderator hid this announcement
          {moderation?.hidden_at ? ` on ${formatShortDate(moderation.hidden_at)}` : ""} because
          it breaks a site rule. Only you can see it now, and it can no longer be edited or
          pinned.
        </p>
      )}

      {!editing && (
        <>
          <div className="px-5 py-6 sm:px-8">
            {/* Markdown SOURCE from the server. BlogMarkdownRenderer escapes
                raw HTML (no rehype-raw) and scheme-filters every URL, so an
                operator typing markup gets literal text, never execution. */}
            <BlogMarkdownRenderer body={body} />
          </div>

          {/* Reporting lives here, below the content it concerns and above the
              discussion — deliberately NOT beside a reaction, because there are
              none on this surface and a report is not one. The control renders
              itself away unless the server said this viewer may report this
              notice; an archived notice stays reportable, since archival closes
              authoring, not challenge. */}
          <div className="flex justify-end px-5 pb-6 sm:px-8">
            <AnnouncementReportControl
              announcement={{ id, title, capabilities }}
            />
          </div>
        </>
      )}

      <AnnouncementComments announcementId={id} viewerAuthed={viewerAuthed} />
    </article>
  );
}
