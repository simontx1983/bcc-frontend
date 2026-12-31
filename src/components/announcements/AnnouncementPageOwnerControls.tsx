"use client";

/**
 * What the operator can do on an announcement's own page: correct it, or
 * archive it. Mounted only where the server allowed at least one of the two.
 *
 * The two permissions are separate on purpose: after a hand-over the new
 * operator may archive what the old one wrote, but not rewrite it.
 *
 * This page is drawn on the server, so a write is only on screen once
 * `router.refresh()` has brought the page again. Closing the box (or the
 * question) waits for that, in one transition: otherwise the old text would
 * stand there for a moment, as if nothing had been saved.
 */

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { AnnouncementComposer } from "@/components/announcements/AnnouncementComposer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useArchiveAnnouncement, useUpdateAnnouncement } from "@/hooks/useAnnouncements";
import { ARCHIVE_QUESTION, announcementWriteFailure } from "@/lib/announcements/write-copy";
import type { AnnouncementDetail, UpdateAnnouncementRequest } from "@/lib/api/types";

export function AnnouncementPageActions({
  pageId,
  announcementId,
  canEdit,
  canArchive,
  editRef,
  onEdit,
}: {
  pageId: number;
  announcementId: string;
  canEdit: boolean;
  canArchive: boolean;
  /** Takes focus back when the writing box closes. */
  editRef: React.RefObject<HTMLButtonElement | null>;
  onEdit: () => void;
}) {
  const router = useRouter();
  const archive = useArchiveAnnouncement(pageId, announcementId);
  const [refreshing, startRefresh] = useTransition();
  const [asking, setAsking] = useState(false);

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2" data-testid="announcement-page-actions">
      {canEdit && (
        <button
          ref={editRef}
          type="button"
          onClick={onEdit}
          className={BUTTON_ROLE.quiet}
          data-testid="announcement-page-edit"
        >
          EDIT
        </button>
      )}
      {canArchive && (
        <button
          type="button"
          onClick={() => {
            // A refusal from the last attempt must not greet the next one.
            archive.reset();
            setAsking(true);
          }}
          aria-haspopup="dialog"
          className={BUTTON_ROLE.quiet}
          data-testid="announcement-page-archive"
        >
          ARCHIVE
        </button>
      )}

      {asking && (
        <ConfirmDialog
          title={ARCHIVE_QUESTION.title}
          showTitle
          body={ARCHIVE_QUESTION.body}
          confirmLabel={ARCHIVE_QUESTION.confirm}
          cancelLabel={ARCHIVE_QUESTION.cancel}
          errorMessage={archive.isError ? announcementWriteFailure("archive", archive.error) : null}
          pending={archive.isPending || refreshing}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            // Asked again here: the button is presentation, this is the gate.
            if (!canArchive) return;
            archive.mutate(undefined, {
              onSuccess: () =>
                startRefresh(() => {
                  router.refresh();
                  setAsking(false);
                }),
            });
          }}
        />
      )}
    </div>
  );
}

/** The writing box, in place of the announcement's title and text. */
export function AnnouncementPageEditBox({
  pageId,
  announcement,
  canEdit,
  onClose,
}: {
  pageId: number;
  announcement: AnnouncementDetail;
  canEdit: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const update = useUpdateAnnouncement(pageId, announcement.id);
  const [refreshing, startRefresh] = useTransition();
  // `isPending` turns true one render late; two presses in one frame would
  // both get through.
  const sending = useRef(false);

  return (
    <AnnouncementComposer
      variant="edit-published"
      initial={{
        title: announcement.title,
        summary: announcement.summary,
        body: announcement.body,
        commentsEnabled: announcement.comments_enabled,
      }}
      pending={update.isPending || refreshing}
      error={update.error}
      onClose={onClose}
      onSubmit={async (request) => {
        if (!canEdit || sending.current) return;
        sending.current = true;
        try {
          await update.mutateAsync(request as UpdateAnnouncementRequest);
          startRefresh(() => {
            router.refresh();
            onClose();
          });
        } catch {
          // `update.error` carries it into the open box. What was typed stays.
        } finally {
          sending.current = false;
        }
      }}
    />
  );
}
