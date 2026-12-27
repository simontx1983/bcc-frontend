/**
 * MemberDetailHeader — a member's page header in the detail-page grammar
 * (UI audit A18; Site Structure A §12, option B, Phillip 2026-11-25): the
 * same DetailHeader the validator, project, community and Hall pages use.
 * It replaces the boxed "trust summary" panel (TrustHeader, Figma Handoff
 * v1), which Phillip retired on 2026-12-03 ("member page match the other
 * pages"). The profile and its About page both render it.
 *
 * Every value is the server's, as the old panel read it; nothing here is
 * derived on the client:
 *   - the name: presentationName, the page's <h1> (F-565);
 *   - the handle: hidden when email-shaped (PeepSo's default before a real
 *     handle is picked reads as broken UI behind an `@`);
 *   - chips: the rank (C8: "ranked" + rank_label → RankChip, "new_member"
 *     → NEW MEMBER, member_state absent → nothing), the tier (TrustChip),
 *     GOOD STANDING, and the verification line (N VOUCH · N BACKS · ✓ X ·
 *     ✓ GITHUB · ✓ WALLET), which the watcher view drops (dev note 28);
 *   - the stats strip: Trust only, `reputation_score ?? trust_score`. No
 *     follower or watcher count (dev note 22), so it is not the card's
 *     face stats the entity pages show;
 *   - actions, one row of buttons as on entity pages, their notes under it.
 *     A signed-in visitor gets Watch, Vouch and Back, and the rest (Message,
 *     Review, Share, Report, Block) in the menu beside the name
 *     (MemberMoreActions; project owner, 2026-12-26). Signed out: Share and
 *     one SIGN IN TO VOUCH link (SignedOutProfileActions), because locked
 *     buttons each saying "Sign in to…" read as broken (credibility audit
 *     2026-12-03, #4). The owner gets Share, Edit profile and Edit About,
 *     and the recovery-email nudge under the row.
 *
 * Never shown: wallet addresses or usernames (only the non-identifying
 * `wallets_verified` count is read), follower or watcher counts.
 *
 * Dev note 23's "Vouched for by N people you watch" line is not here yet:
 * it waits on the F-340 fields (bcc-trust #674's contract).
 */

import type { Route } from "next";
import Link from "next/link";

import { ShareButton } from "@/components/common/ShareButton";
import { DetailChip, DetailHeader } from "@/components/detail/DetailLayout";
import { Avatar } from "@/components/identity/Avatar";
import { MemberFollowButton } from "@/components/identity/MemberFollowButton";
import { NewMemberChip } from "@/components/identity/NewMemberChip";
import { AttestationActionCluster } from "@/components/profile/AttestationActionCluster";
import { MemberMoreActions, MemberMoreLines, MemberMoreMenu } from "@/components/profile/MemberMoreActions";
import { RankChip, TrustChip } from "@/components/profile/RankChip";
import { SignedOutProfileActions } from "@/components/profile/SignedOutProfileActions";
import { RecoveryEmailNudge } from "@/components/settings/RecoveryEmailNudge";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { kindTextColor } from "@/components/cards/kind-text-color";
import type { CardStat, MemberProfile } from "@/lib/api/types";
import { presentationName } from "@/lib/format";

export interface MemberDetailHeaderProps {
  profile: MemberProfile;
  isOwner: boolean;
  viewerAuthed: boolean;
  /** A sub-page's way back (About → the profile). */
  backHref?: Route;
  backLabel?: string;
}

export function MemberDetailHeader({
  profile,
  isOwner,
  viewerAuthed,
  backHref,
  backLabel,
}: MemberDetailHeaderProps) {
  const name = presentationName(profile);
  const profilePath = `/u/${encodeURIComponent(profile.handle)}`;
  const score = profile.reputation_score ?? profile.trust_score;
  // The watcher view drops the verification line (dev note 28); the server
  // says whether the viewer watches, it is never derived.
  const compact = profile.viewer_is_watching === true;
  const trust: CardStat = { key: "trust", label: "Trust", value: String(score), raw: score, format: "score" };

  const visiting = viewerAuthed && !isOwner;
  const header = (
    <DetailHeader
      avatar={
        <Avatar
          avatarUrl={profile.avatar_url}
          handle={profile.handle}
          displayName={profile.display_name}
          size="lg"
        />
      }
      kind="member"
      kindColor={kindTextColor("member")}
      name={name}
      {...(visiting ? { nameAction: <MemberMoreMenu /> } : {})}
      handle={profile.handle.includes("@") ? "" : profile.handle}
      chips={
        <>
          <RankChips profile={profile} />
          <TrustChip
            reputationTier={profile.reputation_tier}
            tierLabel={profile.reputation_tier_label}
            handle={profile.handle}
          />
          {profile.is_in_good_standing && (
            <span
              className="bcc-mono rounded-full border border-verified/60 px-2.5 py-1 text-verified"
              style={{ fontSize: "10px", letterSpacing: "0.14em" }}
            >
              GOOD STANDING
            </span>
          )}
          {!compact && <VerificationChips profile={profile} />}
        </>
      }
      actions={
        isOwner ? (
          <OwnerActions handle={profile.handle} />
        ) : visiting ? (
          <VisitorActions profile={profile} />
        ) : (
          <SignedOutProfileActions handle={profile.handle} />
        )
      }
      // A visitor's Share is in the menu.
      {...(visiting
        ? {}
        : { share: <ShareButton path={profilePath} title={name} ariaLabel={`Share ${name}'s profile`} /> })}
      // F-332 (D): renders nothing unless GET /wallets says this account has
      // no recovery email. A panel, not a button, so it sits under the row.
      section={
        isOwner ? (
          <RecoveryEmailNudge
            href={`/u/${encodeURIComponent(profile.handle)}?tab=account` as Route}
            className="mt-5 w-fit max-w-full"
          />
        ) : undefined
      }
      stats={[trust]}
      {...(backHref !== undefined && backLabel !== undefined ? { backHref, backLabel } : {})}
    />
  );
  return visiting ? (
    <MemberMoreActions profile={profile} name={name}>
      {header}
    </MemberMoreActions>
  ) : (
    header
  );
}

/**
 * Edit profile and Edit About. Edit profile opens the profile-editor TAB on this
 * same page, built from the viewed handle rather than /u/me, so the owner
 * takes no redirect hop. Edit About opens /u/[handle]/about/edit, the
 * About page's sections and their SHOW ON PROFILE switches (Figma dev
 * note 39: the owner's header slot holds it, where a visitor's has Watch).
 */
function OwnerActions({ handle }: { handle: string }) {
  const base = `/u/${encodeURIComponent(handle)}`;
  return (
    <>
      <Link href={`${base}?tab=profile` as Route} className={BUTTON_ROLE.secondary}>
        Edit profile
      </Link>
      <Link href={`${base}/about/edit` as Route} className={BUTTON_ROLE.quiet}>
        Edit About
      </Link>
    </>
  );
}

/**
 * On a phone: Watch and Vouch share the first line, Back has the second
 * (project owner, 2026-12-26). The bases only place the buttons; the row lets
 * them grow, so a missing one leaves no hole.
 */
const PHONE_LINES =
  "contents max-sm:[&>button]:basis-[calc(50%-0.25rem)] max-sm:[&>section>button]:basis-[calc(50%-0.25rem)] " +
  "max-sm:[&>section>button:nth-of-type(2)]:basis-full";

/** A signed-in visitor's buttons. The other actions are in the menu beside the name. */
function VisitorActions({ profile }: { profile: MemberProfile }) {
  return (
    <div className={PHONE_LINES}>
      {/* Its "button" look is the button roles, 44px tall like its neighbours. */}
      <MemberFollowButton
        userId={profile.user_id}
        viewerIsWatching={profile.viewer_is_watching}
        viewerWatch={profile.viewer_watch}
        look="button"
      />
      <AttestationActionCluster
        targetKind="user_profile"
        targetId={profile.user_id}
        canVouch={profile.permissions.can_vouch}
        canStandBehind={profile.permissions.can_stand_behind}
        viewerAttestation={profile.viewer_attestation}
      />
      <MemberMoreLines />
    </div>
  );
}

/** C8 chip rule (Rank redesign Phase 5): absence is never made into a state. */
function RankChips({ profile }: { profile: MemberProfile }) {
  if (profile.member_state === "ranked" && typeof profile.rank_label === "string" && profile.rank_label !== "") {
    return (
      <RankChip
        reputationTier={profile.reputation_tier}
        tierLabel={profile.reputation_tier_label}
        rankLabel={profile.rank_label}
        size="compact"
        handle={profile.handle}
      />
    );
  }
  if (profile.member_state === "new_member") return <NewMemberChip size="compact" />;
  return null;
}

/**
 * "N VOUCH", "N BACKS", "✓ X", "✓ GITHUB", "✓ WALLET", each a chip, each
 * omitted when its field is false or absent. Only booleans and the
 * non-identifying wallet count are read, never an address or a username.
 */
function VerificationChips({ profile }: { profile: MemberProfile }) {
  const items: Array<{ key: string; label: string; verified: boolean }> = [];
  const summary = profile.attestation_summary;
  if (summary !== undefined) {
    items.push({ key: "vouch", label: `${summary.vouch_count} VOUCH`, verified: false });
    items.push({ key: "backs", label: `${summary.stand_behind_count} BACKS`, verified: false });
  }
  const v = profile.verifications;
  if (v.x_verified) items.push({ key: "x", label: "X", verified: true });
  if (v.github_verified) items.push({ key: "github", label: "GITHUB", verified: true });
  if (v.wallets_verified > 0) items.push({ key: "wallet", label: "WALLET", verified: true });
  if (items.length === 0) return null;

  return (
    // role="list": `display: contents` drops list semantics in older Safari.
    <ul role="list" className="contents" data-testid="member-header-verifications">
      {items.map((item) => (
        <li key={item.key} className="inline-flex">
          <DetailChip>
            {item.verified && (
              <span className="text-verified">
                <span aria-hidden>✓ </span>
                <span className="sr-only">Verified </span>
              </span>
            )}
            {item.label}
          </DetailChip>
        </li>
      ))}
    </ul>
  );
}
