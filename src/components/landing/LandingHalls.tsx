/**
 * LandingHalls — four Halls on the landing page, each a link to its room.
 *
 * The order is the server's: GET /groups lists the rooms with the most
 * recent activity first, the order Communities shows. `kind=hall` keeps
 * member-made groups out.
 *
 * No member or activity counts (owner's ruling, 2026-12-16). With no Hall to
 * show, or a failed read, the block is left out, heading included.
 *
 * One token-less read, shared by every visitor for
 * ANON_SSR_REVALIDATE_SECONDS (the endpoint's own `max-age=60`). Nothing on
 * screen depends on who is looking.
 */

import Link from "next/link";

import { HALLS_TAB_HREF } from "@/components/communities/halls-tab-href";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { getActiveHallsAnon } from "@/lib/api/groups-discovery-endpoints";
import type { GroupDiscoveryItem } from "@/lib/api/types";
import { communityPath } from "@/lib/communities/community-path";

export const HALLS_COUNT = 4;

async function readHalls(): Promise<GroupDiscoveryItem[]> {
  try {
    const data = await getActiveHallsAnon(HALLS_COUNT, ANON_SSR_REVALIDATE_SECONDS);
    return Array.isArray(data?.items) ? data.items.slice(0, HALLS_COUNT) : [];
  } catch {
    return [];
  }
}

export async function LandingHalls() {
  const halls = await readHalls();
  if (halls.length === 0) return null;
  return (
    <div className="mt-12">
      <div className="bcc-ldg-fh">
        <h3 className="bcc-ldg-eyebrow" style={{ marginBottom: 0 }}>Halls</h3>
        <span className="bcc-ldg-fh-rule" aria-hidden />
        <Link href={HALLS_TAB_HREF}>See all Halls →</Link>
      </div>
      <p className="mb-5 text-bcc-text-secondary">Rooms where members talk.</p>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {halls.map((hall) => (
          <li key={hall.group_id}>
            <Link href={communityPath(hall.slug)} className="bcc-ldg-pcard h-full">
              <span className="bcc-ldg-pc-nm break-words">{hall.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
