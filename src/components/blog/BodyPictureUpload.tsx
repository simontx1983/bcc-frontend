"use client";

/**
 * BodyPictureUpload — "Add picture" for an article's text.
 *
 * Pick a photo, describe it, add it. The photo is sent only on "Add to
 * article", so a pick that is cancelled leaves nothing on the server. It
 * goes through the cover's own upload (`uploadBlogCoverImage`) and
 * `prepareImage`; a failed upload keeps the photo and the description for
 * another try.
 *
 * Sits inside the composer's <form>: every button is type="button", and
 * Enter in the description adds the picture instead of publishing.
 */

import { useEffect, useId, useRef, useState } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { FIELD_INPUT_CLASS } from "@/components/ui/field-classes";
import { uploadBlogCoverImage } from "@/lib/api/blog-endpoints";
import { humanizeCode } from "@/lib/api/errors";
import { imageAccept, prepareImage, UnusableImageError } from "@/lib/images/prepare-image";

const DESCRIPTION_MAX_LENGTH = 200;

const UPLOAD_COPY: Record<string, string> = {
  bcc_unauthorized:    "Sign in to add a picture.",
  bcc_invalid_request: "That picture can't be used. Check its size and format.",
  bcc_rate_limited:    "Too many uploads at once. Wait a minute, then try again.",
  bcc_unavailable:     "Uploads are temporarily unavailable. Try again shortly.",
};

interface Picked {
  file: File;
  /** A blob: address for the thumbnail. */
  preview: string;
}

type Step = "idle" | "preparing" | "ready" | "uploading";

export interface BodyPictureUploadProps {
  onInsert: (picture: { url: string; description: string }) => void;
  /** True from the pick until the picture is added or cancelled. */
  onPendingChange?: ((pending: boolean) => void) | undefined;
  disabled?: boolean;
}

export function BodyPictureUpload({ onInsert, onPendingChange, disabled = false }: BodyPictureUploadProps) {
  const [step, setStep] = useState<Step>("idle");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  // Raised by a cancel and on unmount, so an answer nobody waits for is dropped.
  const runRef = useRef(0);
  const descriptionId = useId();
  const hintId = useId();

  const pending = step !== "idle";
  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  useEffect(() => () => void (runRef.current += 1), []);

  const preview = picked?.preview ?? null;
  useEffect(() => {
    if (preview === null) return;
    descriptionRef.current?.focus();
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const reset = () => {
    runRef.current += 1;
    setStep("idle");
    setPicked(null);
    setDescription("");
  };

  const pick = async (original: File) => {
    const run = ++runRef.current;
    setError(null);
    setAdded(false);
    setStep("preparing");
    try {
      const file = await prepareImage(original, "blogCover");
      if (run !== runRef.current) return;
      setPicked({ file, preview: URL.createObjectURL(file) });
      setStep("ready");
    } catch (err) {
      if (run !== runRef.current) return;
      reset();
      setError(
        err instanceof UnusableImageError && err.reason === "too_large"
          ? "Picture must be 8 MB or smaller."
          : "Picture must be JPEG, PNG, WebP, or GIF.",
      );
    }
  };

  const add = async () => {
    if (picked === null || step !== "ready" || disabled) return;
    const run = ++runRef.current;
    setError(null);
    setStep("uploading");
    try {
      const { url } = await uploadBlogCoverImage(picked.file);
      if (run !== runRef.current) return;
      onInsert({ url, description });
      reset();
      setAdded(true);
    } catch (err) {
      if (run !== runRef.current) return;
      setStep("ready");
      setError(humanizeCode(err, UPLOAD_COPY, "Upload failed. Try again in a moment."));
    }
  };

  const cancel = () => {
    reset();
    setError(null);
    // The panel, and the focus in it, is about to go.
    requestAnimationFrame(() => addButtonRef.current?.focus());
  };

  return (
    <div className="flex flex-col gap-2">
      {step === "idle" && (
        <button
          ref={addButtonRef}
          type="button"
          disabled={disabled}
          onClick={() => fileInputRef.current?.click()}
          className={BUTTON_ROLE.quiet}
        >
          Add picture
        </button>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept={imageAccept("blogCover")}
        aria-label="Choose a picture for the article text"
        className="hidden"
        disabled={disabled || pending}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file !== undefined) void pick(file);
          // Reset so re-picking the same file fires onChange again.
          e.target.value = "";
        }}
      />

      {pending && (
        <div className="flex flex-col gap-3 rounded-bcc-lg border border-bcc-border p-3">
          {picked !== null && (
            <div className="flex flex-col gap-3 sm:flex-row">
              {/* eslint-disable-next-line @next/next/no-img-element -- a blob: preview; next/image can't load one */}
              <img
                src={picked.preview}
                alt=""
                className="h-24 w-full rounded-bcc-md border border-bcc-border object-contain sm:w-32 sm:shrink-0"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <label htmlFor={descriptionId} className="text-sm text-bcc-text">
                  Describe the picture
                </label>
                <input
                  ref={descriptionRef}
                  id={descriptionId}
                  type="text"
                  value={description}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  aria-describedby={hintId}
                  readOnly={step === "uploading"}
                  onChange={(e) => setDescription(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    void add();
                  }}
                  className={FIELD_INPUT_CLASS}
                />
                <p id={hintId} className="text-[12px] text-bcc-text-secondary">
                  For people who can&apos;t see it. Leave it empty if the picture is only decoration.
                </p>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {picked !== null && (
              <button
                type="button"
                disabled={disabled || step === "uploading"}
                onClick={() => void add()}
                className={BUTTON_ROLE.secondary}
              >
                Add to article
              </button>
            )}
            <button type="button" onClick={cancel} className={BUTTON_ROLE.quiet}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Always mounted, so screen readers announce the text when it changes. */}
      <p role="status" className="text-[12px] text-bcc-text-secondary empty:hidden">
        {step === "preparing"
          ? "Preparing the picture…"
          : step === "uploading"
            ? "Uploading the picture…"
            : added
              ? "Picture added to the text."
              : ""}
      </p>
      {error !== null && (
        <p role="alert" className="text-[12px] text-bcc-text-error">
          {error}
        </p>
      )}
    </div>
  );
}
