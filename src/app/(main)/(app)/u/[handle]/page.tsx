/**
 * /u/[handle] — member profile route.
 *
 * Server component. Fetches GET /bcc/v1/users/:handle (§3.1) on every
 * navigation and renders the available fields. The contract today
 * returns the FLAT shape: identity (handle, display_name, avatar,
 * joined_at, reputation_tier_label, rank_label, is_in_good_standing, flags), bio
 * as plain string, halls/wallets, counts, plus the own-only blocks
 * (living, progression, capabilities, ux_helpers) when is_self.
 *
 * Auth: a null token is fine — the server returns a public view-model
 * for anonymous reads. When a session exists we forward the bearer so
 * own-only blocks resolve (§3.1).
 *
 * Read failures are split three ways, because they are three different
 * things to the viewer:
 *
 *   404 `bcc_not_found`         -> Next's `notFound()` (unchanged)
 *   403 `bcc_forbidden` + reason `profile_private`
 *                               -> the calm private state, NO retry (v1.91)
 *   any other 403               -> the denied state, rendered here, NO retry
 *   anything else               -> rethrow to `error.tsx` in this segment,
 *                                  which offers a retry
 *
 * The split lives here and not in the boundary because Next replaces a
 * server error's message and status before `error.tsx` receives it, so
 * this is the last point at which the three are distinguishable.
 *
 * Layout: a top FLOOR // MEMBER rail (JOINED month only; no FILE number,
 * a member has none and the fixed "0001" read as a placeholder) + a
 * 2-column hero (identity left, live shift right), then numbered section
 * frames (FILE 02 BIO, 03
 * THE NUMBERS, 04 HALLS, 05 WALLETS, 06 ON FILE) for vertical rhythm
 * matching the SiteHeader rail vocabulary.
 *
 * Phase-4 surfaces — the rich profile (hero card, stats strip, shift-
 * log grid, reviews/disputes tabs with counts) is scaffolded under
 * @/components/profile but not wired here. Those components depend
 * on a richer view-model (Phase4MemberProfile) that no endpoint
 * returns yet. Wire them when the contract amends per §9; today this
 * page renders only what §3.1 actually ships.
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import type { Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { ProfileUnavailable } from "@/components/errors/ProfileUnavailable";

import { DETAIL_CONTAINER } from "@/components/detail/DetailLayout";
import { FileRail } from "@/components/layout/FileRail";
import { MemberDetailHeader } from "@/components/profile/MemberDetailHeader";
import { ProfileTabs } from "@/components/profile/ProfileTabs";
import { StructuredData } from "@/components/seo/StructuredData";
import { SeedUserQuery } from "@/components/system/SeedUserQuery";
import { TourAutoStart } from "@/components/tour/TourAutoStart";
import { authOptions } from "@/lib/auth";
import { SEED_DEADLINE_MS, withinDeadline } from "@/lib/api/anon-seed";
import { tokenFromSession } from "@/lib/api/client";
import { isProfilePrivate } from "@/lib/api/errors";
import { getMeReliability } from "@/lib/api/me-reliability-endpoints";
import { getUser } from "@/lib/api/user-endpoints";
import {
  getAttestationRosterAnonSeed,
  PROFILE_ROSTER_PARAMS,
} from "@/lib/api/attestations-endpoints";
import { getUserActivityAnonSeed } from "@/lib/api/user-activity-endpoints";
import type { RosterSeed } from "@/hooks/useAttestationRoster";
import type { UserActivitySeed } from "@/hooks/useUserActivity";
import { appOrigin } from "@/lib/app-origin";
import { canonicalProfilePath, type ProfileSearchParams } from "@/lib/seo/canonical-profile-path";
import { isIndexableEnvironment, profileIsIndexable } from "@/lib/seo/indexing";
import { memberDescription, memberTitle } from "@/lib/profile/member-search-text";
import { buildPersonGraph, serializeJsonLd } from "@/lib/seo/person-jsonld";
import { buildBreadcrumbList } from "@/lib/seo/site-jsonld";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { formatJoinDate, presentationName, stripUnshowable } from "@/lib/format";
import {
  BccApiError,
  type MemberProfile,
  type MeReliabilityResponse,
} from "@/lib/api/types";

interface PageProps {
  params: Promise<{ handle: string }>;
  searchParams?: Promise<ProfileSearchParams>;
}

/**
 * generateMetadata — Open Graph / Twitter-card tags so a pasted
 * /u/[handle] link renders a rich preview on social platforms.
 *
 * Profiles are PUBLIC (anon-viewable), so we fetch with a null token —
 * the §3.1 endpoint returns the public view-model for anonymous reads.
 * Metadata generation runs without a session, so there is no token to
 * forward anyway; the anon path is exactly what a social crawler sees.
 *
 * Unknown handle → minimal "Profile not found" metadata rather than a
 * throw (a throw here would surface as a 500 in the <head> render path).
 *
 * og:image / twitter:image are NOT set here. The sibling
 * `opengraph-image.tsx` (+ `twitter-image.tsx`) file-convention route
 * generates a branded operator-file card and Next auto-emits the image
 * tags pointing at it. Setting `openGraph.images` here too would emit a
 * duplicate (and worse: the old avatar SVG, which crawlers can't render
 * as a card). We keep only title/description/canonical/card-type.
 *
 * URLs are emitted relative ("/u/handle") and resolved to absolute by the
 * root layout's `metadataBase`, which OG requires.
 */
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { handle } = await params;

  let profile: MemberProfile;
  try {
    // Always anon here (metadata has no session) → safe to Data-Cache.
    profile = await getUser(handle, null, {
      revalidate: ANON_SSR_REVALIDATE_SECONDS,
    });
  } catch (err) {
    // 404 or any transient failure → safe minimal head. Don't throw.
    // A private profile says so rather than claiming it was not found.
    //
    // noindex on every failure head: the private and denied states render
    // in place as HTTP 200, so without it a crawler could index "Private
    // profile" as the member's page. (The 404 path is a real 404 and the
    // tag is harmless there.) Fail closed, like the indexable gate below.
    return {
      title: isProfilePrivate(err)
        ? "Private profile"
        : "Profile not found",
      robots: { index: false, follow: false },
    };
  }

  const title = memberTitle(profile);
  const description = memberDescription(profile);

  const canonical = `/u/${encodeURIComponent(profile.handle)}`;

  // No image entries — the opengraph-image.tsx / twitter-image.tsx
  // convention routes generate the branded card and Next emits the
  // og:image / twitter:image tags automatically. The generated card is a
  // wide 1200×630 PNG, so the twitter card type is summary_large_image.

  // Two independent reasons to stay out of the index, both fail-closed.
  //
  // The environment gate keeps staging, previews and local out. The profile
  // gate is the server's own `indexable` (v1.228): never `flags`, which
  // non-owners receive empty (trust #902), and never is_in_good_standing,
  // which is reputation tier alone.
  //
  // The reason is never stated in the markup: why a profile is not
  // indexed is not public information.
  const indexable =
    isIndexableEnvironment() && profileIsIndexable(profile);

  return {
    // Whole: it names the site, so the root template must not add it again.
    title: { absolute: title },
    description,
    alternates: { canonical },
    ...(indexable ? {} : { robots: { index: false, follow: false } }),
    openGraph: {
      title,
      description,
      url: canonical,
      type: "profile",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function MemberProfilePage({ params, searchParams }: PageProps) {
  const { handle } = await params;

  const session = await getServerSession(authOptions);
  const token = tokenFromSession(session);

  let profile: MemberProfile;
  // When the read started: the stamp the owner's own copy carries into the
  // browser's cache (SeedUserQuery, below).
  const readAt = Date.now();
  try {
    // Anon visitors (token === null) share a 60s Data-Cache entry for the
    // public view-model; authed reads stay uncached (personalized).
    profile = await getUser(
      handle,
      token,
      token === null ? { revalidate: ANON_SSR_REVALIDATE_SECONDS } : undefined,
    );
  } catch (err) {
    if (err instanceof BccApiError && err.status === 404) {
      notFound();
    }
    // A 403 is a DECISION, not an outage, and it is the only other status
    // this route documents (`bcc_permission_denied`, contract §4.4). It is
    // classified here rather than in `error.tsx` because Next strips a
    // server error's message and status before the client boundary sees
    // it — so this is the last place the difference is still knowable.
    //
    // Rendering instead of throwing is what keeps the distinction alive in
    // production: the denied state gets no retry control, because a 403
    // cannot be retried into a 200.
    //
    // The owner's privacy is checked FIRST, server-side and here: both are
    // 403s, but `bcc_forbidden` + `profile_private` is the owner's choice
    // and reads as a calm "this profile is private", while
    // `bcc_permission_denied` (the viewer's own standing) stays "denied".
    if (isProfilePrivate(err)) {
      return <ProfileUnavailable reason="private" />;
    }
    if (err instanceof BccApiError && err.status === 403) {
      return <ProfileUnavailable reason="denied" />;
    }
    // Anything else — 5xx, a transport failure, a status we have no
    // reading of — goes to the segment boundary, which offers a retry.
    throw err;
  }

  // A retired handle (or member-{id}) resolved to this member: 308 to the
  // current handle, query kept. Outside the try — permanentRedirect throws
  // by design, and that throw must not be read as a fetch failure.
  const requested = searchParams !== undefined ? await searchParams : {};
  const canonicalPath = canonicalProfilePath(
    handle,
    profile.handle,
    requested,
  );
  if (canonicalPath !== null) {
    permanentRedirect(canonicalPath as Route);
  }

  const isOwner =
    session !== null && session.user.handle === profile.handle;

  // The owner's own profile, read above with their own token, also goes to
  // the browser's cache, so the header and side menu don't read it again
  // (`users/{me}`). Only a read made WITH the token: without one the server
  // returned the public view. Never for anyone else's profile. The retired-
  // handle redirect has already run, so the handle is the current one.
  const ownSeed =
    isOwner && session !== null && token !== null
      ? { handle: session.user.handle, profile, readAt }
      : null;

  // The member's About page, from the viewed handle. (The owner's Edit
  // profile link is built the same way, in MemberDetailHeader.)
  const aboutHref = `/u/${encodeURIComponent(profile.handle)}/about` as Route;

  // Preserve direct Reliability links' server render. Other profile visits
  // do not wait for an inactive tab: it reads through the session client
  // only if the owner opens it later.
  let reliability: MeReliabilityResponse | undefined;
  if (isOwner && session !== null && requested["tab"] === "reliability") {
    try {
      reliability = await getMeReliability(session.bccToken);
    } catch {
      reliability = undefined;
    }
  }

  // A direct Backing link remains crawlable. Activity is the default, so
  // other profile visits leave this read to the tab's existing query.
  //
  // ANONYMOUS ONLY, two reasons. The read itself is token-less so the shared
  // 60s Data-Cache entry can be served to everyone without leaking one
  // viewer response to another; and we only hand it to viewers who are
  // themselves anonymous, so nobody is shown a cache-shared payload in place
  // of their own. Authed viewers keep the existing client fetch.
  //
  // Failure is non-fatal by design: the roster is decoration on a page whose
  // subject is the operator. A roster outage must not 500 the profile, so the
  // read never rejects (`withinDeadline`): a failed read resolves to
  // undefined and the panel fetches as it always did.
  //
  // Started here and NOT awaited: the page streams without it, and the
  // roster waits for it in its own Suspense (BackingPanel). A slow read
  // delays only the roster, and by at most SEED_DEADLINE_MS; past that the
  // browser reads instead, while the server's read runs on and fills the
  // shared copy for the next visitor.
  let rosterSeed: Promise<RosterSeed | undefined> | undefined;
  if (session === null && requested["tab"] === "backing") {
    // The seed carries when the shared copy was read and how old it is
    // (`lib/api/anon-seed`): initialData alone would restart the hook's
    // staleTime on the client and let a shared copy look fresh.
    rosterSeed = withinDeadline(
      () =>
        getAttestationRosterAnonSeed(
          "user_profile",
          profile.user_id,
          PROFILE_ROSTER_PARAMS,
          ANON_SSR_REVALIDATE_SECONDS,
        ),
      SEED_DEADLINE_MS,
    );
  }

  // Activity is where every visitor lands, so a signed-out visit to it
  // carries the wall's first page too: the same token-less shared read, and
  // only for viewers who are themselves anonymous, for the same two reasons
  // as the roster above. A wall a guest may not read is refused by the
  // server, so there is no seed; on that or any other failure the panel
  // reads in the browser as it always did. Not awaited either: the wall
  // waits for it in its own Suspense (ActivityPanel), as the roster does.
  let activitySeed: Promise<UserActivitySeed | undefined> | undefined;
  if (
    session === null &&
    (requested["tab"] === undefined || requested["tab"] === "activity")
  ) {
    activitySeed = withinDeadline(
      () => getUserActivityAnonSeed(profile.handle, ANON_SSR_REVALIDATE_SECONDS),
      SEED_DEADLINE_MS,
    );
  }

  // §J page title — centralized in presentationName() so email-shaped
  // display_name fields fall through to handle uppercased rather than
  // rendering "BLUECOLLARCRYPTOLEARNING@GMAIL.COM" at 5.5rem stencil.
  const title = presentationName(profile);
  // When display_name was rejected by presentationName (email-shaped, or
  // empty once invisible characters are dropped), surface the field as a
  // small audit caption so a viewer can still see what the server returned.
  // Compared with the stripped name, so a name that only lost invisible
  // characters isn't flagged.
  const titleFallbackUsed = title !== stripUnshowable(profile.display_name).trim();

  // Other members see when an account was created to the MONTH only
  // (Phillip, 2026-11-24). The "JUST CLOCKED IN" frame that said
  // "JOINED MAY 2026 · 3D AGO" to visitors of a new account is gone, and
  // nothing here computes an age from `joined_at` (it may arrive
  // month-truncated, or not at all).
  const joinedLabel = formatJoinDate(profile.joined_at);

  // Structured data, gated by the SAME two conditions as the robots tag —
  // emitting a Person graph for a hidden or suspended profile would hand a
  // crawler exactly what the noindex is there to withhold.
  const canonicalUrl = new URL(
    `/u/${encodeURIComponent(profile.handle)}`,
    appOrigin(),
  ).toString();
  const jsonLd =
    isIndexableEnvironment() && profileIsIndexable(profile)
      ? serializeJsonLd(
          buildPersonGraph({
            name: title,
            handle: profile.handle,
            bio: profile.bio,
            canonicalUrl,
            ...(profile.avatar_url !== null && profile.avatar_url !== undefined
              ? { imageUrl: new URL(profile.avatar_url, appOrigin()).toString() }
              : {}),
          }),
        )
      : null;

  return (
    <div className="pb-24">
      {ownSeed !== null && <SeedUserQuery {...ownSeed} />}
      {jsonLd !== null && (
        // Pre-escaped by serializeJsonLd: every <, >, & and line separator
        // is already a \uXXXX sequence, so no literal closing script tag
        // can survive from a display name or bio.
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      {jsonLd !== null && (
        <StructuredData
          graph={buildBreadcrumbList(appOrigin(), [
            { name: "Home", path: "/" },
            { name: "Members", path: "/members" },
            { name: title, path: canonicalUrl },
          ])}
        />
      )}
      {/* JOINED rides the rail as reference data, not as a neighbour to
          a column-exit CTA — per the 2026-05-14 UX review. */}
      <FileRail
        kind="MEMBER"
        subject={`@${profile.handle.toUpperCase()}`}
        isOwner={isOwner}
        joinedLabel={joinedLabel === "—" ? null : joinedLabel}
      />

      {/* First-visit tour of your own profile (owner only). */}
      {isOwner && <TourAutoStart tourId="profile" />}
      {/* UI audit A18 (Phillip, 2026-12-03: "member page match the other
          pages"): the detail-page header the validator, project, community
          and Hall pages use, in place of the boxed trust summary. Still
          trust-only (dev note 22); the watcher view drops the verification
          chips (note 28). The profile tour's first step points at it. */}
      <div data-bcc-tour="profile.header">
        <MemberDetailHeader profile={profile} isOwner={isOwner} viewerAuthed={session !== null} />
      </div>
      <div className={`${DETAIL_CONTAINER} mt-3`}>
        {titleFallbackUsed && profile.display_name.trim() !== "" && (
          <p
            className="bcc-mono text-bcc-text-secondary"
            style={{ fontSize: "10px", letterSpacing: "0.18em" }}
          >
            LISTED AS {profile.display_name}
          </p>
        )}
        {/* Note 36 (supersedes note 26): no expand-in-place bio here — the
            bio lives on the About page. */}
        <Link
          href={aboutHref}
          className="bcc-mono inline-flex min-h-[44px] items-center text-[11px] uppercase tracking-[0.18em] text-bcc-text underline decoration-[var(--bcc-accent-indicator)] underline-offset-4"
        >
          More about {title} →
        </Link>
      </div>

      {/* Sections previously sitting above the tab strip have moved
          INSIDE tabs per the 2026-05-14 reorganization:
            - FILE 00 // GETTING STARTED → owner-only "Setup" tab
              (SetupPanel)
            - FILE 0A // LIVE SHIFT → top of the "Activity" panel for
              own-profile (ActivityPanel renders LivingHeader when
              passed living + progression)
            - FILE 02 // BACKING → "Backing" tab (BackingPanel wraps
              the same AttestationRoster)
          The above-tabs region is now hero-only — identity, card,
          reputation chips. */}

      <>
          {/* Tab strip — Backing / Reviews / Activity / Watching /
              Photos / Disputes / Groups / (Setup for owner) + Blog
              link. The previously-above-tabs FILE sections (BACKING,
              GETTING STARTED, LIVE SHIFT) now live inside the
              corresponding tabs per the 2026-05-14 reorganization. */}
          <section className="mx-auto mt-16 max-w-[1440px] px-4 sm:px-7">
            <ProfileTabs
              handle={profile.handle}
              displayName={profile.display_name}
              isOwner={isOwner}
              targetUserId={profile.user_id}
              reputationScore={
                profile.reputation_score ?? profile.trust_score
              }
              {...(profile.living !== undefined
                ? { living: profile.living }
                : {})}
              {...(profile.progression !== undefined
                ? { progression: profile.progression }
                : {})}
              profile={profile}
              {...(reliability !== undefined ? { reliability } : {})}
              isSignedIn={session !== null}
              viewerHandle={session?.user.handle ?? null}
              receivedCount={profile.counts.reviews_received}
              writtenCount={profile.counts.reviews_written}
              {...(rosterSeed !== undefined ? { rosterSeed } : {})}
              {...(activitySeed !== undefined ? { activitySeed } : {})}
              // Owner-only Account tab needs the signed-in address for the
              // change-email form. Forwarded only to the owner.
              viewerEmail={
                isOwner && typeof session?.user.email === "string"
                  ? session.user.email
                  : ""
              }
            />
          </section>

          {/* FILE 05 // HALLS removed per the 2026-05-14
              reorganization — halls already render inside the
              GroupsPanel (type === "hall" rows), so a separate
              section was redundant.

              FILE 06 // WALLETS moved into the "My Profile" tab, which is
              now the owner's real profile EDITOR (ProfileEditPanel) and is
              owner-only — so wallets are no longer surfaced to visitors
              here. Linked-wallet management lives on the owner's Account
              tab (?tab=account). If verified wallets should be a PUBLIC
              trust signal they need a real public surface; the old
              read-only panel was never one. */}
      </>
    </div>
  );
}

// GettingStartedChecklist moved to
// `@/components/profile/panels/SetupPanel` per the 2026-05-14
// reorganization — it now backs the owner-only "Setup" tab instead of
// the FILE 00 SectionFrame above the strip.


// HallsStrip removed — halls now render inside GroupsPanel
// (rows with type === "hall"), so the standalone strip was redundant
// after the FILE 05 SectionFrame deletion.
//
// WalletsStrip + WalletRow moved to the "My Profile" tab and were
// removed along with the read-only ProfilePanel shadow UI. That tab is
// now ProfileEditPanel (the owner's real editor); linked-wallet
// management lives on /settings/account until it migrates to an owner
// tab of its own.
