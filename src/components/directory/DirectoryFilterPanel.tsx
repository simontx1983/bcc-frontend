import type { ReactNode } from "react";

/**
 * The one filter panel of every directory (Explore, Members, Mentors,
 * Communities); each list supplies only the filters it supports. Kept
 * compact, so the results start high on the page: fields in one row (search
 * first, then any dropdowns), chip groups below. The page's main action,
 * such as creating a community, belongs in its header, not here.
 *
 * On a phone it drops the box (no border, fill or padding): the filters sit
 * on the page, as the cards do, and the box's 32px of height and width go
 * to the controls and the results. ChipScrollRow's rows bleed into the
 * page's side gutter there.
 */
export function DirectoryFilterPanel({ children, label = "Directory filters" }: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <section aria-label={label} className="bcc-panel flex flex-col gap-4 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 sm:gap-5 sm:p-5">
      {children}
    </section>
  );
}
