"use client";

/**
 * ValidatorTeamScreen — one validator page's team, for a signed-in
 * member, read only (contract §4.37). Everything is driven by route 5:
 * the page, the viewer's role and the roster (TeamMembers).
 *
 * No business logic: no role ranks, no permission table. A role, a
 * status or a flag is shown as the server sends it.
 *
 * ⛔ Staff-only data never appears here: no relationship history, no
 * evidence, no wallet address, not even for the owner on their own page.
 * This screen calls route 5, nothing else.
 */

import { TeamMembers } from "@/components/validator-team/TeamMembers";
import { TeamPageTitle } from "@/components/validator-team/TeamPageTitle";
import { TeamReadFailure } from "@/components/validator-team/TeamReadFailure";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { roleLabel } from "@/components/validator-team/team-copy";
import { useValidatorTeam } from "@/hooks/useValidatorTeam";

const UNAVAILABLE = "This team couldn't be read just now.";

interface ValidatorTeamScreenProps {
  pageId: number;
}

export function ValidatorTeamScreen({ pageId }: ValidatorTeamScreenProps) {
  const query = useValidatorTeam(pageId);

  if (query.isPending) {
    return (
      <div>
        <p role="status" className="sr-only">
          Loading the team…
        </p>
        <div aria-hidden className="flex flex-col gap-4">
          <div className={SKELETON_CLASS + " h-48"} />
          <div className={SKELETON_CLASS + " h-40"} />
        </div>
      </div>
    );
  }

  if (query.isError) {
    return <TeamReadFailure error={query.error} unavailable={UNAVAILABLE} onRetry={() => void query.refetch()} />;
  }

  const data = query.data;
  return (
    <div className="flex flex-col gap-4">
      <TeamPageTitle page={data.page} />
      <p className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
        YOUR ROLE · {roleLabel(data.viewer.role).toUpperCase()}
      </p>
      <TeamMembers items={data.items} />
    </div>
  );
}
