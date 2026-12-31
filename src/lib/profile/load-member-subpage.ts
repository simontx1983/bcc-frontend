/**
 * Shared server-side read for the /u/[handle] sub-pages (/articles, /reviews,
 * /about/edit). Mirrors the profile page's read-failure split exactly, so a
 * hidden, private, suspended or blocked member behaves the same on every
 * URL under /u/[handle]:
 *
 *   404                          -> notFound()
 *   403 + reason profile_private -> { kind: "unavailable", reason: "private" }
 *   any other 403                -> { kind: "unavailable", reason: "denied" }
 *   anything else                -> rethrown to the segment's error.tsx
 *
 * A retired handle 308s to the current one, keeping the sub-path. Anon
 * reads share the 60s Data-Cache entry; authed reads stay uncached.
 */

import type { Metadata, Route } from "next";
import type { Session } from "next-auth";
import { notFound, permanentRedirect } from "next/navigation";

import { isProfilePrivate } from "@/lib/api/errors";
import { pageRead } from "@/lib/api/page-read";
import { getUser } from "@/lib/api/user-endpoints";
import { BccApiError, type MemberProfile } from "@/lib/api/types";
import { presentationTitle } from "@/lib/format";
import { canonicalProfilePath } from "@/lib/seo/canonical-profile-path";
import { EMPTY_PAGE_ROBOTS } from "@/lib/seo/empty-pages";
import { isIndexableEnvironment, profileIsIndexable } from "@/lib/seo/indexing";
import { memberSubpageDescription } from "@/lib/profile/member-search-text";

/**
 * A member's one read, for every page under /u/[handle] and its title.
 *
 * `indexable: true` is the server's answer for guests, whoever asks (v1.228):
 * the profile is open to everybody. An "Only me" or members-only profile, a
 * suspended one and one kept out of search all say false, and their titles
 * take the guest read.
 *
 * Two things differ even then. Only the member sees a real name they hide, so
 * their own answer counts only when it says they hide none. And the member
 * and staff get a bio whose section is hidden from others, without a word
 * about it, so a title never takes the bio from a signed-in answer.
 */
export const memberPage = pageRead<MemberProfile>(getUser, (profile) =>
  profileIsIndexable(profile) && (profile.is_self === false || profile.privacy?.real_name_hidden === false)
    ? { ...profile, bio: "" }
    : null,
);

/** "about/edit" is owner-only; its page does the gating (see that page). */
export type MemberSubpage = "about/edit" | MemberListPage;

/** The pages anyone may open, with a title and description of their own. */
export type MemberListPage = "articles" | "reviews";

export type MemberSubpageLoad =
  | {
      kind: "ok";
      profile: MemberProfile;
      session: Session | null;
      isOwner: boolean;
    }
  | { kind: "unavailable"; reason: "private" | "denied" };

export async function loadMemberSubpage(
  handle: string,
  subpage: MemberSubpage,
): Promise<MemberSubpageLoad> {
  let profile: MemberProfile;
  let session: Session | null;
  try {
    ({ value: profile, session } = await memberPage.forPage(handle));
  } catch (err) {
    if (err instanceof BccApiError && err.status === 404) {
      notFound();
    }
    if (isProfilePrivate(err)) {
      return { kind: "unavailable", reason: "private" };
    }
    if (err instanceof BccApiError && err.status === 403) {
      return { kind: "unavailable", reason: "denied" };
    }
    throw err;
  }

  // Outside the try: permanentRedirect throws by design.
  const canonical = canonicalProfilePath(handle, profile.handle);
  if (canonical !== null) {
    permanentRedirect(`${canonical}/${subpage}` as Route);
  }

  return {
    kind: "ok",
    profile,
    session,
    isOwner: session !== null && session.user.handle === profile.handle,
  };
}

/**
 * Whether the profile says this sub-page has nothing on it. Exactly 0: an
 * absent count (an older backend) is not an answer.
 */
function isEmptySubpage(profile: MemberProfile, subpage: MemberListPage): boolean {
  const count = subpage === "reviews" ? profile.counts?.reviews_received : profile.counts?.blog_posts_written;
  return count === 0;
}

/**
 * Metadata for a sub-page, on what guests see and the same two
 * fail-closed index gates as the profile page. A member who may be indexed
 * still keeps an empty Reviews or Articles page out of search.
 */
export async function memberSubpageMetadata(
  handle: string,
  subpage: MemberListPage,
  titlePrefix: string,
): Promise<Metadata> {
  let profile: MemberProfile;
  try {
    profile = await memberPage.forTitle(handle);
  } catch (err) {
    // Only a real 404 may say "not found" — a 503, a denial or a network
    // failure gets a neutral title rather than a false claim. Every failure
    // head is noindex: the private and denied states render as HTTP 200
    // (see the profile page's generateMetadata).
    return {
      title: isProfilePrivate(err)
        ? "Private profile"
        : err instanceof BccApiError && err.status === 404
          ? "Profile not found"
          : "Profile",
      robots: { index: false, follow: false },
    };
  }

  const name = presentationTitle(profile);
  const title = `${titlePrefix} ${name}`;
  const description = memberSubpageDescription(profile, subpage);
  const canonical = `/u/${encodeURIComponent(profile.handle)}/${subpage}`;
  // The server's own answer (v1.228), never `flags` (empty for non-owners).
  const indexable =
    isIndexableEnvironment() && profileIsIndexable(profile);

  return {
    title,
    description,
    alternates: { canonical },
    ...(!indexable
      ? { robots: { index: false, follow: false } }
      : isEmptySubpage(profile, subpage)
        ? { robots: EMPTY_PAGE_ROBOTS }
        : {}),
    openGraph: { title, description, url: canonical, type: "profile" },
    twitter: { card: "summary", title, description },
  };
}
