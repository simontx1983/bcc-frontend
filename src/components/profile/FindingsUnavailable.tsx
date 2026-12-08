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
 *
 * While the refresh runs (the transition is pending) the retry shows that
 * it is happening, as ProfileUnavailable's `isBusy` does: `aria-busy` on
 * the wrapper, a polite status line under the button, and further clicks
 * ignored. The button is NOT disabled: the browser blurs a disabled
 * element, which would drop the focus of the viewer who just pressed it.
 * If the read fails again the line clears, so a retry that did happen is
 * never mistaken for a dead button. LoadFailure itself is unchanged.
 */

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { LOAD_FAILURE_TOKENS, LoadFailure } from "@/components/ui/LoadFailure";

export const FINDINGS_UNAVAILABLE_COPY = {
  message: "Couldn't load your findings.",
  checking: "Checking again…",
} as const;

export function FindingsUnavailable() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <div aria-busy={isPending || undefined}>
      <LoadFailure
        message={FINDINGS_UNAVAILABLE_COPY.message}
        onRetry={() => {
          if (isPending) return;
          startTransition(() => router.refresh());
        }}
      />
      {/* Always mounted, so screen readers announce the text when it appears. */}
      <p role="status" className={"text-center text-[12px] " + LOAD_FAILURE_TOKENS.theme.message}>
        {isPending ? FINDINGS_UNAVAILABLE_COPY.checking : ""}
      </p>
    </div>
  );
}
