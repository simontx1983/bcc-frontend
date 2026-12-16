/**
 * ValidatorTeamSection — the public team on a validator page (`Card.team`).
 *
 * The server sends only ACTIVE members who chose to be shown, already
 * filtered; this renders exactly those rows and nothing about the rest. No
 * count of any kind (no "N members", no "+N more"): a number would say how
 * many people exist, and hidden members are hidden.
 *
 * No dates of any kind either: when someone joined a team is admin-only
 * (the public no-dates rule). A row reads only the person, the role and the
 * label; any other field the server adds is ignored.
 *
 * Fail closed: an absent, malformed or empty `team` renders nothing, which
 * is today's page. A row with no usable handle is dropped (it can't link).
 * An unknown role or label drops that line, not the row.
 *
 * Layout follows the attestation roster row and the delegator group panel
 * it sits beside: theme panel, avatar, name, @handle.
 */

import type { Route } from "next";
import Link from "next/link";

import { Avatar } from "@/components/identity/Avatar";
import { DETAIL_CONTAINER } from "@/components/detail/DetailLayout";
import { roleLabel } from "@/lib/validators/team-roles";

export const TEAM_LABEL_LINE: Readonly<Record<"team" | "staff", string>> = {
  team: "Validator team",
  staff: "Added by BCC staff",
};

export interface PublicTeamRow {
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  role: string | null;
  labelLine: string | null;
}

export function readPublicTeam(team: unknown): PublicTeamRow[] {
  if (!Array.isArray(team)) return [];
  const rows: PublicTeamRow[] = [];
  for (const item of team as unknown[]) {
    if (item === null || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const user = record["user"];
    if (user === null || typeof user !== "object") continue;
    const person = user as Record<string, unknown>;
    const handle = person["handle"];
    if (typeof handle !== "string" || handle.trim() === "") continue;
    const name = person["display_name"];
    const avatar = person["avatar_url"];
    const label = record["label"];
    rows.push({
      handle,
      displayName: typeof name === "string" ? name.trim() : "",
      avatarUrl: typeof avatar === "string" && avatar !== "" ? avatar : null,
      role: roleLabel(record["role"]),
      labelLine: label === "team" || label === "staff" ? TEAM_LABEL_LINE[label] : null,
    });
  }
  return rows;
}

export function ValidatorTeamSection({ team }: { team: unknown }) {
  const rows = readPublicTeam(team);
  if (rows.length === 0) return null;

  return (
    <section
      aria-label="Team"
      className={DETAIL_CONTAINER + " mt-6"}
      data-testid="validator-team"
    >
      <div className="bcc-panel p-5">
        <h2 className="bcc-stencil text-bcc-text" style={{ fontSize: "20px" }}>
          Team
        </h2>
        <ul className="mt-2 flex flex-col">
          {rows.map((row) => (
            <li
              key={row.handle}
              className="flex items-start gap-3 border-b border-bcc-border py-3 last:border-b-0"
              data-testid="validator-team-row"
            >
              <Avatar
                avatarUrl={row.avatarUrl}
                handle={row.handle}
                displayName={row.displayName}
                size="md"
                variant="rounded"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link
                  href={`/u/${encodeURIComponent(row.handle)}` as Route}
                  className="flex min-w-0 flex-wrap items-baseline gap-x-2 underline-offset-2 hover:underline"
                >
                  {row.displayName !== "" && (
                    <span className="min-w-0 break-words font-serif text-bcc-text">
                      {row.displayName}
                    </span>
                  )}
                  <span className="bcc-mono min-w-0 break-all text-bcc-text-secondary">
                    @{row.handle}
                  </span>
                </Link>
                {row.role !== null && (
                  <span className="bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text">
                    {row.role}
                  </span>
                )}
                {row.labelLine !== null && (
                  <span className="bcc-mono text-[11px] text-bcc-text-secondary">
                    {row.labelLine}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
