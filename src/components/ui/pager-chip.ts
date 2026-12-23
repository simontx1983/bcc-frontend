/**
 * The pager's row and chip classes, shared by PagerNav (buttons, client
 * state) and PagerNavLinks (links, a page per URL) so the two draw one
 * pager. A plain module rather than exports from PagerNav: that is a client
 * component, and a constant imported from it into a server component would
 * arrive as a client reference, not a string.
 */

/** The PREV / PAGE x / y / NEXT row. */
export const PAGER_NAV_CLASS =
  "bcc-mono mt-8 flex items-center justify-between gap-3 text-[11px] tracking-[0.16em] text-bcc-text-secondary";

/**
 * Geometry matches the sanctioned compact chip, not the primary-control
 * size. `bcc-frontend/CLAUDE.md` names this control directly:
 *
 *   "36px is the sanctioned compact exception for established dense
 *    repeated controls — filter chips, tag chips, pager chips
 *    (`min-h-[36px]`, canonically `FilterChipRow`)."
 *
 * These chips carried no `min-h` and `py-1`, which with 11px text lands at
 * 30px — measured at exactly 86x30 on /watching and /messages at 375px.
 * `min-h-[36px]` plus the canonical `py-1.5` brings them onto the house
 * size. `inline-flex items-center` is what makes the min-height center the
 * label rather than just grow the box, same as `ModerationQueue`'s chips.
 *
 * Both chips share one class string on purpose: they must stay the same
 * height as each other, or the row shifts when one becomes unavailable —
 * which is the reason unavailable chips are kept in the layout at all.
 */
export const PAGER_CHIP_CLASS =
  "bcc-mono inline-flex min-h-[36px] items-center border-2 rounded-bcc-md border-bcc-border px-3 py-1.5 transition motion-reduce:transition-none hover:border-bcc-border-strong hover:text-bcc-text";

/** Matches the previous `disabled:opacity-40`, now keyed on availability. */
export const PAGER_CHIP_UNAVAILABLE = " opacity-40";
