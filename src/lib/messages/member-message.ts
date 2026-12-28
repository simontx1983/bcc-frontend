/**
 * Whether a member can be messaged from here, shared by the member card's
 * Message (CardActionBar) and the "more" menu of a member's page. Pure: each
 * surface draws the answer its own way. `can_message` is the server's.
 *
 * A denial with a `reason_code` is read as a CLOSED list, like a validator
 * page's (`lib/validators/messaging`): only these codes show a locked control;
 * every other one (`unavailable` from F-99, `not_applicable`,
 * `messaging_unavailable`, anything new) hides it even with a hint, because a
 * structural deny is never shown as a dead control. The profile view-model
 * sends no `reason_code`, so an ABSENT code keeps the hint-based rule rather
 * than hiding every locked control on /u/[handle].
 */

import { isAllowed, reasonCode, unlockHint } from "@/lib/permissions";

/** Denial codes the viewer can act on. */
const VISIBLE_DENIAL_CODES: ReadonlySet<string> = new Set(["auth_required", "sender_chat_disabled"]);

export type MemberMessageAction =
  | { kind: "hidden" }
  | { kind: "locked"; hint: string }
  | { kind: "link"; href: string };

export function resolveMemberMessageAction(permissions: unknown, handle: string): MemberMessageAction {
  if (isAllowed(permissions, "can_message")) {
    return { kind: "link", href: `/messages/new?to_handle=${encodeURIComponent(handle)}` };
  }
  const code = reasonCode(permissions, "can_message");
  if (code !== null && !VISIBLE_DENIAL_CODES.has(code)) return { kind: "hidden" };
  // Refused with no explanation to offer: say nothing rather than show a dead
  // control the viewer cannot act on.
  const hint = unlockHint(permissions, "can_message");
  return hint === null ? { kind: "hidden" } : { kind: "locked", hint };
}
