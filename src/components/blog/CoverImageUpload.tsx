"use client";

/**
 * CoverImageUpload — drag-drop or click cover-image uploader.
 *
 * Posts the file to `/bcc/v1/blog/cover-image` via
 * `uploadBlogCoverImage()`. On success, stores the returned
 * attachment_id + url in composer state. Shows the preview inline.
 *
 * `prepareImage` (lib/images) first makes the photo fit the server's caps;
 * only a file it can't read, or a GIF over the limit, is refused here.
 *
 * Server-side rate limit is 5 uploads/60s/user — we add a basic
 * spam guard by disabling the input while an upload is in flight.
 *
 * Keyboard: the file input is the control inside the drop area, hidden from
 * sight only, so Tab reaches it and Space opens the picker. The drop area and
 * "Remove cover" replace each other, so focus is handed from one to the other.
 *
 * "Remove" sets the composer's `cover_image_id` to `0`. On next
 * submit, the server treats `cover_image_id: 0` as un-pin.
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { uploadBlogCoverImage } from "@/lib/api/blog-endpoints";
import { humanizeCode } from "@/lib/api/errors";
import { imageAccept, prepareImage, UnusableImageError } from "@/lib/images/prepare-image";

// Code→copy map for cover-upload failures. Per Phase γ doctrine,
// presentation copy is owned at the call site, never derived from
// `err.message`. New server codes that surface here get added below.
const COVER_UPLOAD_COPY: Record<string, string> = {
  bcc_unauthorized:   "Sign in to upload a cover image.",
  bcc_invalid_request: "Cover image is missing, oversized, or in an unsupported format.",
  bcc_rate_limited:   "Slow down — too many uploads in a short window.",
  bcc_unavailable:    "Upload service is temporarily unavailable. Try again shortly.",
};

export interface CoverImageValue {
  attachment_id: number;
  url: string;
  width: number;
  height: number;
}

export interface CoverImageUploadProps {
  value: CoverImageValue | null;
  /**
   * Called with the uploaded payload on success or `null` when the
   * writer clears the cover. The composer stores `attachment_id` and
   * passes it through on submit.
   */
  onChange: (next: CoverImageValue | null) => void;
  disabled?: boolean;
}

export function CoverImageUpload({ value, onChange, disabled = false }: CoverImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const handOverFocusRef = useRef(false);
  useEffect(() => {
    if (!handOverFocusRef.current || uploading) return;
    handOverFocusRef.current = false;
    // Only when nothing has it: a writer who went on to another field stays there.
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    (removeRef.current ?? inputRef.current)?.focus({ preventScroll: true });
  }, [value, uploading]);

  const handleFile = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const res = await uploadBlogCoverImage(await prepareImage(file, "blogCover"));
      onChange({
        attachment_id: res.attachment_id,
        url: res.url,
        width: res.width,
        height: res.height,
      });
    } catch (err) {
      if (err instanceof UnusableImageError) {
        setError(
          err.reason === "unreadable"
            ? "Cover image must be JPEG, PNG, WebP, or GIF."
            : "Cover image must be 8 MB or smaller.",
        );
        return;
      }
      setError(humanizeCode(err, COVER_UPLOAD_COPY, "Upload failed — try again in a moment."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
        COVER IMAGE
      </span>

      {value !== null ? (
        <div className="flex flex-col gap-2">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-bcc-lg border border-bcc-input-border bg-bcc-surface-hover">
            <Image
              src={value.url}
              alt="Cover image preview"
              fill
              sizes="(max-width: 768px) 100vw, 800px"
              className="object-cover"
              unoptimized
            />
          </div>
          <button
            ref={removeRef}
            type="button"
            onClick={() => {
              handOverFocusRef.current = true;
              onChange(null);
              setError(null);
            }}
            disabled={disabled || uploading}
            className={`bcc-mono self-start text-[10px] tracking-[0.18em] text-bcc-text-safety underline-offset-4 hover:underline ${HIT_AREA_44}`}
          >
            REMOVE COVER
          </button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file !== undefined && !disabled && !uploading) {
              void handleFile(file);
            }
          }}
          className={
            "relative flex aspect-[16/9] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-bcc-lg border-2 border-dashed transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--bcc-focus-ring)] " +
            (dragOver
              ? "border-safety bg-bcc-surface-hover"
              : "border-bcc-input-border bg-bcc-input-bg hover:border-bcc-border-strong")
          }
        >
          <input
            ref={inputRef}
            type="file"
            accept={imageAccept("blogCover")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file !== undefined) {
                handOverFocusRef.current = true;
                void handleFile(file);
              }
              // Reset so re-picking the same file fires onChange again.
              e.target.value = "";
            }}
            disabled={disabled || uploading}
            className="sr-only"
          />
          <span
            className="bcc-mono text-[11px] tracking-[0.18em] text-bcc-text-secondary"
          >
            {uploading ? "UPLOADING…" : "DROP A COVER OR CLICK TO PICK"}
          </span>
          <span className="bcc-mono text-[10px] text-bcc-text-secondary">
            JPEG · PNG · WebP · GIF
          </span>
        </label>
      )}

      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
    </div>
  );
}
