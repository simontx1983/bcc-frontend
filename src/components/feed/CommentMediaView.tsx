"use client";

/**
 * A comment's attached media (§3.5): one photo XOR gif. Under the comment in
 * its thread, and under a reported comment in the staff queue.
 *
 * Both open a zoom. The feed Lightbox wants a whole FeedItem and a comments
 * panel, the wrong shape for one attachment, so this uses the shared Dialog
 * directly, styled like it: the same dark backdrop and round close button.
 */

import { X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { Dialog } from "@/components/ui/Dialog";
import type { CommentMedia } from "@/lib/api/types";
import { isWpMediaUrl } from "@/lib/media";

/** Capped display box for a comment attachment — keeps tall media from dominating the row. */
const COMMENT_MEDIA_MAX_HEIGHT = 280;

export function CommentMediaView({ media }: { media: CommentMedia }) {
  const [zoomed, setZoomed] = useState(false);
  const isPhoto = media.kind === "photo";

  const img = isWpMediaUrl(media.url) ? (
    // WP-hosted comment photo → Vercel image CDN. Server-provided
    // width/height keep the reserved box honest; fall back to a
    // landscape hint when the API omits them (pre-slice-4 rows).
    <Image
      src={media.url}
      alt=""
      width={media.width !== undefined && media.width > 0 ? media.width : 600}
      height={media.height !== undefined && media.height > 0 ? media.height : 400}
      sizes="(max-width: 640px) 90vw, 480px"
      className="h-auto w-auto max-w-full rounded-xl border border-[var(--bcc-border)] object-contain"
      style={{ maxHeight: COMMENT_MEDIA_MAX_HEIGHT }}
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- Giphy GIFs (already a CDN) — outside the next/image allowlist; see lib/media.ts
    <img
      src={media.url}
      alt=""
      loading="lazy"
      decoding="async"
      {...(media.width !== undefined && media.width > 0 ? { width: media.width } : {})}
      {...(media.height !== undefined && media.height > 0 ? { height: media.height } : {})}
      className="h-auto w-auto max-w-full rounded-xl border border-[var(--bcc-border)] object-contain"
      style={{ maxHeight: COMMENT_MEDIA_MAX_HEIGHT }}
    />
  );

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label={isPhoto ? "View image" : "View GIF"}
        className="block max-w-full rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bcc-accent)]"
      >
        {img}
      </button>

      {zoomed && (
        <Dialog title={isPhoto ? "Image" : "GIF"} bare center backdropClassName="bg-ink/90 backdrop-blur-md" onClose={() => setZoomed(false)}>
          <div className="relative flex max-h-[92vh] max-w-[92vw] items-center justify-center">
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Close"
              className="fixed right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink/60 text-paper backdrop-blur-sm transition-colors hover:bg-ink"
            >
              <X size={18} strokeWidth={2} aria-hidden />
            </button>
            {isWpMediaUrl(media.url) ? (
              <Image
                src={media.url}
                alt=""
                width={media.width !== undefined && media.width > 0 ? media.width : 1600}
                height={media.height !== undefined && media.height > 0 ? media.height : 1200}
                sizes="92vw"
                className="h-auto w-auto max-h-[92vh] max-w-[92vw] rounded-xl object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- non-WP host (GIF zoom lands here) — outside the next/image allowlist; see lib/media.ts
              <img src={media.url} alt="" className="max-h-[92vh] max-w-[92vw] rounded-xl object-contain" />
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
