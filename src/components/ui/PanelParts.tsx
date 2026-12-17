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
  headingAs: Heading = "h4",
}: {
  heading: ReactNode;
  /** `h2` where nothing above it on the page has a heading level. */
  headingAs?: "h2" | "h4";
  hint: ReactNode;
  /** An action under the hint. */
  children?: ReactNode;
}) {
  return (
    <div className="py-8 text-center">
      <Heading className="bcc-stencil text-2xl text-bcc-text">{heading}</Heading>
      {hint !== null && <p className="mt-2 font-serif text-bcc-text-secondary">{hint}</p>}
      {children}
    </div>
  );
}

/** A tab's only pagination control: a text link with a 44px tap target. */
export const PANEL_LOAD_MORE =
  "bcc-mono inline-flex min-h-[44px] items-center justify-center px-4 text-[10px] tracking-[0.18em] text-bcc-text-safety hover:underline disabled:opacity-50";
