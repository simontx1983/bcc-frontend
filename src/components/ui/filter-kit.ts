/**
 * The filter kit: one look for every directory filter control (vibe audit
 * #9, 2026-12-03). Explore, Communities and Halls used cream "cardstock"
 * selects and pills inside dark panels, an ink-black selected pill on
 * Communities against a cyan one on Explore, and an APPLY button. They now
 * all take these classes, on the theme's input and chip tokens.
 *
 * A plain module (no "use client"), so server pages (/communities,
 * HallsTabPanel) can call these too. A function exported from a
 * "use client" module can't be called on the server (UI audit B-01).
 */

/**
 * The one single-select chip look (doctrine §5.9: selected = accent fill
 * with on-accent text; pair it with `aria-pressed`, or `aria-current` on a
 * link). Shared by every chip group, including ones with no visible label
 * of their own or a larger tap target (a Hall's MAIN | RANKED channel adds
 * HIT_AREA_44, F-317 M-gr3). The caller adds the height / tap-target class.
 */
export function filterChipClass(active: boolean): string {
  return (
    "bcc-mono rounded-full px-3 py-1.5 text-[10px] tracking-[0.18em] transition " +
    (active
      ? "bg-bcc-accent text-bcc-on-accent"
      : "bg-bcc-surface-hover text-bcc-text ring-1 ring-bcc-border hover:bg-bcc-surface-active")
  );
}

/** A filter control's label: mono, small, secondary text. */
export const FILTER_LABEL_CLASS = "bcc-mono text-[10px] tracking-[0.2em] text-bcc-text-secondary";

/**
 * A filter <select>: the theme's input tokens (as the search field's "app"
 * tone), a 44px box, and 16px text so iOS Safari doesn't zoom into it
 * (F-317). The global focus ring shows; nothing suppresses it.
 */
export const FILTER_SELECT_CLASS =
  "bcc-mono min-h-[44px] w-full rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 text-base text-bcc-text focus:border-bcc-accent";

/** Search inputs share geometry whether controlled or submitted by a GET form. */
export const FILTER_SEARCH_INPUT_CLASS =
  "bcc-mono min-h-[44px] w-full rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg py-2 pl-3 pr-11 text-base text-bcc-text outline-none placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent [&::-webkit-search-cancel-button]:appearance-none";

/**
 * A checkbox filter in the chip look: a <label> around an
 * <input type="checkbox">, accent-filled while checked, like a selected chip.
 */
export const FILTER_TOGGLE_CLASS =
  "bcc-mono inline-flex min-h-[44px] cursor-pointer items-center gap-2 self-start rounded-full px-3 text-[10px] tracking-[0.18em] transition " +
  "bg-bcc-surface-hover text-bcc-text ring-1 ring-bcc-border hover:bg-bcc-surface-active " +
  "has-[:checked]:bg-bcc-accent has-[:checked]:text-bcc-on-accent has-[:checked]:ring-0";
