/**
 * Copy and the write-error mapping for communities without an owner
 * (contract §4.34.1).
 *
 * §γ: every line is keyed on `code` and `data.reason`, never on the
 * server's message.
 */

import {
  conflictReason,
  invalidReason,
  isAdminDenial,
  isAdminIdNotFound,
  isAdminToolUnavailable,
  stepUpFailureReason,
} from "@/lib/api/admin-errors";
import { isCode } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import type { OwnerlessCommunity } from "@/lib/api/types";

export const OWNER_COPY = {
  heading: "Communities without an owner",
  intro: "Nobody owns these communities. Appoint a member to run each one.",
  none: "Every community has an owner.",
  secretNote: "Secret: you see only its name and size here, and only while it has no owner.",

  // Choose
  appoint: "Appoint an owner",
  chooseHeading: "Choose the new owner",
  memberLabel: "NEW OWNER",
  memberHint: "Only an active member of this community can become its owner.",
  hallHint: "Only an administrator who is an active member of this Hall can become its owner.",
  openCommunity: "Open the community to see its members",
  unfinished: "An earlier appointment stopped halfway. Only this member can be appointed now.",
  continue: "Continue",
  cancel: "Cancel",
  pickMember: "Choose a member.",

  // Confirm
  confirmTitle: "Appoint the new owner",
  passwordLabel: "YOUR PASSWORD",
  passwordRequired: "Enter your current password.",
  submit: "Make owner",
  submitting: "Making owner…",
  back: "Back",
  consequence: "They can manage the community as soon as you confirm.",
  wait: "Their 30-day wait for creating, receiving or transferring a community starts too.",

  // Failures
  notMember: "This member isn't an active member of the community. Choose someone who is.",
  notAdministrator: "Only an administrator can own a Hall. Choose someone else.",
  ineligible: "This member can't receive a community right now. Choose someone else.",
  kindNotSupported: "This kind of community can't get an owner here.",
  wrongPassword: "That password isn't right.",
  hasOwner: "This community has an owner now, so nothing was changed.",
  severalOwners: "More than one member is marked as the owner here; tell an engineer.",
  otherMember: "An earlier appointment for another member isn't finished. The list shows for whom.",
  busy: "Something else is changing this community right now. Try again in a moment.",
  gone: "This community no longer exists, or it has an owner now.",
  unconfirmed:
    "The server couldn't confirm the new owner. Look at the list first: if the community is still there, try again.",
  unavailable: "The server couldn't finish this just now, and nothing was changed. Try again.",
  signIn: "Your session has ended. Sign in again, then try again.",
  rateLimited: "Too many attempts. Wait a few minutes and try again.",
  toolUnavailable: "This tool isn't available on the server yet.",
  denied: "Admin access is required for this.",
  rejected: "The server didn't accept this. Check it and try again.",
} as const;

export function appointedCopy(community: string, member: string | null): string {
  return member !== null
    ? `${member} is now the owner of ${community}.`
    : `${community} has its new owner.`;
}

const KIND_LABEL: Readonly<Record<string, string>> = {
  user: "Member community",
  hall: "Hall",
  nft: "Holder community",
  validator: "Delegator community",
  system: "Official community",
};

export function communityKindLabel(kind: OwnerlessCommunity["kind"]): string {
  return (kind !== null ? KIND_LABEL[kind] : undefined) ?? "Community";
}

const PRIVACY_LABEL: Readonly<Record<string, string>> = {
  open: "Open",
  closed: "Closed",
  secret: "Secret",
};

/** Null when the server couldn't read it: no chip rather than a guess. */
export function communityPrivacyLabel(privacy: OwnerlessCommunity["privacy"]): string | null {
  return (privacy !== null ? PRIVACY_LABEL[privacy] : undefined) ?? null;
}

/** Why "Appoint an owner" is off. The state itself is the server's `can_appoint`. */
export function cannotAppointReason(community: OwnerlessCommunity): string {
  switch (community.can_appoint.reason_code) {
    case "kind_not_supported":
      return OWNER_COPY.kindNotSupported;
    case "several_owners":
      return OWNER_COPY.severalOwners;
    default:
      return "This can't be decided right now. Reload the page.";
  }
}

export type AppointFailure =
  /** Stay in the confirm step. `clear` empties the password. */
  | { kind: "stay"; message: string; clear: boolean }
  /** Back to the member choice. */
  | { kind: "member"; message: string }
  /** The list is out of date, or the result isn't certain: close, say why, reload both lists. */
  | { kind: "reload"; message: string };

const stay = (message: string, clear = false): AppointFailure => ({ kind: "stay", message, clear });
const member = (message: string): AppointFailure => ({ kind: "member", message });
const reload = (message: string): AppointFailure => ({ kind: "reload", message });

/**
 * Where a failed appointment leaves the admin. Anything that doesn't PROVE
 * that nothing was written (no answer, an answer that isn't ours) reads as
 * unconfirmed, never as "try again".
 */
export function appointFailure(err: unknown): AppointFailure {
  if (!(err instanceof BccApiError)) return reload(OWNER_COPY.unconfirmed);
  // Before the admin denial: the same code carries a refusal of the member.
  if (err.code === "bcc_forbidden" && err.data?.["reason"] === "receiver_ineligible") {
    return member(OWNER_COPY.ineligible);
  }
  if (isAdminDenial(err)) return stay(OWNER_COPY.denied);
  if (isAdminToolUnavailable(err)) return stay(OWNER_COPY.toolUnavailable);
  if (isCode(err, "bcc_step_up_failed")) {
    return stay(
      stepUpFailureReason(err) === "password" ? OWNER_COPY.wrongPassword : OWNER_COPY.rejected,
      true,
    );
  }
  if (isCode(err, "bcc_invalid_request")) {
    switch (invalidReason(err)) {
      case "not_a_member":
        return member(OWNER_COPY.notMember);
      case "not_administrator":
        return member(OWNER_COPY.notAdministrator);
      case "invalid_value":
        return member(OWNER_COPY.pickMember);
      case "kind_not_supported":
        return reload(OWNER_COPY.kindNotSupported);
      default:
        return stay(OWNER_COPY.rejected);
    }
  }
  if (isAdminIdNotFound(err)) return reload(OWNER_COPY.gone);
  if (isCode(err, "bcc_conflict")) {
    switch (conflictReason(err)) {
      case "has_owner":
        return reload(OWNER_COPY.hasOwner);
      case "several_owners":
        return reload(OWNER_COPY.severalOwners);
      case "other_member_started":
        return reload(OWNER_COPY.otherMember);
      case "busy":
        return stay(OWNER_COPY.busy);
      default:
        return reload(OWNER_COPY.unconfirmed);
    }
  }
  if (isCode(err, "bcc_rate_limited")) return stay(OWNER_COPY.rateLimited);
  if (err.status === 401) return stay(OWNER_COPY.signIn);
  if (isCode(err, "bcc_unavailable") && err.data?.["reason"] === undefined) {
    return stay(OWNER_COPY.unavailable);
  }
  return reload(OWNER_COPY.unconfirmed);
}
