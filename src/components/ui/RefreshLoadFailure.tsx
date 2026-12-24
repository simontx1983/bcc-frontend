"use client";

/**
 * RefreshLoadFailure — LoadFailure for a read the SERVER made: Retry is
 * `router.refresh()`, in a transition, which asks the server again.
 *
 * While the refresh runs the retry shows that it is happening: `aria-busy`
 * on the wrapper, a polite status line under the button, and further clicks
 * ignored. The button is NOT disabled: the browser blurs a disabled
 * element, which would drop the focus of the viewer who just pressed it.
 * If the read fails again the line clears, so a retry that did happen is
 * never mistaken for a dead button.
 *
 * Only for a page that holds no drafts: a refresh can fall back to a full
 * load. The button keeps LoadFailure's default "Retry", like every other
 * load failure (a guard in account-a11y-descriptions.test.tsx keeps it so).
 */

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { LOAD_FAILURE_TOKENS, LoadFailure } from "@/components/ui/LoadFailure";

export const REFRESH_CHECKING_COPY = "Checking again…";

export function RefreshLoadFailure({ message }: { message: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <div aria-busy={isPending || undefined}>
      <LoadFailure
        message={message}
        onRetry={() => {
          if (isPending) return;
          startTransition(() => router.refresh());
        }}
      />
      {/* Always mounted, so screen readers announce the text when it appears. */}
      <p role="status" className={"text-center text-[12px] " + LOAD_FAILURE_TOKENS.theme.message}>
        {isPending ? REFRESH_CHECKING_COPY : ""}
      </p>
    </div>
  );
}
