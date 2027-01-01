"use client";

/**
 * While the operator has "Pages you run" off, an announcement's card is in no
 * feed (contract §4.32.8). Said where they write, because it costs reach.
 * Only when the switch was read and is off: a wrong "off" would be worse
 * than no line.
 *
 * Mount for an operator only: both parts read the member's own settings.
 */

import Link from "next/link";
import type { Route } from "next";
import { useSession } from "next-auth/react";

import { useProfilePrefs } from "@/hooks/useProfilePrefs";
import { isSectionPrefShown } from "@/lib/profile/profile-sections";

function usePagesYouRunIsOff(): boolean {
  const { data } = useProfilePrefs();
  return data !== undefined && !isSectionPrefShown(data, "show_operator_on_profile");
}

/** The line under the box an announcement is written in. */
export function PagesYouRunOffNote() {
  const off = usePagesYouRunIsOff();
  const handle = useSession().data?.user?.handle ?? "";
  if (!off) return null;
  return (
    <p className="text-bcc-text-secondary" style={{ fontSize: "13px" }} data-testid="pages-you-run-off">
      “Pages you run” is off in your profile, so this shows on the page only, not in feeds or on
      your profile.
      {handle !== "" && (
        <>
          {" "}
          <Link
            href={`/u/${encodeURIComponent(handle)}/about/edit` as Route}
            // A new tab: what they have typed stays in this one.
            target="_blank"
            rel="noopener noreferrer"
            className="text-bcc-accent-text underline underline-offset-2"
          >
            Change it
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
        </>
      )}
    </p>
  );
}

/** The hint in an empty list. */
export function FirstAnnouncementHint() {
  return usePagesYouRunIsOff()
    ? "Post your first announcement. It appears here."
    : "Post your first announcement — it appears here and once in the feed.";
}
