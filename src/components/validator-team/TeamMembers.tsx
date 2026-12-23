/**
 * TeamMembers — the team list on the team screen, rendered exactly as
 * route 5 sends it (a representative gets the active members, their own
 * membership among them; pending invites reach the owner and
 * administrators only).
 *
 * Each row: avatar, name and @handle, role, status ("Pending · expires
 * <date>" or "Active"), and who added them ("Added by @x", or "Added by
 * BCC staff" without a name). A member whose powers wait on a
 * re-confirmation shows a badge; the flag is the server's, never
 * inferred here.
 *
 * Read only: the team's write actions (remove, re-confirm) arrive with
 * their own screens.
 */

import { useId } from "react";

import { AdminUserChip } from "@/components/admin/validators/AdminUserChip";
import { roleLabel } from "@/components/validator-team/team-copy";
import type { ValidatorTeamMembership } from "@/lib/api/types";
import { formatShortDate } from "@/lib/format";

export const MEMBER_COPY = {
  heading: "MEMBERS",
  empty: "No one else is on this team yet.",
  addedByStaff: "Added by BCC staff",
  awaitingReconfirm: "Awaiting re-confirmation",
} as const;

interface TeamMembersProps {
  items: ValidatorTeamMembership[];
}

export function TeamMembers({ items }: TeamMembersProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="bcc-panel flex flex-col gap-4 p-5 sm:p-6">
      <h2 id={headingId} className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
        {MEMBER_COPY.heading}
      </h2>

      {items.length === 0 ? (
        <p className="font-serif italic text-bcc-text-secondary">{MEMBER_COPY.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-bcc-border border-y border-bcc-border">
          {items.map((member) => (
            <li key={member.membership_id} className="flex flex-col gap-2 py-4">
              <AdminUserChip user={member.user} />
              <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
                {roleLabel(member.role).toUpperCase()}<MemberStatus member={member} />
              </p>
              <AddedBy member={member} />
              {member.needs_reconfirm && (
                <span className="bcc-mono inline-flex w-fit items-center gap-1.5 rounded-full border border-bcc-border px-2 py-0.5 text-[10px] tracking-[0.16em] text-bcc-text">
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: "var(--bcc-warning)" }}
                  />
                  {MEMBER_COPY.awaitingReconfirm.toUpperCase()}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The status after the role. ACTIVE only for `"active"`: a status this
 * client does not know (a newer server) shows no status text rather than
 * a guess that the member is active.
 */
function MemberStatus({ member }: { member: ValidatorTeamMembership }) {
  if (member.status === "active") return <> · ACTIVE</>;
  if (member.status !== "pending") return null;
  const expires = member.expires_at;
  if (typeof expires !== "string" || expires === "") return <> · PENDING</>;
  return (
    <>
      {" · "}PENDING · EXPIRES <time dateTime={expires}>{formatShortDate(expires).toUpperCase()}</time>
    </>
  );
}

/** "Added by BCC staff" never names the staff member. */
function AddedBy({ member }: { member: ValidatorTeamMembership }) {
  if (member.added_by_staff) {
    return <p className="font-serif text-sm text-bcc-text-secondary">{MEMBER_COPY.addedByStaff}</p>;
  }
  if (member.added_by === null) return null;
  return (
    <p className="font-serif text-sm text-bcc-text-secondary">Added by @{member.added_by.handle}</p>
  );
}
