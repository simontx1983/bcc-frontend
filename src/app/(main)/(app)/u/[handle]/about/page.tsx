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
 * VERIFICATIONS, HALLS, OPERATOR / PROJECTS (groups only), ARTICLES, REVIEWS.
 *
 * SHOW ON PROFILE (Edit About, umbrella #290): a visitor does not get a
 * card whose `profile.sections` flag is false (absent `sections` → all
 * visible). The server sends the owner every flag true, so the owner gets
 * every card and a HIDDEN FROM YOUR PROFILE marker, read from their own
 * prefs, on each one they switched off.
 *
 * HALLS is the exception: no switch hides it. `sections.halls` is
 * `show_groups_on_profile`, which hides the member's OTHER groups and keeps
 * every Hall, so the home-Hall chip survives it (contract v1.127, F-270).
 * The server already filters `halls[]` for this viewer, per-Hall hiding
 * (`hidden_hall_ids`, v1.181) included. So the Halls card renders whatever
 * Halls arrive, with no marker, and `sections.halls` gates only the GROUPS
 * card. No `operator` gate either: the server never ties groups to it.
 */

import type { Metadata, Route } from "next";

import { ProfileUnavailable } from "@/components/errors/ProfileUnavailable";
import { DETAIL_CONTAINER } from "@/components/detail/DetailLayout";
import { MemberDetailHeader } from "@/components/profile/MemberDetailHeader";
import { AboutBlogsCard } from "@/components/profile/about/AboutBlogsCard";
import { AboutReviewsCard } from "@/components/profile/about/AboutReviewsCard";
import { HiddenFromProfileMarker } from "@/components/profile/about/HiddenFromProfileMarker";
import {
  AboutBioCard,
  AboutGroupsCard,
  AboutHallsCard,
  AboutVerificationsCard,
} from "@/components/profile/about/AboutSections";
import { presentationName } from "@/lib/format";
import { loadMemberSubpage, memberSubpageMetadata } from "@/lib/profile/load-member-subpage";
import { resolveProfileSections, type SectionPrefKey } from "@/lib/profile/profile-sections";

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

  const sections = resolveProfileSections(profile);
  const marker = (keys: SectionPrefKey[]) =>
    isOwner ? <HiddenFromProfileMarker prefKeys={keys} /> : undefined;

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
            {(isOwner || sections.about) && (
              <AboutBioCard profile={profile} aside={marker(["show_about_on_profile"])} />
            )}
            {(isOwner || sections.verifications) && (
              <AboutVerificationsCard
                profile={profile}
                aside={marker(["show_verifications_on_profile"])}
              />
            )}
            {/* Halls: always, no marker (see the docblock). */}
            <AboutHallsCard profile={profile} />
            {(isOwner || sections.halls) && (
              <AboutGroupsCard profile={profile} aside={marker(["show_groups_on_profile"])} />
            )}
            {(isOwner || sections.blogs) && blogTotal > 0 && (
              <AboutBlogsCard
                handle={profile.handle}
                total={blogTotal}
                aside={marker(["show_blogs_on_profile"])}
              />
            )}
            {/* Reviews RECEIVED are public (2026-07-22 decision):
                `privacy.reviews_hidden` governs only the reviews-WRITTEN list,
                so it does not gate this card — same as the profile's Reviews
                tab. Hidden only when the count is absent (optional during the
                v1.49 rollout; the card cannot say "N" without it) or zero.
                User decision 2026-11-12: the SHOW ON PROFILE reviews switch
                (`sections.reviews`) covers only reviews the member WROTE, so it
                does NOT gate this card either — reviews ABOUT a member always
                show, and the card carries no hidden marker. */}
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
