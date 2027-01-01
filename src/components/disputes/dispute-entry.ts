/**
 * May the owner of a page, or a reviewed member, open a dispute from here?
 * The server decides in `can_open_dispute`. Everybody else, and an owner
 * without a downvote, gets nothing at all.
 */

import { readPermission } from "@/lib/permissions";

/** The refusals an owner reads. Any other one, like "sign in", isn't theirs. */
const OWNER_REASONS: ReadonlySet<unknown> = new Set([
  "already_disputed",
  "dispute_limit_reached",
  "reporter_limit_reached",
  "unavailable",
]);

export type DisputeEntry =
  | { state: "open" }
  /** `reason` is the server's sentence; `nextAt` is when the next one is possible. */
  | { state: "blocked"; reason: string; nextAt: string | null };

export function disputeEntry(permissions: unknown): DisputeEntry | null {
  const entry = (permissions as { can_open_dispute?: { reason_code?: unknown; next_action_at?: unknown } } | null | undefined)
    ?.can_open_dispute;
  const { allowed, hint } = readPermission(entry);
  if (allowed) return { state: "open" };
  if (hint === null || !OWNER_REASONS.has(entry?.reason_code)) return null;
  return { state: "blocked", reason: hint, nextAt: typeof entry?.next_action_at === "string" ? entry.next_action_at : null };
}
