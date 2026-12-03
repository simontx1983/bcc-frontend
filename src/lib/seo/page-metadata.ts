/**
 * Metadata for a fixed page (a directory, sign-in, a marketing page): its
 * title, description and canonical path, repeated into the Open Graph and
 * Twitter tags a pasted link's preview reads. Without them a shared link
 * to /communities, /members or /login showed a bare URL (vibe audit #3,
 * 2026-12-03).
 *
 * No image entries: the `opengraph-image` / `twitter-image` file
 * conventions supply them (the root one in src/app, or a route's own), and
 * the root layout's `metadataBase` makes every URL absolute.
 */

import type { Metadata } from "next";

export const SITE_NAME = "Blue Collar Crypto";

export function staticPageMetadata({
  title,
  description,
  path,
}: {
  /** The full title, e.g. "Members · Blue Collar Crypto". */
  title: string;
  description: string;
  /** The canonical path, e.g. "/members". */
  path: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}
