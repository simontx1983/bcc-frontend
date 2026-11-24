/**
 * TeamMemberSummary — one team member as the owner-side team screen and
 * the admin page view both show them: avatar, name and @handle, role,
 * status ("Pending · expires <date>" or "Active"), who added them, and a
 * re-confirmation badge when the server flags one.
 *
 * Display only: the caller owns the actions, and picks the badge's words
 * (whether the viewer is the one who re-confirms).
 *
 * "Added by BCC staff" never names the staff member, on either screen.
 */

import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import { MEMBER_COPY, roleLabel } from "@/components/validator-team/team-copy";
import type { AdminUserRef, ValidatorTeamMembership } from "@/lib/api/types";
import { formatShortDate } from "@/lib/format";

/** The display name, or @handle when the account has none. */
export function userDisplayName(user: AdminUserRef): string {
  const name = user.display_name.trim();
  return name !== "" ? name : `@${user.handle}`;
}

/** The member's display name, or @handle when the account has none. */
export function memberName(member: ValidatorTeamMembership): string {
  return userDisplayName(member.user);
}

export interface TeamMemberSummaryProps {
  member: ValidatorTeamMembership;
  /** The badge's words when `needs_reconfirm` is exactly true. */
  reconfirmLabel: string;
}

export function TeamMemberSummary({ member, reconfirmLabel }: TeamMemberSummaryProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <AdminUserChip user={member.user} />
      <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
        {roleLabel(member.role).toUpperCase()} · <MemberStatus member={member} />
      </p>
      <AddedBy member={member} />
      {member.needs_reconfirm === true && (
        <span className="bcc-mono inline-flex w-fit items-center gap-1.5 rounded-sm border border-bcc-border px-2 py-0.5 text-[10px] tracking-[0.16em] text-bcc-text">
          <span
            aria-hidden
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: "var(--bcc-warning)" }}
          />
          {reconfirmLabel.toUpperCase()}
        </span>
      )}
    </div>
  );
}

function MemberStatus({ member }: { member: ValidatorTeamMembership }) {
  if (member.status !== "pending") return <>ACTIVE</>;
  const expires = member.expires_at;
  if (typeof expires !== "string" || expires === "") return <>PENDING</>;
  return (
    <>
      PENDING · EXPIRES <time dateTime={expires}>{formatShortDate(expires).toUpperCase()}</time>
    </>
  );
}

function AddedBy({ member }: { member: ValidatorTeamMembership }) {
  if (member.added_by_staff) {
    return <p className="font-serif text-sm text-bcc-text-secondary">{MEMBER_COPY.addedByStaff}</p>;
  }
  if (member.added_by === null) return null;
  return (
    <p className="font-serif text-sm text-bcc-text-secondary">Added by @{member.added_by.handle}</p>
  );
}
