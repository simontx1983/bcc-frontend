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
import { SeedUserQuery } from "@/components/system/SeedUserQuery";
import { TourAutoStart } from "@/components/tour/TourAutoStart";
import { getUser } from "@/lib/api/user-endpoints";
import type { ReputationTier, MemberProfile } from "@/lib/api/types";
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

  // Authed viewers see their own §O3 living-status block. Fetched here
  // so the briefing can SSR alongside the page; FloorBriefing falls
  // back to a bare greeting when the fetch fails.
  //
  // The same read then goes to the client cache (SeedUserQuery), so the
  // header doesn't read the viewer's profile again — but only a read made
  // WITH the viewer's token: without one the server got the public view.
  let viewerProfile: MemberProfile | null = null;
  const viewerToken = isAuthenticated ? (session.bccToken ?? null) : null;
  const viewerProfileReadAt = Date.now();
  if (isAuthenticated) {
    try {
      viewerProfile = await getUser(session.user.handle, viewerToken);
    } catch {
      viewerProfile = null;
    }
  }
  const viewerSeed =
    isAuthenticated && viewerProfile !== null && viewerToken !== null && viewerToken !== ""
      ? { handle: session.user.handle, profile: viewerProfile, readAt: viewerProfileReadAt }
      : null;

  // §C1 identity-header fields for the Composer's collapsed-card avatar
  // + RankChip — the same derivation the old FloorBriefing IdentityRow used.
  // "neutral" is the not-yet-loaded placeholder, not a masking default —
  // the server always sends a real band for a resolved viewer.
  const reputationTier: ReputationTier = viewerProfile?.reputation_tier ?? "neutral";
  const tierLabel: string =
    typeof viewerProfile?.reputation_tier_label === "string" && viewerProfile.reputation_tier_label !== ""
      ? viewerProfile.reputation_tier_label
      : "Neutral";
  const rankLabel =
    typeof viewerProfile?.rank_label === "string" && viewerProfile.rank_label !== ""
      ? viewerProfile.rank_label
      : "";

  return (
    <div className="min-h-screen pb-24">
      {/* F-565 (testnet audit): the page needs a top-level heading; the
          design has no visible title, so it is for screen readers only. */}
      <h1 className="sr-only">The Floor</h1>
      {viewerSeed !== null && <SeedUserQuery {...viewerSeed} />}
      {/* First-visit walkthrough of the Floor. Self-guards: won't fire if
          already seen, or if another tour is running. */}
      {isAuthenticated && <TourAutoStart tourId="home-feed" />}

      {/* "Resume setup?" nudge for an interrupted onboarding wizard.
          Self-guards: renders nothing unless real, undismissed progress
          exists in localStorage — see its own doc comment. */}
      {isAuthenticated && <ResumeOnboardingPrompt />}

      {isAuthenticated && (
        <>
          <FloorBriefing profile={viewerProfile} />

          {/* §D1 composer — auth-only inline status form. v1.5 quiet
              idle row; expands on click. Long-form lives on the
              author's blog tab CREATE sub-tab. Tagged for the home-feed
              tour's posting step — this box is present on mobile AND
              desktop (unlike the sidebar trigger). */}
          <div data-bcc-tour="composer.box">
          <Composer
            viewerAvatarUrl={viewerProfile?.avatar_url}
            viewerHandle={session.user.handle}
            viewerDisplayName={viewerProfile?.display_name ?? null}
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
