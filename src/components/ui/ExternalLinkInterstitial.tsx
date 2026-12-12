"use client";

/**
 * ExternalLinkInterstitial — the "You're leaving BCC" step in front of an
 * external link the server flagged (`interstitial: true` on a team post's
 * `body_links`).
 *
 * The destination is shown as TEXT, never as a link, so the reader sees
 * exactly where they are going before they choose. Continue is the only way
 * through: a real anchor opening a new tab with no opener and no referrer.
 * `Dialog` supplies the portal, focus trap, focus return and Escape.
 */

import { Dialog } from "@/components/ui/Dialog";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { isWebUrl } from "@/components/blog/markdown/url-allowlist";

export const INTERSTITIAL_COPY = {
  title: "You're leaving BCC",
  continue: "Continue",
  cancel: "Cancel",
} as const;

export function ExternalLinkInterstitial({
  url,
  onClose,
}: {
  url: string;
  onClose: () => void;
}) {
  const safe = isWebUrl(url);
  return (
    <Dialog title={INTERSTITIAL_COPY.title} onClose={onClose} panelClassName="max-w-md flex flex-col gap-4">
      {/* pr-6 keeps the heading clear of the corner close button. */}
      <h2 className="bcc-stencil pr-6 text-2xl text-bcc-text">{INTERSTITIAL_COPY.title}</h2>
      <p className="bcc-mono break-all text-[12px] text-bcc-text" data-testid="interstitial-destination">
        {url}
      </p>
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className={BUTTON_ROLE.secondary}
        >
          {INTERSTITIAL_COPY.cancel}
        </button>
        {safe && <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className={BUTTON_ROLE.primary}
        >
          {INTERSTITIAL_COPY.continue}
        </a>}
      </div>
    </Dialog>
  );
}
