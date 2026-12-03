/**
 * A community card's stats row shows a count of exactly 0 as "—" (Phillip,
 * 2026-12-03, UI audit A12 follow-up, option b): "Posts (7d) 0 · Active 0"
 * read as a dead room. The slot stays, so the layout doesn't move. Screen
 * readers hear "none" after the stat's label ("Posts (7d) none"); the dash
 * itself is hidden from them (CardFrontFace's StatValue). Trading and
 * project cards keep their zeros: a new page honestly has none yet.
 *
 * A plain module (no "use client", no hooks), so a server component can
 * call it too.
 */

import type { CardKind, CardStat } from "@/lib/api/types";

/** Whether this stat shows as "—" (a community card's count of exactly 0). */
export function showsZeroDash(kind: CardKind, stat: CardStat): boolean {
  return kind === "community" && stat.format === "count" && stat.raw === 0;
}
