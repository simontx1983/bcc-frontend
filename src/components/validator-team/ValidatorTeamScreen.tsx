"use client";

/**
 * ValidatorTeamScreen — one validator page's team, for a signed-in
 * member (contract §4.37). Everything is driven by route 5: the page, the
 * viewer's role, the roster (TeamMembers) and the viewer's own membership
 * controls (TeamSelfSection: visibility and leave, only where `can`
 * allows; a LOCKED key shows the server's hint).
 *
 * No business logic: no role ranks, no permission table. A role, a
 * status or a flag is shown as the server sends it. The roster is still
 * read only: managing other members arrives with its own screens.
 *
 * ⛔ Staff-only data never appears here: no relationship history, no
 * evidence, no wallet address, not even for the owner on their own page.
 * This screen calls route 5 and the member's own writes, nothing else.
 */

import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import { TeamMembers } from "@/components/validator-team/TeamMembers";
import { TeamPageTitle } from "@/components/validator-team/TeamPageTitle";
import { TeamReadFailure } from "@/components/validator-team/TeamReadFailure";
import { TeamSelfSection } from "@/components/validator-team/TeamSelfSection";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { roleLabel } from "@/components/validator-team/team-copy";
import { useValidatorTeam } from "@/hooks/useValidatorTeam";

const UNAVAILABLE = "This team couldn't be read just now.";

export const TEAM_SCREEN_COPY = {
  left: "You've left this team.",
  leftBody: "The owner or an administrator can invite you again if you're needed.",
} as const;

interface ValidatorTeamScreenProps {
  pageId: number;
}

export function ValidatorTeamScreen({ pageId }: ValidatorTeamScreenProps) {
  const [left, setLeft] = useState(false);
  // The team read lives in TeamBody, so it unmounts once the viewer has
  // left: its cached read was dropped, and a mounted reader would fetch it
  // again only to be refused.
  if (left) {
    return (
      <div className="bcc-panel flex flex-col gap-3 p-6" role="status">
        <p className="font-serif text-lg text-bcc-text">{TEAM_SCREEN_COPY.left}</p>
        <p className="font-serif text-bcc-text-secondary">{TEAM_SCREEN_COPY.leftBody}</p>
        <Link href={"/me/validator-pages" as Route} className={BUTTON_ROLE.secondary}>
          BACK TO YOUR VALIDATOR PAGES
        </Link>
      </div>
    );
  }
  return <TeamBody pageId={pageId} onLeft={() => setLeft(true)} />;
}

function TeamBody({ pageId, onLeft }: { pageId: number; onLeft: () => void }) {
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
      <TeamSelfSection pageId={pageId} data={data} onLeft={onLeft} />
    </div>
  );
}
