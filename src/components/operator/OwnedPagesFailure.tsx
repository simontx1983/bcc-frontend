"use client";

/**
 * OwnedPagesFailure — /me/validator-pages could not read the owner's pages.
 *
 * The read happens in the server render, so trying again means running that
 * render again: `useBoundaryRetry`, which also takes one press per failure.
 * `failure` is a new object with every server render, and that is what lets
 * a second attempt through after a first one that failed too.
 *
 * That hook's refresh can turn into a full page load. The control still reads
 * "Retry", without `ReloadControl`'s warning about unsaved work: with no rows
 * the page doesn't show the description editor, so there is nothing to lose.
 */

import { LoadFailure } from "@/components/ui/LoadFailure";
import { useBoundaryRetry } from "@/hooks/useBoundaryRetry";

const nothingToReset = () => {};

export function OwnedPagesFailure({ failure }: { failure: { message: string; canRetry: boolean } }) {
  const { retry, isRetrying } = useBoundaryRetry(failure, nothingToReset);
  return (
    <div className="border border-dashed border-bcc-border px-5" aria-busy={isRetrying || undefined}>
      <LoadFailure message={failure.message} {...(failure.canRetry ? { onRetry: retry } : {})} />
    </div>
  );
}
