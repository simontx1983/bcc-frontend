/**
 * StepFooter — the one button row every onboarding step ends with: Back on
 * the left, then Skip and the main button on the right.
 *
 * In one row where they fit. Where they don't, the main button takes the
 * full width and the quiet ones share the row under it. That is all in
 * `.bcc-onb-foot` (globals.css): no breakpoint, so a longer label wraps the
 * row by itself. The source order stays Back, Skip, main either way; where
 * the browser supports `reading-flow`, Tab follows the order seen instead.
 *
 * No "use client": the /onboarding server page uses it too.
 */

import type { ReactNode } from "react";

export function StepFooter({
  back,
  skip,
  children,
}: {
  /** The `bcc-onb-link` that goes back, if the step has one. */
  back?: ReactNode;
  /** The `bcc-onb-link` that moves on without doing the step, if any. */
  skip?: ReactNode;
  /** The step's one `bcc-onb-btn`; null while its main button is elsewhere. */
  children: ReactNode;
}) {
  return (
    <footer className="bcc-onb-foot">
      <div className="bcc-onb-foot-quiet">
        {back}
        {skip !== undefined && <div className="bcc-onb-foot-end">{skip}</div>}
      </div>
      {children}
    </footer>
  );
}
