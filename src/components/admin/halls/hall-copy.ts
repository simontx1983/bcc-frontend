/**
 * Copy, labels and the write-error mapping for the admin Halls screen.
 *
 * §γ: every line a failed write shows is keyed on `code` and `data.*`
 * (`data.reason` first, then `data.field` / `data.rule`, and a 409's
 * `data.group_id`), never on the server's message — see `hallWriteError`.
 */

import {
  conflictGroupId,
  conflictReason,
  invalidField,
  invalidReason,
  invalidRule,
  isAdminDenial,
  isAdminIdNotFound,
  isAdminToolUnavailable,
} from "@/lib/api/admin-errors";
import { isCode, isServiceUnavailable } from "@/lib/api/errors";
import { BccApiError } from "@/lib/api/types";
import type { AdminHall, AdminHallEditable } from "@/lib/api/types";

/** Character limits the server enforces; the inputs carry them as `maxLength`. */
export const HALL_NAME_MAX = 80;
export const HALL_TOPIC_LABEL_MAX = 60;
export const HALL_TOPIC_SLUG_MAX = 50;
export const HALL_DESCRIPTION_MAX = 1000;
export const HALL_SEARCH_MAX = 100;

/** Display only: what kind of Hall a row is. Anything unknown is just "Hall". */
export function hallKindLabel(kind: unknown): string {
  if (kind === "topic") return "Topic Hall";
  if (kind === "chain") return "Chain Hall";
  return "Hall";
}

export type HallEditableField = keyof AdminHallEditable;

/**
 * Whether the edit form may enable `field`: ONLY on the server's exact
 * `true`. Missing, `"true"`, `1` or a missing `editable` all read as
 * not editable (fail closed).
 */
export function hallFieldEditable(hall: AdminHall, field: HallEditableField): boolean {
  const editable: unknown = hall.editable;
  if (typeof editable !== "object" || editable === null) return false;
  return (editable as Record<string, unknown>)[field] === true;
}

export const HALL_COPY = {
  // Add a Hall
  addToggle: "Add a Hall",
  addHeading: "Add a Hall",
  addIntro: "Adds a topic Hall. Chain Halls are still created in wp-admin, under Chains.",
  createSubmit: "Create Hall",
  creating: "Creating…",
  close: "Close",
  nameHint: `Up to ${HALL_NAME_MAX} characters.`,
  topicLabelHint: `The topic's short name, up to ${HALL_TOPIC_LABEL_MAX} characters.`,
  slugHint: `Lowercase letters, digits and hyphens, up to ${HALL_TOPIC_SLUG_MAX} characters.`,
  slugPreviewLabel: "Address preview",
  slugPermanent: "This address is permanent: it can't be changed after the Hall is created.",
  descriptionHint: `Optional, up to ${HALL_DESCRIPTION_MAX.toLocaleString("en-US")} characters.`,
  nameRequired: "Enter a name.",
  topicLabelRequired: "Enter a topic label.",
  slugRequired: "Enter an address.",
  created: "Hall created.",
  incomplete:
    "The Hall was created, but its ownership needs a repair. Submit the same topic again to finish.",
  auditDegraded: "The audit log couldn't record this change; tell an engineer.",

  // Edit
  edit: "Edit",
  editHeading: "Edit this Hall",
  save: "Save changes",
  saving: "Saving…",
  cancel: "Cancel",
  updated: "Hall updated.",
  nothingChanged: "Nothing changed, so nothing was sent.",
  renameTopicOnly: "Only topic Halls can be renamed.",
  topicOnly: "Only topic Halls have a topic label.",
  notEditable: "This can't be changed for this Hall.",
  gone: "That Hall no longer exists.",

  // Write failures
  fieldRejected: "The server didn't accept this value. Check it and try again.",
  formRejected: "The server didn't accept this. Check the form and try again.",
  fieldNotEditable: "That field can't be changed on this Hall.",
  nothingToSave: "Nothing to save.",
  topicExists: "That topic already has a Hall.",
  findInList: "Find it in the list",
  addressTaken: "That address is already in use.",
  createInProgress: "Someone is creating that Hall right now. Try again in a moment.",
  conflictFallback: "This changed while you were working. The latest list is shown.",
  // A create's 503: the server rolls the Hall back (§4.34), so nothing is left.
  unavailable: "The server couldn't finish this just now, and nothing was changed. Try again.",
  // An edit's 503: the name/description write can land before the topic-label
  // write fails (§4.34), and resending the same body finishes the edit.
  editUnavailable:
    "The server couldn't finish this just now, and part of your change may already be saved. Save changes again to finish it.",
  signIn: "Your session has ended. Sign in again, then try again.",
  toolUnavailable: "This tool isn't available on the server yet.",
  rateLimited: "Too many attempts. Wait a moment and try again.",
  generic: "Couldn't save this. Try again.",
} as const;

/** `data.rule` of a 400 `invalid_value` → the line under the field it names. */
export const HALL_RULE_COPY: Readonly<Record<string, string>> = {
  empty: "This can't be empty.",
  too_long: "This is longer than the server allows. Shorten it and try again.",
  markup: "No HTML or links in this field.",
  format: "Use lowercase letters and digits, with single hyphens between them.",
  no_letter: "Use at least one letter.",
  ends_with_hall: "The address can't end in “hall”.",
  reserved: "That address is reserved. Choose another.",
};

/**
 * Why an edit input is disabled. Display only: the enable state is the
 * server's `editable` flag. Only topic Halls can be renamed or carry a
 * topic label; every other Hall allows its description only.
 */
export function hallDisabledReason(hall: AdminHall, field: HallEditableField): string {
  if (hall.hall_kind !== "topic") {
    if (field === "name") return HALL_COPY.renameTopicOnly;
    if (field === "topic_label") return HALL_COPY.topicOnly;
  }
  return HALL_COPY.notEditable;
}

export type HallWriteError =
  /** A 400 `invalid_value` naming `field`: the caller marks that input (or falls back to a form line). */
  | { kind: "field"; field: string; message: string }
  /** A form-level line. `findInList`: a 409 topic_exists that named the Hall. */
  | { kind: "line"; message: string; findInList: boolean }
  /** 400 `nothing_to_change`: an info line, not a failure. */
  | { kind: "nothing" }
  /** 403: the "Admin access required" panel. */
  | { kind: "denied" }
  /** 404 `bcc_not_found`: the Hall is gone (an edit). */
  | { kind: "gone" };

const line = (message: string, findInList = false): HallWriteError => ({
  kind: "line",
  message,
  findInList,
});

/** Which write failed: a create's 503 left nothing behind, an edit's may be half saved. */
export type HallWriteOp = "create" | "edit";

/** Where a failed create or edit leaves the form, and what it says. Pure; keyed on code + data. */
export function hallWriteError(err: unknown, op: HallWriteOp): HallWriteError {
  if (isAdminDenial(err)) return { kind: "denied" };
  if (isAdminToolUnavailable(err)) return line(HALL_COPY.toolUnavailable);
  if (isCode(err, "bcc_invalid_request")) {
    // `data.reason` first; `invalid_value` (or none) is the per-field case.
    switch (invalidReason(err)) {
      case "not_editable":
        // The row was stale; useUpdateAdminHall refreshes the list.
        return line(HALL_COPY.fieldNotEditable);
      case "unknown_field":
        return line(HALL_COPY.formRejected);
      case "nothing_to_change":
        return { kind: "nothing" };
    }
    const field = invalidField(err);
    if (field === null) return line(HALL_COPY.formRejected);
    const rule = invalidRule(err);
    // Own keys only: a rule named "toString" must not reach Object.prototype.
    // `format` also covers a non-string value in ANY field, but its line
    // describes the address, so it shows only on `topic_slug`.
    const ruleCopy =
      rule !== null && Object.prototype.hasOwnProperty.call(HALL_RULE_COPY, rule)
        ? HALL_RULE_COPY[rule]
        : undefined;
    const message =
      rule === "format" && field !== "topic_slug"
        ? HALL_COPY.fieldRejected
        : (ruleCopy ?? HALL_COPY.fieldRejected);
    return { kind: "field", field, message };
  }
  if (isCode(err, "bcc_conflict")) {
    switch (conflictReason(err)) {
      case "topic_exists":
        return line(HALL_COPY.topicExists, conflictGroupId(err) !== null);
      case "address_taken":
        return line(HALL_COPY.addressTaken);
      case "create_in_progress":
        return line(HALL_COPY.createInProgress);
      default:
        return line(HALL_COPY.conflictFallback);
    }
  }
  if (isAdminIdNotFound(err)) return { kind: "gone" };
  if (isServiceUnavailable(err)) {
    return line(op === "edit" ? HALL_COPY.editUnavailable : HALL_COPY.unavailable);
  }
  if (err instanceof BccApiError && err.status === 401) return line(HALL_COPY.signIn);
  if (isCode(err, "bcc_rate_limited") || (err instanceof BccApiError && err.status === 429)) {
    return line(HALL_COPY.rateLimited);
  }
  return line(HALL_COPY.generic);
}
