/**
 * The pieces a tab panel on `.bcc-panel` shares: its small title, its empty
 * state and its LOAD MORE link. Titled like the Standing and Facts panels
 * on a validator page.
 */

import type { ReactNode } from "react";

import { BUTTON_ROLE } from "@/components/ui/button-roles";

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

/**
 * The one box for an empty, signed-out, locked or failed state that stands
 * on its own on a dark or light page: the theme panel (16px corners, the
 * panel's border and surface), centred, with an eyebrow, a stencil heading,
 * a serif hint and, under them, the actions. It replaces the cream
 * `.bcc-paper` sheets and the half-dozen hand-rolled boxes that did this job
 * with different corners, padding and alignment.
 *
 * Actions are the role buttons (`STATE_ACTION`), never a one-off border.
 */
export function StateBox({
  eyebrow,
  heading,
  hint,
  headingAs: Heading = "h2",
  children,
}: {
  eyebrow?: ReactNode;
  heading: ReactNode;
  hint?: ReactNode;
  /** `h2` by default; `h3` where an `h2` already sits above it. */
  headingAs?: "h2" | "h3";
  /** The actions, under the hint. */
  children?: ReactNode;
}) {
  return (
    <div className="bcc-panel mx-auto w-full max-w-2xl p-6 text-center sm:p-8">
      {eyebrow !== undefined && (
        <p className="bcc-mono mb-2 text-[10px] tracking-[0.2em] text-bcc-text-safety">{eyebrow}</p>
      )}
      <Heading className="bcc-stencil text-3xl text-bcc-text">{heading}</Heading>
      {hint !== undefined && (
        <p className="mt-3 font-serif italic leading-relaxed text-bcc-text-secondary">{hint}</p>
      )}
      {children !== undefined && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>
      )}
    </div>
  );
}

/** A StateBox's actions: the role buttons, side by side. */
export const STATE_ACTION = {
  primary: BUTTON_ROLE.primary,
  secondary: BUTTON_ROLE.secondary,
} as const;

/** A tab's only pagination control: a text link with a 44px tap target. */
export const PANEL_LOAD_MORE =
  "bcc-mono inline-flex min-h-[44px] items-center justify-center px-4 text-[10px] tracking-[0.18em] text-bcc-text-safety hover:underline disabled:opacity-50";
