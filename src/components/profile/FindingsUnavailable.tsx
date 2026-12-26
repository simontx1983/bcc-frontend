"use client";

/**
 * FindingsUnavailable — the FINDINGS section when the server could not
 * read the member's findings (`progression.findings_unavailable`, F-539).
 * Never the list and never "no findings": an unread file is not a clean
 * one. The rest of the standing file renders normally either way.
 *
 * Retry asks the server again (RefreshLoadFailure). Both surfaces that show
 * this (/me/progression and /u/[handle] › Setup › Standing) read the
 * progression from the server-rendered own profile, an authed and uncached
 * read, so a refresh re-requests it. The page holds no drafts.
 */

import { REFRESH_CHECKING_COPY, RefreshLoadFailure } from "@/components/ui/RefreshLoadFailure";

export const FINDINGS_UNAVAILABLE_COPY = {
  message: "Couldn't load your findings.",
  checking: REFRESH_CHECKING_COPY,
} as const;

export function FindingsUnavailable() {
  return <RefreshLoadFailure message={FINDINGS_UNAVAILABLE_COPY.message} />;
}
