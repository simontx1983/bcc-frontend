/**
 * /u/[handle]/about — the member's About page (Figma "Handoff v1",
 * Public Profile / Mobile – About). The member's detail header (the same
 * one as the profile, UI audit A18), then a single 390px-first column of
 * sections, max-w-[640px], under the header's left edge.
 *
 * The member's name is the page's <h1> (in the header, F-565), so "About
 * {name}" is the <h2> that opens the sections.
 *
 * Same read and the same failure split as /u/[handle] (see
 * loadMemberSubpage): 404 → notFound, private/denied → ProfileUnavailable,
 * anything else → this segment's error.tsx.
 *
 * Sections, in order, each hidden when it has nothing to show: ABOUT,
 * VERIFICATIONS, HALLS, OPERATOR / PROJECTS (groups only), BLOGS, REVIEWS.
 */

import type { Metadata, Route } from "next";

import { ProfileUnavailable } from "@/components/errors/ProfileUnavailable";
import { DETAIL_CONTAINER } from "@/components/detail/DetailLayout";
import { MemberDetailHeader } from "@/components/profile/MemberDetailHeader";
import { AboutBlogsCard } from "@/components/profile/about/AboutBlogsCard";
import { AboutReviewsCard } from "@/components/profile/about/AboutReviewsCard";
import {
  AboutBioCard,
  AboutGroupsCard,
  AboutHallsCard,
  AboutVerificationsCard,
} from "@/components/profile/about/AboutSections";
import { presentationName } from "@/lib/format";
import { loadMemberSubpage, memberSubpageMetadata } from "@/lib/profile/load-member-subpage";

interface PageProps {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  return memberSubpageMetadata(handle, "about", "About");
}

export default async function MemberAboutPage({ params }: PageProps) {
  const { handle } = await params;
  const load = await loadMemberSubpage(handle, "about");
  if (load.kind === "unavailable") {
    return <ProfileUnavailable reason={load.reason} />;
  }
  const { profile, session, isOwner } = load;
  const name = presentationName(profile);
  const profileHref = `/u/${encodeURIComponent(profile.handle)}` as Route;
  const blogTotal = profile.counts.blog_posts_written;
  const reviewTotal = profile.counts.reviews_received;

  return (
    <div className="pb-24">
      <MemberDetailHeader
        profile={profile}
        isOwner={isOwner}
        viewerAuthed={session !== null}
        backHref={profileHref}
        backLabel="Back to profile"
      />
      <div className={`${DETAIL_CONTAINER} mt-8`}>
        <div className="max-w-[640px]">
          <h2
            className="bcc-stencil uppercase leading-[0.95] text-bcc-text"
            style={{ fontSize: "clamp(1.75rem, 7vw, 2.5rem)", wordBreak: "break-word" }}
          >
            About {name}
          </h2>
          <div className="mt-4 flex flex-col gap-4">
            <AboutBioCard profile={profile} />
            <AboutVerificationsCard profile={profile} />
            <AboutHallsCard profile={profile} />
            <AboutGroupsCard profile={profile} />
            {blogTotal > 0 && <AboutBlogsCard handle={profile.handle} total={blogTotal} />}
            {/* Reviews RECEIVED are public (2026-07-22 decision):
                `privacy.reviews_hidden` governs only the reviews-WRITTEN list,
                so it does not gate this card — same as the profile's Reviews
                tab. Hidden only when the count is absent (optional during the
                v1.49 rollout; the card cannot say "N" without it) or zero. */}
            {reviewTotal !== undefined &&
              reviewTotal > 0 && (
                <AboutReviewsCard
                  handle={profile.handle}
                  userId={profile.user_id}
                  total={reviewTotal}
                />
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
