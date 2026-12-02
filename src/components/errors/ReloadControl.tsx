"use client";

/**
 * The recovery action on an error boundary, named for what it may
 * actually do. Shared by `ProfileUnavailable` and `RouteError`.
 *
 * It was labelled "Retry", which implied a soft refresh that keeps the
 * page as it is. Measured against a recording API stub with the RSC
 * transport aborted, pressing it produced ONE HARD DOCUMENT LOAD: a
 * `window`-scoped sentinel — same lifetime as React state — was destroyed,
 * while `localStorage` (including `bcc.blog.draft.*`) and `sessionStorage`
 * survived. `router.refresh()` is a soft refresh when the transport is
 * healthy and is NOT one when it is not, and the control cannot tell which
 * it will be before it runs.
 *
 * So it says "reload", and it says what a reload can cost BEFORE it is
 * pressed rather than after. The warning is wired with `aria-describedby`,
 * so it is read as part of the button rather than being a line of text a
 * screen-reader user may never reach.
 *
 * `isBusy` is reported through `aria-busy` rather than by disabling the
 * button: the browser blurs a disabled element, so disabling the button
 * the viewer just pressed would drop focus to `<body>`. The caller keeps
 * the handler inert while a reload runs (`useBoundaryReload`).
 */

import { useId } from "react";

export function ReloadControl({
  onReload,
  isBusy = false,
  testIdPrefix,
}: {
  onReload: () => void;
  isBusy?: boolean;
  /** `profile` gives `profile-reload-warning` / `profile-reload-action`. */
  testIdPrefix: string;
}) {
  const warningId = useId();
  return (
    <div className="mt-1">
      <p
        id={warningId}
        className="bcc-mono mb-3 text-[12px] leading-relaxed text-[var(--bcc-text-secondary)]"
        data-testid={`${testIdPrefix}-reload-warning`}
      >
        Reloading may discard anything you haven&rsquo;t saved on this page.
      </p>
      <button
        type="button"
        onClick={onReload}
        aria-describedby={warningId}
        aria-busy={isBusy || undefined}
        data-testid={`${testIdPrefix}-reload-action`}
        className="bcc-btn bcc-btn-sm bcc-btn-outline"
      >
        Reload this page
      </button>
    </div>
  );
}
