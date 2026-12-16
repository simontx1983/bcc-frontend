/**
 * The pieces a tab panel on `.bcc-panel` shares: its small title, its empty
 * state and its LOAD MORE link. Titled like the Standing and Facts panels
 * on a validator page.
 */

import type { ReactNode } from "react";

export function PanelTitle({ children }: { children: ReactNode }) {
  return (
    <h3
      className="bcc-mono uppercase text-bcc-text-secondary"
      style={{ fontSize: "10px", letterSpacing: "0.2em" }}
    >
      {children}
    </h3>
  );
}

export function PanelEmpty({
  heading,
  hint,
  children,
}: {
  heading: ReactNode;
  hint: ReactNode;
  /** An action under the hint. */
  children?: ReactNode;
}) {
  return (
    <div className="py-8 text-center">
      <h4 className="bcc-stencil text-2xl text-bcc-text">{heading}</h4>
      {hint !== null && <p className="mt-2 font-serif text-bcc-text-secondary">{hint}</p>}
      {children}
    </div>
  );
}

/** A tab's only pagination control: a text link with a 44px tap target. */
export const PANEL_LOAD_MORE =
  "bcc-mono inline-flex min-h-[44px] items-center justify-center px-4 text-[10px] tracking-[0.18em] text-bcc-text-safety hover:underline disabled:opacity-50";
