/**
 * Pieces the Halls screen puts inside an OwnerNotice line. Phrasing
 * content only (spans and buttons): the notice's alert line is a `<p>`.
 */

import { HALL_COPY } from "@/components/admin/halls/hall-copy";

/** `audit_degraded: true` on a create or an edit. */
export function AuditDegradedLine() {
  return (
    <span className="mt-1 block font-serif text-bcc-text-error">{HALL_COPY.auditDegraded}</span>
  );
}

/** A 409 `topic_exists` that named the Hall: filter the list to its topic. */
export function FindInListButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[44px] items-center font-serif text-bcc-text underline underline-offset-2 hover:text-bcc-text-secondary"
    >
      {HALL_COPY.findInList}
    </button>
  );
}
