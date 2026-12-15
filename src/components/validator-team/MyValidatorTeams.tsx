"use client";

import type { Route } from "next";
import Link from "next/link";

import { AdminEmptyState, AdminListSkeleton, AdminLoadMore } from "@/components/admin/validators/AdminListStates";
import { TeamReadFailure } from "@/components/validator-team/TeamReadFailure";
import { roleLabel } from "@/components/validator-team/team-copy";
import { useMyValidatorTeams } from "@/hooks/useValidatorTeam";
import { BUTTON_ROLE } from "@/components/ui/button-roles";

export const MY_TEAMS_COPY = {
  unavailable: "Your validator teams couldn't be read just now.",
  emptyHeading: "No active teams yet.",
  emptyBody: "Teams you join appear here. You can review pending invitations on the Team invites page.",
} as const;

/** Active team memberships come from their own private cursor resource. */
export function MyValidatorTeams() {
  const query = useMyValidatorTeams();
  if (query.isPending) return <AdminListSkeleton label="Loading your teams…" rowClassName="h-24" />;
  if (query.isLoadingError || (query.isRefetchError && !query.isFetchNextPageError)) {
    return <TeamReadFailure error={query.error} unavailable={MY_TEAMS_COPY.unavailable} onRetry={() => void query.refetch()} />;
  }
  const items = query.data.pages.flatMap((page) => page.items);
  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 ? (
        query.hasNextPage ? (
          <p className="font-serif text-bcc-text-secondary">No teams on this page. Load more to continue.</p>
        ) : (
          <AdminEmptyState eyebrow="YOUR TEAMS" heading={MY_TEAMS_COPY.emptyHeading} body={MY_TEAMS_COPY.emptyBody} />
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((team) => (
            <li key={team.membership_id} className="bcc-panel flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <p className="break-words font-serif text-lg text-bcc-text">{team.page.title}</p>
                <p className="bcc-mono mt-1 text-[11px] tracking-[0.12em] text-bcc-text-secondary">{roleLabel(team.role).toUpperCase()}</p>
              </div>
              <Link href={`/me/validator-pages/${team.page.page_id}/team` as Route} className={BUTTON_ROLE.secondary}>
                Manage team{" "}<span className="sr-only">for {team.page.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {query.isFetchNextPageError ? (
        <TeamReadFailure error={query.error} unavailable={MY_TEAMS_COPY.unavailable} onRetry={() => void query.fetchNextPage()} />
      ) : query.hasNextPage ? (
        <AdminLoadMore loading={query.isFetchingNextPage} onLoadMore={() => void query.fetchNextPage()} />
      ) : null}
    </div>
  );
}
