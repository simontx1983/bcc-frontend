/**
 * The three reasons for a report that staff look at first, with their words:
 * the same in both report windows (a post, comment or announcement; a member)
 * and in the moderation queue. They stand first in the windows, so that on a
 * phone nobody has to scroll for them.
 *
 * A server without bcc-trust #1318 refuses them (400), and no answer says
 * which reasons a server takes: this goes live after that one.
 */

import type { StaffFirstReportReason } from "@/lib/api/types";

export const STAFF_FIRST_REASONS: ReadonlyArray<{
  code: StaffFirstReportReason;
  label: string;
  blurb: string;
}> = [
  { code: "child_abuse",      label: "Child abuse material", blurb: "Don't copy or share it. Our team is told at once." },
  { code: "intimate_picture", label: "Intimate picture",     blurb: "Posted without the person's consent." },
  { code: "under_18",         label: "May be under 18",      blurb: "Members have to be 18 or older." },
];
