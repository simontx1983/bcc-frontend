/**
 * StepFooter — the one button row every onboarding step ends with: Back on
 * the left, then Skip and the main button on the right.
 *
 * In one row where they fit. Where they don't, the quiet ones share a row
 * and the main button takes the full width under it. That is all in
 * `.bcc-onb-foot` (globals.css): no breakpoint, so a longer label wraps the
 * row by itself. Either way the order seen is the source order (Back, Skip,
 * main), which is the order Tab takes.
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
