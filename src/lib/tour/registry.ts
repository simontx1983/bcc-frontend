/**
 * Tour registry — the catalogue of contextual tours. Each step points at a
 * stable `data-bcc-tour="feature.name"` target wired into the real UI (see
 * the components under src/components that carry those attributes). Adding a
 * tour is data-only: append a TourDefinition here, drop the matching
 * data-bcc-tour attributes on the target elements, and (optionally) call
 * useAutoStartTour on the surface where it should fire first-visit.
 *
 * Copy register: calm, observational, blue-collar. No hype, no pressure —
 * these explain, they don't nudge.
 */

import { setOffcanvasOpen } from "@/lib/offcanvas-store";
import type { TourDefinition } from "@/lib/tour/types";

// Matches the CSS breakpoint that swaps the desktop LeftSidebar for the
// mobile offcanvas (globals.css .bcc-mobile-nav / .bcc-col-left rules).
const MOBILE_BREAKPOINT_PX = 768;

const HOME_FEED: TourDefinition = {
  id: "home-feed",
  label: "The Floor",
  steps: [
    {
      center: true,
      title: "Welcome to the Floor.",
      body: "This is your feed — validators, projects, and creators you watch, plus what the wider floor is signalling. Here's a quick lay of the land.",
    },
    {
      target: '[data-bcc-tour="feed.item"]',
      title: "Every post is on the record.",
      body: "Reviews, vouches, disputes, and posts all land here. Nothing disappears — the chain remembers.",
      placement: "auto",
    },
    {
      target: '[data-bcc-tour="rankchip.trigger"]',
      title: "Rank tells you who's earned it.",
      body: "Tap any rank chip to see how that member's reputation was built — who backed them, and how reliable those judges are.",
      placement: "auto",
    },
    {
      // The on-feed composer box (present on mobile AND desktop). The
      // sidebar trigger is desktop-only, so targeting the box keeps this
      // step working on every viewport.
      target: '[data-bcc-tour="composer.box"]',
      title: "Say your piece.",
      body: "Post an update, drop a review, or open a dispute from here. Your record starts with your first move.",
      placement: "bottom",
    },
    {
      // On desktop this targets the LeftSidebar's Watching item directly.
      // On mobile the same nav item only exists inside the offcanvas
      // drawer, and only on-screen while it's open — force it open for
      // this step (see lib/offcanvas-store.ts) and close it again on the
      // way out. Harmless no-op on desktop, where the offcanvas panel is
      // CSS-hidden regardless of this flag.
      target: '[data-bcc-tour="nav.watching"]',
      title: "Your watchlist lives here.",
      body: "Everyone you watch is one click away. Add or drop anyone, any time — it shapes what your Floor shows.",
      placement: "right",
      // Bigger than the other steps' default (8px) — this target is now
      // just the icon+label cluster (not a full-width row hugging a
      // screen edge like the other steps have to worry about), so there's
      // room to give it a more generous, deliberate-looking gap.
      padding: 12,
      beforeEnter: () => {
        // Not modal: the tour card holds focus while the menu is open under it.
        if (window.innerWidth < MOBILE_BREAKPOINT_PX) setOffcanvasOpen(true, { modal: false });
      },
      afterLeave: () => setOffcanvasOpen(false),
    },
  ],
};

// NOTE: there are deliberately NO standalone "rankchip" or "composer"
// tours. The rank-explainer modal and the composer box each explain
// themselves on open, so a separate spotlight tour would be redundant.
// The home-feed tour already points both out on first visit.

const PROFILE: TourDefinition = {
  id: "profile",
  label: "Your profile",
  steps: [
    {
      target: '[data-bcc-tour="profile.header"]',
      title: "This is your record.",
      body: "Your reputation, reliability, and what you've done on the floor — all in one place. Others see the public side of this.",
      placement: "bottom",
    },
  ],
};

const DISPUTES: TourDefinition = {
  id: "disputes",
  label: "Disputes",
  steps: [
    {
      target: '[data-bcc-tour="disputes.room"]',
      title: "Disputes get a fair hearing.",
      body: "When a page owner disputes a downvote, members vote on whether it was fair, and BCC staff confirm the result. The count stays hidden until staff have decided.",
      placement: "auto",
    },
  ],
};

export const tourRegistry: Record<string, TourDefinition> = {
  [HOME_FEED.id]: HOME_FEED,
  [PROFILE.id]: PROFILE,
  [DISPUTES.id]: DISPUTES,
};
