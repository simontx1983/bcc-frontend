/**
 * FloorBriefing — the logged-in viewer's §O3 status block on `/`.
 *
 * Just <LivingHeader>'s "today" line — the same visual language used
 * at the top of /u/[handle]. DRY by intent: forking that pattern would
 * create two visual languages for the same data.
 *
 * The avatar + rank chip + greeting that used to live here moved into
 * the Composer's collapsed-card header (see Composer.tsx) — the home
 * page was carrying three copies of the viewer's avatar (site header,
 * here, Composer), and the Composer card is the more natural home for
 * "who's posting" since it's the thing the rank chip contextualizes.
 *
 * The rank-progression block (current rank + "X to go" / "Top of the
 * auto-ladder.") is deliberately NOT rendered here either — the
 * Composer's identity column now carries the RankChip right below the
 * viewer's name, immediately under this section, so a second rank
 * readout here was pure duplication.
 *
 * Server component. Data is fetched in page.tsx via getGreeting() and
 * passed in as a prop; FloorBriefing renders, never derives.
 *
 * Failure modes — the page passes `greeting: null` when its read fails,
 * or `today` is null when the server could not read it. Either way this
 * renders nothing.
 */

import { composeTodayLine, LivingHeader } from "@/components/profile/LivingHeader";
import type { MeGreetingResponse } from "@/lib/api/types";

export interface FloorBriefingProps {
  /** GET /me/greeting, or null when the read failed. */
  greeting: Pick<MeGreetingResponse, "today" | "comparison"> | null;
}

export function FloorBriefing({ greeting }: FloorBriefingProps) {
  if (greeting === null || greeting.today === null) return null;
  const { today, comparison } = greeting;

  // Nothing left to show without a "today" line, a comparison, or the
  // (now-dropped) progression block — skip the section so it doesn't
  // leave a blank gap above the Composer.
  if (composeTodayLine(today, true) === "" && comparison === null) {
    return null;
  }

  return (
    <section
      aria-label="Your shift on the floor"
      className="mx-auto max-w-[1560px] px-2 pt-12 sm:px-3"
    >
      <LivingHeader living={{ today, comparison }} hideEmptyShiftFallback />
    </section>
  );
}
