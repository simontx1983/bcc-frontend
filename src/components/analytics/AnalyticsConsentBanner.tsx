"use client";

/**
 * AnalyticsConsentBanner — the one-time product-analytics choice.
 *
 * Shown only when PostHog is configured for this build and the device has
 * not chosen yet. Not modal: the page stays usable, and nothing is
 * recorded while it is open. Both answers carry equal visual weight. The
 * choice can be changed later from the Privacy and Cookie pages
 * (`AnalyticsConsentControl`).
 *
 * Static — no entrance animation, so there is nothing for reduced motion
 * to flatten. Compact: a run-in heading, and one row from xl up, at most
 * 720px so it stays clear of the sidebars (UI audit A16). It sits above the mobile
 * bottom nav instead of over it, in the shared BottomSlot (F-514), so it
 * stacks with the other bottom-centre notices instead of covering them.
 */

import Link from "next/link";
import { useId } from "react";

import { BottomSlot } from "@/components/ui/BottomSlot";
import { useAnalyticsConsent } from "@/hooks/useAnalyticsConsent";
import {
  isAnalyticsConfigured,
  setAnalyticsConsent,
} from "@/lib/analytics/posthog";

export function AnalyticsConsentBanner() {
  const consent = useAnalyticsConsent();
  const headingId = useId();

  if (!isAnalyticsConfigured || consent !== null) return null;

  return (
    <BottomSlot>
      {/* Compact (UI audit A16): a phone's first screen lost over a quarter
          of its height to this card, and on the landing it covered the hero.
          The heading runs in to the text and the padding is tighter. From xl
          up it's one row, the two answers beside the text, capped at 720px:
          BottomSlot centres on the page, not the app shell's centre column,
          so anything wider (or the row below xl) covered the sidebars. The
          words, the two answers and their equal weight are unchanged. */}
      <section
        aria-labelledby={headingId}
        className="bcc-panel pointer-events-auto flex w-[min(460px,calc(100vw-2rem))] flex-col gap-2 p-3 shadow-2xl xl:w-[min(720px,calc(100vw-3rem))] xl:flex-row xl:items-center xl:gap-6 xl:px-5"
      >
        {/* The type is set here, not on the inline <p>: an inline element
            can't shrink its lines below the block's own line height. */}
        <div className="min-w-0 font-serif text-[13px] leading-snug text-bcc-text-secondary md:text-sm xl:flex-1">
          <h2
            id={headingId}
            className="bcc-mono mr-2 inline text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary"
          >
            Analytics
          </h2>
          <p className="inline">
            May we record which pages you open and a few actions, such as
            publishing a post, to see how the site is used? This uses PostHog.
            Page addresses are sent without query strings, and nothing is
            recorded unless you allow it. You can change this later on the{" "}
            <Link href="/privacy" className="text-[var(--bcc-accent-text)] underline">
              Privacy page
            </Link>
            .
          </p>
        </div>
        <div className="flex gap-2 xl:w-60 xl:shrink-0">
          <button
            type="button"
            onClick={() => void setAnalyticsConsent("granted")}
            className="bcc-btn bcc-btn-outline bcc-btn-sm min-h-[44px] flex-1 justify-center text-bcc-text"
          >
            Allow
          </button>
          <button
            type="button"
            onClick={() => void setAnalyticsConsent("denied")}
            className="bcc-btn bcc-btn-outline bcc-btn-sm min-h-[44px] flex-1 justify-center text-bcc-text"
          >
            Decline
          </button>
        </div>
      </section>
    </BottomSlot>
  );
}
