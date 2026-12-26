/**
 * media.ts — decides which remote images may go through next/image.
 *
 * WP-hosted media (PeepSo avatars, cover photos, feed/comment photos)
 * is served through Vercel's image CDN; everything else — Giphy,
 * Gravatar, arbitrary NFT-marketplace/IPFS hosts, blob: previews —
 * keeps a raw <img>, because next/image requires an allow-listed host
 * and those are either already CDNs or not enumerable.
 *
 * Keep the host/path rules here in sync with images.remotePatterns in
 * next.config.ts — a URL this helper approves that the config doesn't
 * allow would 400 at /_next/image.
 */

import { clientEnv } from "@/lib/env";

/**
 * cms.* is the WP origin after the domain cutover; the bare apex stays
 * listed because media rows written before it still carry that host.
 */
const LIVE_MEDIA_HOSTS: ReadonlySet<string> = new Set(["cms.bluecollarcrypto.io", "bluecollarcrypto.io"]);

const WP_MEDIA_HOSTS: ReadonlySet<string> = new Set(
  [
    ...LIVE_MEDIA_HOSTS,
    "stage.bluecollarcrypto.io",
    // Local-by-Flywheel dev origin; also covered dynamically via
    // BCC_API_URL below, listed here so a prod build pointed at a
    // different API host still recognizes local fixtures.
    "blue-collar-crypto-custom.local",
    apiHost(),
  ].filter((h): h is string => h !== null)
);

function apiHost(): string | null {
  try {
    return new URL(clientEnv.BCC_API_URL).hostname;
  } catch {
    return null;
  }
}

/**
 * True when `url` is WP-origin media that next/image may optimize:
 * an allow-listed host, under /wp-content/, and not an SVG (PeepSo
 * placeholder avatars are SVGs; next/image blocks SVG by default and
 * we deliberately keep dangerouslyAllowSVG off — SVG sources stay on
 * the existing <img>/initials fallback paths).
 */
export function isWpMediaUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // Relative, blob:, data: — not eligible.
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }
  if (!WP_MEDIA_HOSTS.has(parsed.hostname)) {
    return false;
  }
  if (!parsed.pathname.startsWith("/wp-content/")) {
    return false;
  }
  if (parsed.pathname.toLowerCase().endsWith(".svg")) {
    return false;
  }
  return true;
}

/** The picture types the upload route takes (BlogCoverImageWriter, bcc-trust). */
const PICTURE_ENDING = /\.(?:jpe?g|jpe|png|webp|gif)$/i;

/** The WordPress this build talks to, as an origin; null when unreadable. */
function apiOrigin(): string | null {
  try {
    return new URL(clientEnv.BCC_API_URL).origin;
  } catch {
    return null;
  }
}

/**
 * The address of a picture uploaded to BCC, as the URL parser reads it, or
 * null when `url` is anything else.
 *
 * For a picture address a member typed (an article's or announcement's
 * text): the browser loads it from every reader's device, so only our own
 * uploads may load. Decided on the PARSED address, and the parsed address is
 * what callers render, so what was checked is what is requested.
 *
 *   - Where: the live hosts over https, or exactly the WordPress this build
 *     talks to. So a preview build on the staging API shows staging's
 *     uploads and local development shows local ones, while the live site
 *     takes neither.
 *   - What: a picture file under `/wp-content/uploads/`, no user name or
 *     password. The parser has already resolved plain and percent-encoded
 *     dot segments; an encoded slash or backslash can hide one from it, so
 *     those are refused.
 *   - The query and fragment are dropped: a member would otherwise choose
 *     what every reader's browser sends to our server.
 */
export function wpUploadHref(url: string): string | null {
  let parsed: URL;
  let path: string;
  try {
    parsed = new URL(url);
    path = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  const live = parsed.protocol === "https:" && parsed.port === "" && LIVE_MEDIA_HOSTS.has(parsed.hostname);
  const ownApi = /^https?:$/.test(parsed.protocol) && parsed.origin === apiOrigin();
  if (!live && !ownApi) return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (/%(?:2f|5c)/i.test(parsed.pathname)) return null;
  if (!path.startsWith("/wp-content/uploads/") || !PICTURE_ENDING.test(path)) return null;
  return parsed.origin + parsed.pathname;
}
