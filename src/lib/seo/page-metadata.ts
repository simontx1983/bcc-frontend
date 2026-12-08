/**
 * Metadata for a fixed page (a directory, sign-in, a marketing page): its
 * title, description and canonical path, repeated into the Open Graph and
 * Twitter tags a pasted link's preview reads. Without them a shared link
 * to /communities, /members or /login showed a bare URL (vibe audit #3,
 * 2026-12-03).
 *
 * Images: a page's own `openGraph` object replaces the root's whole,
 * including the image the root `opengraph-image` file adds, so the root's
 * images are named here. A route with its own image file (/for-validators)
 * passes `ownShareImage`, and names none: named images would replace its
 * file's. The root layout's `metadataBase` makes every URL absolute.
 */

import type { Metadata } from "next";

export const SITE_NAME = "Blue Collar Crypto";

/** The site's share card, src/app/opengraph-image.tsx (its `alt` matches; share-previews.test.ts checks). */
export const SITE_SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Blue Collar Crypto: the Floor",
} as const;

/** The same card through src/app/twitter-image.tsx. */
export const SITE_TWITTER_IMAGE = "/twitter-image";

export function staticPageMetadata({
  title,
  description,
  path,
  ownShareImage = false,
}: {
  /** The full title, e.g. "Members · Blue Collar Crypto". */
  title: string;
  description: string;
  /** The canonical path, e.g. "/members". */
  path: string;
  /** The route has its own opengraph-image / twitter-image files. */
  ownShareImage?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      type: "website",
      ...(ownShareImage ? {} : { images: [SITE_SHARE_IMAGE] }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ownShareImage ? {} : { images: [SITE_TWITTER_IMAGE] }),
    },
  };
}
