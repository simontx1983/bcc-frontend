/**
 * formatRelativeUTC / formatAbsoluteUTC: the times on a dispute, for the
 * case file and the list of disputes. Always UTC, so the server's render
 * and the browser's agree.
 */

import { parseServerTime } from "@/lib/format";

export function formatRelativeUTC(iso: string): string {
  const t = parseServerTime(iso);
  if (Number.isNaN(t)) return "—";
  const diffSec = Math.floor((Date.now() - t) / 1000);
  if (diffSec < 60) return "JUST NOW";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}M AGO`;
  if (diffSec < 86_400) return `${Math.floor(diffSec / 3600)}H AGO`;
  if (diffSec < 86_400 * 30) return `${Math.floor(diffSec / 86_400)}D AGO`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  })
    .format(new Date(t))
    .toUpperCase();
}

export function formatAbsoluteUTC(iso: string): string {
  const t = parseServerTime(iso);
  if (Number.isNaN(t)) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    // Not `hour12: false`, which writes the hour after midnight as 24.
    hourCycle: "h23",
  })
    .format(new Date(t))
    .toUpperCase()
    .concat(" UTC");
}
