/**
 * A community card's stats row shows a count of exactly 0 as "—" (Phillip,
 * 2026-12-03, UI audit A12 follow-up, option b): "Posts (7d) 0 · Active 0"
 * read as a dead room. The slot stays, so the layout doesn't move, and the
 * dash has an accessible name that says what the zero means. Trading and
 * project cards keep their zeros: a new page honestly has none yet.
 *
 * The names follow contract §3.2.4's definitions of each stat (`posts_7d`:
 * posts in the last 7 days; `active`: distinct authors who posted in that
 * window; `validators`: validators indexed for a chain Hall's chain). A
 * key this list doesn't know is named from its server label.
 *
 * A plain module (no "use client", no hooks), so a server component can
 * call it too.
 */

import type { CardKind, CardStat } from "@/lib/api/types";

const ZERO_NAMES: Readonly<Record<string, string>> = {
  posts_7d: "No posts in the last 7 days",
  active: "No one posted in the last 7 days",
  members: "No members",
  validators: "No validators indexed for this chain",
};

/** The dash's accessible name when this stat shows as "—", else null (show the value). */
export function zeroStatDashName(kind: CardKind, stat: CardStat): string | null {
  if (kind !== "community" || stat.format !== "count" || stat.raw !== 0) return null;
  return Object.hasOwn(ZERO_NAMES, stat.key) ? (ZERO_NAMES[stat.key] ?? null) : `${stat.label}: none`;
}
