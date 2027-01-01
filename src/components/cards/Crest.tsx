"use client";

/**
 * Crest — the card's 108px circular portrait: either the operator's
 * avatar or a stencil monogram, behind a single accent ring.
 *
 * Was three concentric hex layers on cardstock. The hex retired with the
 * cardstock face; ONE ring is the whole treatment now, and the chain-
 * colour multiply overlay went with it — nothing inside the portrait is
 * tinted by chain or kind any more.
 *
 * A mild saturation/contrast trim survives on the photo so portraits
 * read as ID shots rather than Instagram crops. A network's logo on its
 * Hall keeps its own colours.
 *
 * Fallback: stencil initials in the monogram color when image_url is
 * null (server returns null for pages with no PeepSo photo and members
 * without a Gravatar / WP avatar).
 */

import { type ChangeEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";

import { useUploadPageAvatar, useDeletePageAvatar } from "@/hooks/usePageAvatar";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { humanizeCode, retryAfterSeconds } from "@/lib/api/errors";
import type { Card } from "@/lib/api/types";
import { isHallLogo } from "@/lib/communities/hall-logos";
import { formatWaitDuration } from "@/lib/format";
import { UnusableImageError } from "@/lib/images/prepare-image";
import { unusableImageCopy, UPLOAD_ERROR_COPY } from "@/lib/images/upload-error-copy";
import { isWpMediaUrl } from "@/lib/media";

/** How long an armed "CONFIRM REMOVE" waits for the second tap. */
export const REMOVE_CONFIRM_MS = 5000;

/** Why the picture is still the old one. The server lets only the page's operator change it. */
const NOT_YOUR_PAGE = "You can't change this page's picture.";

function uploadFailure(err: Error): string {
  if (err instanceof UnusableImageError) return unusableImageCopy(err, "Picture");
  const wait = retryAfterSeconds(err);
  return humanizeCode(
    err,
    {
      ...UPLOAD_ERROR_COPY,
      bcc_forbidden: NOT_YOUR_PAGE,
      bcc_rate_limited: `Your picture wasn't uploaded. Try again in ${wait === null ? "a few minutes" : formatWaitDuration(wait)}.`,
    },
    UPLOAD_ERROR_COPY.bcc_upload_failed,
  );
}

function removeFailure(err: Error): string {
  return humanizeCode(
    err,
    { bcc_unauthorized: UPLOAD_ERROR_COPY.bcc_unauthorized, bcc_forbidden: NOT_YOUR_PAGE },
    "Couldn't remove the picture. Try again.",
  );
}

export function Crest({
  card,
  canEditAvatar = false,
  size = 108,
}: {
  card: Card;
  /**
   * The page image editor: upload and remove. Only a page card's header
   * crest is ever editable (EntityProfile, gated by the server's
   * `can_edit_image`); cards and member avatars never are here (a member's
   * avatar is edited in settings).
   */
  canEditAvatar?: boolean;
  /**
   * The circle's diameter in px. 108 on the card; a detail page's header
   * draws it smaller (Site Structure A §12).
   */
  size?: number;
}) {
  // The initials keep the card's proportion (38px in a 108px circle).
  const initialsPx = Math.round((38 * size) / 108);
  const { initials, image_url: imageUrl, image_fallback_url: imageFallbackUrl } = card.crest;

  // Page cards (validator / project / creator) edit their image through
  // the claimer-gated /pages/{id}/avatar routes, keyed by the card id.
  const editable = canEditAvatar && card.card_kind !== "member";

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload + remove. The hooks invalidate the `["card"]` root and call
  // router.refresh() internally so the crest re-resolves (an uploaded
  // image ranks above the auto logo; delete reverts to logo / initials).
  // Called unconditionally (Rules of Hooks); idle unless edited.
  const pageUpload = useUploadPageAvatar(card.id);
  const pageDelete = useDeletePageAvatar(card.id);

  const handleOpenPicker = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    // Only the newest action's failure is shown.
    pageDelete.reset();
    pageUpload.mutate(file);
    // Reset so picking the same file twice re-triggers onChange.
    event.target.value = "";
  };

  // Removing is two taps: the first arms "CONFIRM REMOVE", the second
  // deletes. Leaving the button or waiting REMOVE_CONFIRM_MS disarms it,
  // so a stray tap can never delete the page image on its own.
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  useEffect(() => {
    if (!confirmingRemove) {
      return;
    }
    const timer = window.setTimeout(() => setConfirmingRemove(false), REMOVE_CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [confirmingRemove]);

  const handleRemove = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!confirmingRemove) {
      setConfirmingRemove(true);
      return;
    }
    setConfirmingRemove(false);
    pageUpload.reset();
    pageDelete.mutate();
  };

  const hasImage = imageUrl !== null && imageUrl !== "";
  // Remove only when an image is actually present.
  const canRemoveImage = editable && hasImage;

  // The editor's controls sit in the flow UNDER the circle, never on it: a
  // header crest is too small to carry them on its edge (REMOVE there
  // covered a quarter of the UPDATE target), and a label like "UPLOADING…"
  // would be cut by the circle's edge.
  const removeLabel = pageDelete.isPending ? "REMOVING…" : confirmingRemove ? "CONFIRM REMOVE" : "REMOVE";
  const removeButton = canRemoveImage ? (
    <button
      type="button"
      onClick={handleRemove}
      onBlur={() => setConfirmingRemove(false)}
      aria-label={confirmingRemove ? "Confirm: remove page image" : "Remove page image"}
      disabled={pageDelete.isPending || pageUpload.isPending}
      // A 44px tap area that starts at the circle's edge and grows downwards:
      // the whole circle is the UPDATE button.
      className="bcc-mono relative cursor-pointer whitespace-nowrap rounded-full px-2 py-0.5 backdrop-blur before:absolute before:inset-x-0 before:-top-1.5 before:h-11 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-accent)] disabled:cursor-wait"
      style={{
        fontSize: "10px",
        letterSpacing: "0.14em",
        background: "rgb(var(--bcc-black-rgb) / 0.72)",
        color: "var(--bcc-white)",
      }}
    >
      {removeLabel}
    </button>
  ) : null;

  // While an upload runs, the line under the circle says so (and REMOVE
  // waits); inside the circle the strip shows only "…". The status node is
  // ALWAYS mounted (visually hidden while idle, so it takes no room) and
  // only its text changes: some screen readers miss a live region that is
  // inserted with its text already in it.
  const statusLine = (
    <span
      role="status"
      className={pageUpload.isPending ? "bcc-mono whitespace-nowrap text-bcc-text-secondary" : "sr-only"}
      style={pageUpload.isPending ? { fontSize: "10px", letterSpacing: "0.16em" } : undefined}
    >
      {pageUpload.isPending ? "UPLOADING…" : ""}
    </span>
  );

  // Inline error surface: under the circle when the upload OR remove
  // mutation fails. The sentences are wider than the circle, so they wrap.
  const failure =
    pageDelete.error !== null
      ? removeFailure(pageDelete.error)
      : pageUpload.error !== null
        ? uploadFailure(pageUpload.error)
        : null;
  const errorLine =
    failure !== null ? (
      <span
        role="alert"
        className="bcc-mono max-w-[22ch] text-center text-[11px] leading-snug text-bcc-text-error"
      >
        {failure}
      </span>
    ) : null;

  const circle = (
    <div
      className="group relative"
      style={{ width: size, height: size, flex: "none" }}
    >
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
        style={{
          background: "var(--bcc-surface-hover)",
          // ONE ring. The cream inner border, the elite gold halo and the
          // Proven violet ring were all removed during design and are not
          // to be reintroduced — the violet in particular "read as damage,
          // not reward". Pinned --bcc-primary rather than --bcc-accent so
          // the ring can't turn orange on an orange project card.
          boxShadow:
            "0 0 0 3px var(--bcc-primary), 0 6px 14px -4px rgb(var(--bcc-black-rgb) / 0.45)",
        }}
      >
        {hasImage ? (
        // Tailwind's preflight sets `img { max-width: 100%; height: auto }`,
        // which overrides absolute-position sizing for replaced elements.
        // Wrapping in an absolutely-positioned div lets the div take the
        // inset-derived size and the img fill it.
        <div className="absolute inset-0">
          {isWpMediaUrl(imageUrl) ? (
            <Image
              src={imageUrl}
              alt=""
              fill
              sizes={`${size}px`}
              className="object-cover"
              style={{ filter: "saturate(0.92) contrast(1.02)" }}
            />
          ) : (
            // Non-WP host (page-card art can be NFT/IPFS) — outside the
            // next/image allowlist (see lib/media.ts). F-187 fallback
            // chain; exhausted → the same initials as the no-image state.
            <FallbackImg
              src={imageUrl}
              fallbackSrc={imageFallbackUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
              style={isHallLogo(imageUrl) ? undefined : { filter: "saturate(0.92) contrast(1.02)" }}
              placeholder={
                <span
                  className="bcc-stencil flex h-full w-full items-center justify-center"
                  style={{ fontSize: initialsPx, lineHeight: 1, color: "var(--bcc-text-secondary)" }}
                >
                  {initials}
                </span>
              }
            />
          )}
        </div>
      ) : (
        // Initials take the THEME text colour, not the server's
        // `crest.monogram_color`. That value is a fixed hex chosen against
        // the old cream cardstock, so on the theme-aware surface it stayed
        // near-black while the card flipped dark — legible in light mode,
        // nearly invisible in dark. Same class of bug as the `text-ink`
        // rule in CLAUDE.md.
        <span
          className="bcc-stencil relative z-[2]"
          style={{ fontSize: initialsPx, lineHeight: 1, color: "var(--bcc-text-secondary)" }}
        >
          {initials}
        </span>
      )}

        {/* Owner upload affordance — covers the whole circle. Default
            state is invisible (pointer events stay enabled so the click
            target is still live); hover/focus reveals a scrim + UPDATE
            label. A touch screen has no hover, so there the label always
            shows. The hidden file input is anchored next to the button so
            the picker opens from the crest itself, without a separate
            modal. Only a page's detail-header crest is an editor. */}
        {editable && (
          <>
            <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
            aria-label="Upload new avatar"
          />
          <button
            type="button"
            onClick={handleOpenPicker}
            aria-label="Update avatar"
            disabled={pageUpload.isPending || pageDelete.isPending}
            // z-[10]: interactive affordances live at 10+ (see globals.css),
            // so the button stays above anything layered over the header
            // crest. (It dates from the card crest, where it had to clear the
            // z-5 .bcc-card-body-link overlay; the card is no longer an
            // editor.)
            className="group absolute inset-0 z-[10] cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-accent)] disabled:cursor-wait"
          >
            {/* Hover/focus label — solid strip pinned to the BOTTOM of
                the circle so the text always reads cleanly regardless of
                what the avatar photo looks like. Default state is
                invisible under a mouse; pointer-events on the button stay
                active so the click target is the whole circle, not just the
                strip. */}
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-100 [@media(hover:none)]:opacity-100"
              style={{
                background: "rgb(var(--bcc-black-rgb) / 0.72)",
                color: "var(--bcc-white)",
                paddingTop: "5px",
                paddingBottom: "5px",
                fontFamily: "var(--font-mono), ui-monospace, monospace",
                fontSize: "10px",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              {/* "UPLOADING…" would be cut by the circle's edge at header
                  size; the status line under the circle says it instead. */}
              {pageUpload.isPending ? "…" : "UPDATE"}
            </span>
          </button>
          </>
        )}
      </div>
    </div>
  );

  // A card crest (not editable) is just the circle.
  if (!editable) {
    return circle;
  }
  // The editor: the circle, then its controls in the flow beneath it.
  return (
    <div className="flex flex-col items-center gap-1.5">
      {circle}
      {statusLine}
      {pageUpload.isPending ? null : removeButton}
      {errorLine}
    </div>
  );
}
