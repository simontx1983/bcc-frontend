/**
 * points-gate: a downvote and a dispute vote need points earned on BCC. The
 * server decides and sends the member's own points and the minimum, both in
 * the permission it answers beforehand and in a refusal after a click.
 *
 * The minimum and the days can change, so no sentence here or at a call site
 * writes a number of its own.
 */

import type { PointsPermissionEntry } from "@/lib/api/types";

/** What a permission, or a refusal's `data`, says about the points. */
export interface PointsSource {
  points?: unknown;
  minimum?: unknown;
  vouch_min_days?: unknown;
}

/**
 * - `open`: allowed, or not asked. An older backend sends no field, and a
 *   list sends null: the screen behaves as it did before.
 * - `unchecked`: the server couldn't read something. The control stays
 *   usable: the click asks again, and the server decides.
 * - `locked`: refused, for `reason`.
 */
export interface Gate {
  state: "open" | "unchecked" | "locked";
  reason: string | null;
}

const COULD_NOT_READ: ReadonlySet<string> = new Set(["unavailable", "standing_unavailable"]);

export function readGate(entry: PointsPermissionEntry | null | undefined): Gate {
  if (entry?.allowed !== false) return { state: "open", reason: null };
  const reason = entry.reason_code;
  return { state: reason !== null && COULD_NOT_READ.has(reason) ? "unchecked" : "locked", reason };
}

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** "3 points", "1 point", or null when the server sent no minimum. */
export function minimumPoints(source: PointsSource | null | undefined): string | null {
  const minimum = source?.minimum;
  return finite(minimum) ? `${minimum} ${minimum === 1 ? "point" : "points"}` : null;
}

/**
 * Why there aren't enough points, and what counts. `need` is the caller's
 * first sentence around "3 points", or "more points" without a number.
 */
export function pointsNeeded(need: (points: string) => string, source: PointsSource | null | undefined): string {
  const points = source?.points;
  const have = finite(points) ? ` You have ${points}.` : "";
  const days = source?.vouch_min_days;
  const wait = finite(days)
    ? ` A vouch or backing counts once the member who gives it has been here for ${days} ${days === 1 ? "day" : "days"}.`
    : "";
  return `${need(minimumPoints(source) ?? "more points")}${have} Reviews, vouches and backing from other members count. Wallet points don't.${wait}`;
}
