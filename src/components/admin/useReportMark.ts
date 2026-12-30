"use client";

/**
 * useReportMark — which report the keyboard is on in the staff queue.
 *
 * The mark belongs to a REPORT, not to a place in the list: the list is read
 * again in the background (newest first), so a place can hold another report
 * a moment later, and H, D or R would decide one that nobody read.
 *
 * When the marked report leaves the list:
 *   - after the staff member's own decision, the mark goes to the next report;
 *   - otherwise nobody chose the next one, so nothing is marked until J or K.
 */

import { useCallback, useState } from "react";

interface Mark {
  /** The filters and page the list belongs to; another one starts afresh. */
  view: string;
  /** The reports on screen, in their order. */
  ids: number[];
  id: number | null;
  /** Without a marked report: the place it left, where J and K go on. It moves
   *  with the reports around it. */
  gap: number;
  /** The marked report was decided here and leaves the list because of it. */
  decided: boolean;
}

export function useReportMark(ids: number[] | null, view: string) {
  const [stored, setStored] = useState<Mark | null>(null);
  // `null` = the list is loading, or stands in for the next one: keep the mark.
  const mark = ids === null ? stored : follow(stored, ids, view);
  // Adjusted while rendering, so no frame shows the mark on another report.
  if (mark !== stored) setStored(mark);

  const markReport = useCallback((id: number) => {
    setStored((prev) =>
      prev === null || prev.id === id ? prev : { ...prev, id, decided: false },
    );
  }, []);

  /** Only for a decision that takes the report out of this list. */
  const markDecided = useCallback((id: number) => {
    setStored((prev) => (prev === null || prev.id !== id ? prev : { ...prev, decided: true }));
  }, []);

  /** Mark the next (1) or previous (-1) report, and return its id. */
  const step = (by: 1 | -1): number | null => {
    if (mark === null || mark.ids.length === 0) return null;
    const at = mark.id === null ? -1 : mark.ids.indexOf(mark.id);
    const wanted = at >= 0 ? at + by : by === 1 ? mark.gap : mark.gap - 1;
    const id = mark.ids[Math.max(0, Math.min(mark.ids.length - 1, wanted))] ?? null;
    if (id !== null) markReport(id);
    return id;
  };

  return { markedId: mark?.id ?? null, markReport, markDecided, step };
}

function follow(prev: Mark | null, ids: number[], view: string): Mark {
  if (prev === null || prev.view !== view || prev.ids.length === 0) {
    if (prev !== null && prev.view === view && ids.length === 0) return prev;
    return { view, ids, id: ids[0] ?? null, gap: 0, decided: false };
  }
  if (prev.ids.length === ids.length && prev.ids.every((id, i) => id === ids[i])) return prev;
  if (prev.id === null) return { ...prev, ids, gap: placeNow(prev.ids, prev.gap, ids) };
  if (ids.includes(prev.id)) return { ...prev, ids };

  const gap = placeNow(prev.ids, prev.ids.indexOf(prev.id), ids);
  const next = prev.decided ? (ids[gap] ?? ids[0] ?? null) : null;
  return { view, ids, id: next, gap, decided: false };
}

/** Where the old list's place `at` is in the new one, going by its neighbours. */
function placeNow(before: number[], at: number, now: number[]): number {
  const below = before.slice(at).find((id) => now.includes(id));
  if (below !== undefined) return now.indexOf(below);
  const above = before.slice(0, at).reverse().find((id) => now.includes(id));
  return above !== undefined ? now.indexOf(above) + 1 : 0;
}
