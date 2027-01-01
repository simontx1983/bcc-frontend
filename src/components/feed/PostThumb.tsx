/**
 * PostThumb — the photo or GIF of a post, as the small picture in a compact
 * preview that is itself a link: "More from" on the post page, and the
 * original inside a quote. Renders nothing for a post without one.
 */

import Image from "next/image";

import { readString } from "@/components/feed/postBody";
import { isWpMediaUrl } from "@/lib/media";
import type { FeedItem } from "@/lib/api/types";

export function PostThumb({
  item,
  alt = "",
  width,
  className,
}: {
  item: FeedItem;
  /** "" where the words beside it say enough. */
  alt?: string;
  /** The widest it is drawn, in CSS pixels. */
  width: number;
  /** Height, margin and corners. */
  className: string;
}) {
  const url = readString(item.body, "photo_url") ?? readString(item.body, "gif_url");
  if (url === null) return null;
  const classes = `${className} w-full border border-[var(--bcc-border)] object-cover`;

  return isWpMediaUrl(url) ? (
    <Image src={url} alt={alt} width={width} height={80} sizes={`${width}px`} className={classes} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- non-WP host (Giphy GIFs land here) — outside the next/image allowlist; see lib/media.ts
    <img src={url} alt={alt} className={classes} loading="lazy" />
  );
}
