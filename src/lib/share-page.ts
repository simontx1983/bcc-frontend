/**
 * Sharing a public page: the device's own share sheet, or, where there is
 * none, a copied link and three sites. ShareButton and a page header's "more"
 * menu (HeaderMoreMenu) offer the same choices in their own markup.
 *
 * `path` is an app route with a leading slash; the origin is read when the
 * reader presses, so no address is built on the server.
 */

/** Whether the device has its own share sheet. */
export function canUseNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

export function pageShareUrl(path: string): string {
  return `${typeof window !== "undefined" ? window.location.origin : ""}${path}`;
}

/** Opens the share sheet. False when the device has none. */
export function sharePageNatively(path: string, title: string): boolean {
  if (!canUseNativeShare()) return false;
  // Rejects when the reader cancels, which is not an error.
  void navigator.share({ title: `${title} on the Floor`, url: pageShareUrl(path) }).catch(() => {});
  return true;
}

/** Where a link can go without a share sheet. Mirrors PeepSo's provider set. */
export const SHARE_INTENTS: ReadonlyArray<{ label: string; build: (url: string) => string }> = [
  { label: "Share to X", build: (u) => `https://x.com/share?url=${encodeURIComponent(u)}` },
  { label: "Facebook", build: (u) => `https://www.facebook.com/sharer.php?u=${encodeURIComponent(u)}` },
  { label: "LinkedIn", build: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}` },
];
