"use client";

import { AboutBlogsCard } from "@/components/profile/about/AboutBlogsCard";
import { AboutReviewsCard } from "@/components/profile/about/AboutReviewsCard";
import {
  AboutBioCard,
  AboutGroupsCard,
  AboutHallsCard,
  AboutVerificationsCard,
} from "@/components/profile/about/AboutSections";
import { HiddenFromProfileMarker } from "@/components/profile/about/HiddenFromProfileMarker";
import type { MemberProfile } from "@/lib/api/types";
import { resolveProfileSections, type SectionPrefKey } from "@/lib/profile/profile-sections";

/**
 * AboutPanel — who this member is (Figma "Handoff v1", Public Profile / Mobile
 * – About): a page of its own until 2026-12-26, a tab of the profile since
 * (project owner). `/u/[handle]/about` forwards here.
 *
 * Sections, in order, each hidden when it has nothing to show: ABOUT,
 * VERIFICATIONS, HALLS, OPERATOR / PROJECTS (groups only), ARTICLES, REVIEWS.
 * The profile is the page's own; only the Articles and Reviews cards, and the
 * owner's markers, read something, and only once this tab is open.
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
 *
 * REVIEWS are the ones RECEIVED, and public (2026-07-22 decision):
 * `privacy.reviews_hidden` and the reviews switch (`sections.reviews`, user
 * decision 2026-11-12) both cover only reviews the member WROTE. So neither
 * gates this card and it has no marker. It is left out when the count is
 * absent (an older backend) or zero.
 *
 * With no card at all the tab says so. Each card decides for itself, two of
 * them only once their read is in, so the line looks at the result.
 */
export function AboutPanel({ profile, isOwner }: { profile: MemberProfile; isOwner: boolean }) {
  const blogTotal = profile.counts.blog_posts_written;
  const reviewTotal = profile.counts.reviews_received;
  const sections = resolveProfileSections(profile);
  const marker = (keys: SectionPrefKey[]) => (isOwner ? <HiddenFromProfileMarker prefKeys={keys} /> : undefined);
  return (
    <>
      <div className="peer flex max-w-[640px] flex-col gap-4">
        {(isOwner || sections.about) && <AboutBioCard profile={profile} aside={marker(["show_about_on_profile"])} />}
        {(isOwner || sections.verifications) && (
          <AboutVerificationsCard profile={profile} aside={marker(["show_verifications_on_profile"])} />
        )}
        <AboutHallsCard profile={profile} />
        {(isOwner || sections.halls) && <AboutGroupsCard profile={profile} aside={marker(["show_groups_on_profile"])} />}
        {(isOwner || sections.blogs) && blogTotal > 0 && (
          <AboutBlogsCard handle={profile.handle} total={blogTotal} aside={marker(["show_blogs_on_profile"])} />
        )}
        {reviewTotal !== undefined && reviewTotal > 0 && (
          <AboutReviewsCard handle={profile.handle} userId={profile.user_id} total={reviewTotal} />
        )}
      </div>
      <p className="hidden py-8 text-center font-serif text-bcc-text-secondary peer-empty:block">
        Nothing to show here yet.
      </p>
    </>
  );
}
