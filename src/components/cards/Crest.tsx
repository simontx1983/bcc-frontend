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
 * read as ID shots rather than Instagram crops.
 *
 * Fallback: stencil initials in the monogram color when image_url is
 * null (server returns null for pages with no PeepSo photo and members
 * without a Gravatar / WP avatar).
 */

import { type ChangeEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { useUploadAvatar } from "@/hooks/useUpdateProfile";
import { useUploadPageAvatar, useDeletePageAvatar } from "@/hooks/usePageAvatar";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { isWpMediaUrl } from "@/lib/media";
import type { Card } from "@/lib/api/types";

/** The card's crest diameter. Anything smaller is a header crest. */
const CARD_CREST_SIZE = 108;

/** How long an armed "CONFIRM REMOVE" waits for the second tap. */
export const REMOVE_CONFIRM_MS = 5000;

export function Crest({
  card,
  canEditAvatar,
  size = 108,
}: {
  card: Card;
  canEditAvatar: boolean;
  /**
   * The circle's diameter in px. 108 on the card; a detail page's header
   * draws it smaller (Site Structure A §12) with the same upload/remove.
   */
  size?: number;
}) {
  // The initials keep the card's proportion (38px in a 108px circle).
  const initialsPx = Math.round((38 * size) / 108);
  const { initials, image_url: imageUrl, image_fallback_url: imageFallbackUrl } = card.crest;

  // Member cards edit their avatar via /me/profile/avatar (PeepSo member
  // photo); page cards (validator/project/creator) edit via the claimer-
  // gated /pages/{id}/avatar routes, keyed by the card id. We call all
  // hooks unconditionally (Rules of Hooks) and pick the active mutation
  // by card_kind. Member behaviour is unchanged: same hook, same
  // `["user"]` invalidation, same router.refresh(); page mutations
  // own their `["card"]` invalidation + refresh inside the hook.
  const isPageCard = card.card_kind !== "member";

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  // Member avatar upload — hover "UPDATE AVATAR" hint, click opens the
  // picker, selection fires the PeepSo upload. Cache invalidation
  // (the `["user"]` prefix) refreshes the crest after upload; router.refresh()
  // rehydrates the server-rendered profile so adjacent surfaces (header
  // avatar, composer chip) reflect the change without a hard reload.
  const memberUpload = useUploadAvatar({
    onSuccess: () => {
      // useUser keys on ["user", handle]; the previous key matched no
      // query, so the crest never refreshed from the cache.
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      router.refresh();
    },
  });

  // Page (claimer) avatar — upload + remove. The hooks invalidate the
  // `["card"]` root and call router.refresh() internally so the crest
  // re-resolves (uploaded image ranks above the auto logo; delete
  // reverts to logo / initials).
  const pageUpload = useUploadPageAvatar(card.id);
  const pageDelete = useDeletePageAvatar(card.id);

  // Active upload mutation drives the picker + pending/error UI. Both
  // hooks expose the React Query shape, so the consuming JSX only needs
  // `.mutate` / `.isPending` / `.isError`.
  const activeUpload = isPageCard ? pageUpload : memberUpload;

  const handleOpenPicker = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    activeUpload.mutate(file);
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
    pageDelete.mutate();
  };

  const hasImage = imageUrl !== null && imageUrl !== "";
  // Remove affordance is page-only (member avatar removal lives in the
  // settings ProfileHero) and only when an image is actually present.
  const canRemoveImage = canEditAvatar && isPageCard && hasImage;

  // A header crest (smaller than the card's) is too small to carry REMOVE
  // on its edge: there it would cover a quarter of the UPDATE circle. So
  // below card size, REMOVE and the error line sit in the flow UNDER the
  // circle, always visible to the editor. On the card, REMOVE stays on
  // the top-right edge, revealed on hover or focus and unclickable while
  // hidden.
  const compact = size < CARD_CREST_SIZE;

  const removeLabel = pageDelete.isPending ? "REMOVING…" : confirmingRemove ? "CONFIRM REMOVE" : "REMOVE";
  const removeReveal = compact
    ? ""
    : confirmingRemove
      ? "absolute right-0 top-1 opacity-100"
      : "absolute right-0 top-1 pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100";
  const removeButton = canRemoveImage ? (
    <button
      type="button"
      onClick={handleRemove}
      onBlur={() => setConfirmingRemove(false)}
      aria-label={confirmingRemove ? "Confirm: remove page image" : "Remove page image"}
      disabled={pageDelete.isPending || activeUpload.isPending}
      // z-[11]: above the UPDATE circle and the z-5 nav overlay.
      className={`bcc-mono z-[11] cursor-pointer whitespace-nowrap rounded-full px-2 py-0.5 backdrop-blur transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-accent)] disabled:cursor-wait ${removeReveal}`}
      style={{
        fontSize: "8.5px",
        letterSpacing: "0.14em",
        background: "rgb(var(--bcc-black-rgb) / 0.72)",
        color: "var(--bcc-white)",
      }}
    >
      {removeLabel}
    </button>
  ) : null;

  // Inline error surface: below the circle when the upload OR remove
  // mutation fails. Quiet mono, doesn't break the card layout.
  const errorLine =
    canEditAvatar && (activeUpload.isError || pageDelete.isError) ? (
      <span
        role="alert"
        className={`bcc-mono whitespace-nowrap ${compact ? "" : "absolute left-1/2 z-[5] -translate-x-1/2"}`}
        style={{
          ...(compact ? {} : { bottom: "-18px" }),
          fontSize: "9px",
          letterSpacing: "0.16em",
          color: "var(--bcc-danger)",
        }}
      >
        {pageDelete.isError ? "REMOVE FAILED" : "UPLOAD FAILED"}
      </span>
    ) : null;

  const circle = (
    // Outer wrapper deliberately does NOT clip: on the card, the REMOVE
    // button and the error line sit outside the circle's edge and would
    // be swallowed by the overflow:hidden that the photo needs.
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
              style={{ filter: "saturate(0.92) contrast(1.02)" }}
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
            label. The hidden file input is anchored next to the button so
            the picker opens from inside the card without a separate
            modal. */}
        {canEditAvatar && (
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
            disabled={activeUpload.isPending || pageDelete.isPending}
            // z-[10]: above the card's z-5 .bcc-card-body-link nav overlay
            // (interactive affordances live at 10+ — see globals.css). The
            // old z-[4] only worked while the Portrait wrapper's own
            // stacking context existed, which also made it unclickable.
            className="group absolute inset-0 z-[10] cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-accent)] disabled:cursor-wait"
          >
            {/* Hover/focus label — solid strip pinned to the BOTTOM of
                the circle so the text always reads cleanly regardless of
                what the avatar photo looks like. Default state is
                invisible; pointer-events on the button stay active so
                the click target is the whole circle, not just the strip. */}
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-100"
              style={{
                background: "rgb(var(--bcc-black-rgb) / 0.72)",
                color: "var(--bcc-white)",
                paddingTop: "5px",
                paddingBottom: "5px",
                fontFamily: "var(--font-mono), ui-monospace, monospace",
                fontSize: "8.5px",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              {activeUpload.isPending ? "UPLOADING…" : "UPDATE"}
            </span>
          </button>
          </>
        )}
      </div>

      {/* On the card: REMOVE on the circle's top-right edge (clear of the
          bottom UPDATE strip) and the error line under the circle. */}
      {!compact && removeButton}
      {!compact && errorLine}
    </div>
  );

  if (!compact) {
    return circle;
  }
  // Header crest: REMOVE and the error line in the flow under the circle.
  return (
    <div className="flex flex-col items-center gap-1.5">
      {circle}
      {removeButton}
      {errorLine}
    </div>
  );
}
