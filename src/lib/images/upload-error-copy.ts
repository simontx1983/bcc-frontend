/**
 * What to say when a picture can't be uploaded, for the profile settings, the
 * sign-up steps and the picture of a page. Keyed on err.code (§γ), never the
 * server's raw message.
 */

import { humanizeCode } from "@/lib/api/errors";
import type { BccApiError } from "@/lib/api/types";
import type { UnusableImageError } from "@/lib/images/prepare-image";

export const UPLOAD_ERROR_COPY = {
  bcc_invalid_request:    "We couldn't accept that. Check the file and try again.",
  bcc_unauthorized:       "Sign in first.",
  bcc_upload_failed:      "Upload failed. Try again or pick a different file.",
  bcc_peepso_unavailable: "Image storage isn't available right now. Try again later.",
  bcc_internal_error:     "Server error. Try again.",
};

export function uploadErrorCopy(err: BccApiError | Error): string {
  return humanizeCode(err, UPLOAD_ERROR_COPY, "Something went wrong. Try again.");
}

/** A picture this browser couldn't get ready, so nothing went to the server. */
export function unusableImageCopy(err: UnusableImageError, label: string): string {
  return err.reason === "unreadable"
    ? `${label} must be JPEG, PNG, or WebP.`
    : `${label} must be ${err.maxBytes / (1024 * 1024)} MB or smaller (yours is ${humanFileSize(err.fileBytes)}).`;
}

export function humanFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
