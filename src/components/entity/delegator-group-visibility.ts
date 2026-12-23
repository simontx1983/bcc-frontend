/**
 * Whether a validator page's delegator-group block has anything to show:
 * a group, a group the viewer may create (with at least one option), or the
 * server's reason why neither is possible. ONE rule for the Delegators tab
 * (EntityProfile, a server component, decides whether the tab exists) and
 * the panel itself (DelegatorGroupPanel renders nothing otherwise).
 *
 * Plain module (no hooks, no JSX): server and client components share it.
 */

import type { DelegatorGroupBlock } from "@/lib/api/types";

export function delegatorGroupHasContent(
  block: Pick<DelegatorGroupBlock, "group" | "can_create" | "options" | "unavailable_reason">,
): boolean {
  if (block.group !== null) return true;
  if (block.can_create && block.options.length > 0) return true;
  return block.unavailable_reason !== null;
}

/**
 * The page's chain has delegator groups, so its operator can open one after
 * claiming. The server's answer: no reason against it, and a validator to
 * open it on. No block (an older backend) is not a yes.
 */
export function delegatorGroupsSupported(
  block: Pick<DelegatorGroupBlock, "options" | "unavailable_reason"> | null | undefined,
): boolean {
  return block != null && block.unavailable_reason === null && block.options.length > 0;
}
