/**
 * Home — the Floor.
 *
 * Authed only — middleware rewrites anon `/` to the (marketing) landing
 * before this ever renders (Item 7), so there's no anon branch here
 * anymore: personal "shift briefing" (greeting + §O3 status block via
 * FloorBriefing) → Composer → FeedView. Dense and operational, not a
 * marketing surface — that's `/welcome`'s job now.
 *
 * The FeedView component is `"use client"` (state, infinite query,
 * mutations) — only `isAuthenticated` (a boolean) crosses the RSC
 * boundary, the same boundary discipline as <OnboardingWizard>.
 *
 * `?compose=1` deep link: NewPostTrigger sends signed-out viewers to
 * /login?callbackUrl=/?compose=1 — on successful sign-in they land
 * back here with the composer pre-expanded instead of the idle
 * collapsed row. Sign-up doesn't thread callbackUrl through, so
 * brand-new members never see this (see NewPostTrigger's doc comment).
 */

import { getServerSession } from "next-auth";

import { Composer } from "@/components/composer/Composer";
import { FeedView } from "@/components/feed/FeedView";
import { FloorBriefing } from "@/components/landing/FloorBriefing";
import { ResumeOnboardingPrompt } from "@/components/onboarding/ResumeOnboardingPrompt";
import { SeedViewerCard } from "@/components/system/SeedViewerCard";
import { TourAutoStart } from "@/components/tour/TourAutoStart";
import { getGreeting } from "@/lib/api/me-greeting-endpoint";
import type { MeGreetingResponse, ReputationTier } from "@/lib/api/types";
import { authOptions } from "@/lib/auth";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

interface PageProps {
  // Next 15 App Router: searchParams is async per the routes contract.
  searchParams: Promise<{ compose?: string }>;
}

/**
 * The signed-in home is the Floor's feed. Guests (and link previews) get
 * /welcome at this address instead, which carries the landing's title.
 */
export const metadata = staticPageMetadata({
  title: "The Floor",
  description: "The Floor — trust, identity, and reputation for crypto operators.",
  path: "/",
});

export default async function HomePage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  const isAuthenticated = session !== null;
  const { compose } = await searchParams;

  // What Home shows of the viewer themselves: the greeting line and the post
  // box's picture, name, tier and rank. One small read, not their whole
  // profile. Without an answer the page stands without them.
  //
  // The card then goes to the client cache (SeedViewerCard), so the header has
  // the picture before its first poll answers.
  const viewerToken = session?.bccToken ?? "";
  const readAt = Date.now();
  let greeting: MeGreetingResponse | null = null;
  if (viewerToken !== "") {
    try {
      greeting = await getGreeting(viewerToken);
    } catch {
      greeting = null;
    }
  }
  const me = greeting?.me ?? null;

  // §C1 identity-header fields for the Composer. A tier that could not be read
  // is not "Neutral": without tier and rank there is no chip (an empty rank
  // label hides it).
  const reputationTier: ReputationTier = me?.reputation_tier ?? "neutral";
  const tierLabel = me?.reputation_tier_label ?? "Neutral";
  const rankLabel = me !== null && me.reputation_tier !== null ? (me.rank_label ?? "") : "";

  return (
    <div className="min-h-screen pb-24">
      {/* F-565 (testnet audit): the page needs a top-level heading; the
          design has no visible title, so it is for screen readers only. */}
      <h1 className="sr-only">The Floor</h1>
      {me !== null && <SeedViewerCard card={me} readAt={readAt} />}
      {/* First-visit walkthrough of the Floor. Self-guards: won't fire if
          already seen, or if another tour is running. */}
      {isAuthenticated && <TourAutoStart tourId="home-feed" />}

      {/* "Resume setup?" nudge for an interrupted onboarding wizard.
          Self-guards: renders nothing unless real, undismissed progress
          exists in localStorage — see its own doc comment. */}
      {isAuthenticated && <ResumeOnboardingPrompt />}

      {isAuthenticated && (
        <>
          <FloorBriefing greeting={greeting} />

          {/* §D1 composer — auth-only inline status form. v1.5 quiet
              idle row; expands on click. Long-form lives on the
              author's blog tab CREATE sub-tab. Tagged for the home-feed
              tour's posting step — this box is present on mobile AND
              desktop (unlike the sidebar trigger). */}
          <div data-bcc-tour="composer.box">
          <Composer
            viewerAvatarUrl={me?.avatar_url}
            viewerHandle={session.user.handle}
            viewerDisplayName={me?.display_name ?? null}
            viewerReputationTier={reputationTier}
            viewerTierLabel={tierLabel}
            viewerRankLabel={rankLabel}
            startExpanded={compose === "1"}
          />
          </div>
        </>
      )}

      <FeedView isAuthenticated={isAuthenticated} />
    </div>
  );
}
