"use client";

/**
 * FindingsUnavailable — the FINDINGS section when the server could not
 * read the member's findings (`progression.findings_unavailable`, F-539).
 * Never the list and never "no findings": an unread file is not a clean
 * one. The rest of the standing file renders normally either way.
 *
 * Retry is `router.refresh()`, in a transition. Both surfaces that show
 * this (/me/progression and /u/[handle] › Setup › Standing) read the
 * progression from the server-rendered own profile, an authed and
 * uncached read, so a refresh re-requests it. The page holds no drafts,
 * so a refresh that falls back to a full load costs nothing here.
 *
 * The button keeps LoadFailure's default "Retry", like every other load
 * failure (a guard in account-a11y-descriptions.test.tsx keeps it so).
 */

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { LoadFailure } from "@/components/ui/LoadFailure";

export const FINDINGS_UNAVAILABLE_COPY = {
  message: "Couldn't load your findings.",
} as const;

export function FindingsUnavailable() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  return (
    <LoadFailure
      message={FINDINGS_UNAVAILABLE_COPY.message}
      onRetry={() => startTransition(() => router.refresh())}
    />
  );
}
