/**
 * FILL_COLUMNS: up to three small cards in the middle column, as wide as
 * there is room for. The columns follow the list's own width: a window rule
 * (`lg:grid-cols-3`) drew 200px cards here, because the sidebars take half
 * the window.
 *
 * One card is as wide as the list, two share it, and of three the first takes
 * a line of its own.
 */
export const FILL_COLUMNS =
  "grid [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))] [&>:first-child:nth-last-child(odd)]:col-span-full";
