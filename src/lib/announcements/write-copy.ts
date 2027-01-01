/**
 * What the operator reads after saving, publishing, pinning or archiving an
 * announcement. Every sentence of that kind is in this file.
 *
 * Failures are keyed on `err.code`, never on `err.message`, and each names
 * the action that failed: one shared sentence ("Couldn't load your drafts")
 * used to answer for a failed publish too.
 */

import { humanizeCode } from "@/lib/api/errors";
import { parseServerTime } from "@/lib/format";

export type AnnouncementWrite = "save" | "publish" | "pin" | "archive";

/** What to look at after a refused text. Only a box with a date field names the date. */
export const CHECK_TEXT = "Check the title, summary and body.";
export const CHECK_TEXT_AND_TIME = "Check the title, summary, body and publication time.";

const FAILED: Record<AnnouncementWrite, string> = {
  save: "Couldn't save your changes. Try again in a moment.",
  publish: "Couldn't publish this announcement. Try again in a moment.",
  pin: "Couldn't change the pin. Try again in a moment.",
  archive: "Couldn't archive this announcement. Try again in a moment.",
};

/** The refusals that no second press can help, whatever the action. */
const REFUSED = {
  bcc_unauthorized: "Sign in again to change this.",
  bcc_forbidden: "You're not the verified operator of this validator any more.",
  bcc_conflict: "That announcement has already moved on — reload to see where it is.",
};

/** A moderator took it down between the read and the press. */
const TAKEN_DOWN: Partial<Record<AnnouncementWrite, string>> = {
  save: "A moderator hid this announcement, so it can't be edited.",
  pin: "A moderator hid this announcement, so it can't be pinned.",
};

export function announcementWriteFailure(write: AnnouncementWrite, error: unknown, checkWhat = CHECK_TEXT): string {
  const takenDown = TAKEN_DOWN[write];
  return humanizeCode(
    error,
    {
      ...REFUSED,
      ...(write === "save" ? { bcc_invalid_request: checkWhat } : {}),
      // Two presses at the same moment: the second one may work.
      ...(write === "pin" ? { bcc_conflict: FAILED.pin } : {}),
      ...(takenDown !== undefined ? { bcc_announcement_moderation_hidden: takenDown } : {}),
    },
    FAILED[write],
  );
}

export const DRAFT_SAVED = "Saved as a draft.";

/** `publishAt` is the instant that was sent ("2027-01-04 21:00:00", UTC). */
export function scheduledFor(publishAt: string): string {
  const when = new Date(parseServerTime(publishAt)).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `Scheduled for ${when}.`;
}

/** The question before archiving. Owner-approved wording, 2026-12-29. */
export const ARCHIVE_QUESTION = {
  title: "Archive this announcement?",
  body:
    "It leaves your page and the feed, and nobody can comment any more. It stays readable for everybody under Archived and at its own link. You can't undo this.",
  confirm: "ARCHIVE",
  cancel: "CANCEL",
} as const;
