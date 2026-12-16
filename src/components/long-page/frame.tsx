/**
 * The frame and the shared looks of the public reading pages: the guides,
 * for validators, who we are and the legal pages. Explore's edges, a top
 * strip, and panels; only running text stops at a readable line length on a
 * very wide screen. No hooks, no state.
 */

import { RouteRail } from "@/components/layout/RouteRail";

export const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";
/** A link inside a sentence: no minimum height, so it sits on the line. */
export const TEXT_LINK_CLASS = "font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";
export const BODY_CLASS = "text-base leading-relaxed text-bcc-text-secondary";
export const PANEL_CLASS = "bcc-panel mt-6 p-5 max-[359px]:p-4 sm:p-6";
/** Keeps a line of text readable when the panel is much wider than it. */
export const MEASURE_CLASS = "max-w-3xl";
/**
 * A linked-to heading stops below the fixed header, not under it. Between
 * 768px and 1279px the menu narrows after the page loads and the text moves
 * up by about a line, so there is more room there.
 */
export const ANCHOR_CLASS =
  "scroll-mt-[calc(var(--bcc-header-h)+1rem)] md:max-xl:scroll-mt-[calc(var(--bcc-header-h)+3rem)]";
export const HEADING_CLASS = `${ANCHOR_CLASS} bcc-stencil text-2xl text-bcc-text sm:text-3xl`;
/** A heading one step down: a question, a step, a name. */
export const SUBHEADING_CLASS = `${ANCHOR_CLASS} bcc-stencil text-xl text-bcc-text sm:text-2xl`;
/** The small line over a heading. */
export const EYEBROW_CLASS = "bcc-mono text-[11px] uppercase tracking-[0.16em] text-bcc-text-secondary";
/** The page's one h1; its size is set by `PAGE_HEADING_STYLE`. */
export const PAGE_HEADING_CLASS = "bcc-stencil mt-2 leading-[0.95] text-bcc-text";
export const PAGE_HEADING_STYLE = { fontSize: "clamp(2rem, 4.5vw, 3.25rem)" } as const;
/** The content column under the top strip. */
export const CONTAINER_CLASS = "mx-auto max-w-[1560px] break-words px-4 sm:px-7";

/**
 * `kicker` follows RouteRail's rules. `bcc-page-wide` makes the page as wide
 * as Explore; without it the app shell holds it to a narrow column.
 */
export function PageFrame({ kicker, label = "", children }: { kicker: string; label?: string; children: React.ReactNode }) {
  return (
    <div className="bcc-page-wide pb-16">
      <RouteRail kicker={kicker} label={label} />
      {children}
    </div>
  );
}
