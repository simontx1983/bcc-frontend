/**
 * The validator page a team screen belongs to, from the server's `page`.
 * Renders nothing when the server sent no title (older backend).
 */

import Link from "next/link";

import { BUTTON_ROLE } from "@/components/ui/button-roles";
import type { ValidatorTeamPageRef } from "@/lib/api/types";
import { toInternalHref } from "@/lib/internal-route";

export function TeamPageTitle({ page }: { page: ValidatorTeamPageRef | undefined }) {
  if (page === undefined || page.title.trim() === "") return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="bcc-stencil text-2xl text-bcc-text">{page.title}</p>
      {page.slug.trim() !== "" && (
        <Link className={BUTTON_ROLE.secondary} href={toInternalHref(`/v/${encodeURIComponent(page.slug)}`)}>
          Open validator page
        </Link>
      )}
    </div>
  );
}
