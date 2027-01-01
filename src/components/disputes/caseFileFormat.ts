/**
 * The dates on a dispute. Always UTC, so the server's render and the
 * browser's agree.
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
  return formatDayUTC(iso);
}

/** "MAR 20", with the year when it isn't this one. */
export function formatDayUTC(iso: string): string {
  const t = parseServerTime(iso);
  if (Number.isNaN(t)) return "—";
  const date = new Date(t);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    ...(date.getUTCFullYear() !== new Date().getUTCFullYear() ? { year: "numeric" } : {}),
    timeZone: "UTC",
  })
    .format(date)
    .toUpperCase();
}
