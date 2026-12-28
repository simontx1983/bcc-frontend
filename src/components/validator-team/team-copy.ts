/**
 * Copy for the validator team screens, and the error → copy mapping the
 * member's own team writes share (accept, decline, leave, visibility).
 *
 * §γ: copy is keyed on `err.code` and `data.reason`, never the server's
 * message.
 */

import {
  conflictReason,
  isAdminDenial,
  isAdminToolUnavailable,
  isCommittedValidatorResult,
} from "@/lib/api/admin-errors";
import {
  ACCOUNT_SUSPENDED_COPY,
  isAccountSuspended,
  isCode,
  isServiceUnavailable,
} from "@/lib/api/errors";
import { BccApiError, type ValidatorTeamRole } from "@/lib/api/types";

/** 409 `bcc_conflict` copy, keyed on `data.reason`. */
const TEAM_CONFLICT_COPY: Readonly<Record<string, string>> = {
  invite_expired: "This invite has expired.",
  not_pending: "That invite isn't pending any more.",
  already_member: "You're already on this team.",
};

export const TEAM_ERROR_COPY = {
  forbidden: "You don't have access to this team.",
  notFound: "This page or team wasn't found.",
  notOnServer: "This isn't available on the server yet.",
  unavailable: "The server couldn't finish this just now. Refresh before trying again.",
  savedResultUnavailable: "Your change was saved, but its updated details couldn't be read. Refresh to see the result.",
  rateLimited: "Too many attempts. Wait a moment and try again.",
  signIn: "Your session has ended. Sign in again, then try again.",
  conflict: "This changed while you were working. The latest details are shown.",
  rejected: "The server didn't accept this. Check it and try again.",
  generic: "Couldn't finish this. Try again.",
} as const;

const ROLE_LABEL: Readonly<Record<ValidatorTeamRole, string>> = {
  administrator: "Administrator",
  representative: "Representative",
};

/** The role's label; a role this build doesn't know renders raw. */
export function roleLabel(role: string): string {
  return (ROLE_LABEL as Readonly<Record<string, string>>)[role] ?? role;
}

function isRateLimited(err: unknown): boolean {
  return isCode(err, "bcc_rate_limited") || (err instanceof BccApiError && err.status === 429);
}

/** The line a failed team write shows. */
export function teamWriteErrorCopy(err: unknown): string {
  if (isCommittedValidatorResult(err)) return TEAM_ERROR_COPY.savedResultUnavailable;
  if (isAdminToolUnavailable(err)) return TEAM_ERROR_COPY.notOnServer;
  if (isCode(err, "bcc_conflict")) {
    const reason = conflictReason(err);
    return (reason !== null ? TEAM_CONFLICT_COPY[reason] : undefined) ?? TEAM_ERROR_COPY.conflict;
  }
  // Before the denial below: it is the account, not the team.
  if (isAccountSuspended(err)) return ACCOUNT_SUSPENDED_COPY;
  if (isAdminDenial(err)) return TEAM_ERROR_COPY.forbidden;
  if (isCode(err, "bcc_not_found")) return TEAM_ERROR_COPY.notFound;
  if (isRateLimited(err)) return TEAM_ERROR_COPY.rateLimited;
  if (isServiceUnavailable(err)) return TEAM_ERROR_COPY.unavailable;
  if (err instanceof BccApiError && err.status === 401) return TEAM_ERROR_COPY.signIn;
  if (isCode(err, "bcc_invalid_request")) return TEAM_ERROR_COPY.rejected;
  return TEAM_ERROR_COPY.generic;
}
