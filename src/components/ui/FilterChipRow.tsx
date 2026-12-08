"use client";

/**
 * FilterChipRow — labelled row of single-select chips.
 *
 * Generic over the value type so each consumer can keep its own
 * union (DirectoryKind, DirectoryTier, ContentReportReason, …)
 * without `as` casts at the call site. The `null` value is the
 * conventional "no filter / all" sentinel; consumers don't have to
 * use it but the type permits it.
 *
 * Extracted from DirectoryFilters.tsx + duplicated FilterChip
 * implementations in app/directory/page.tsx and app/members/page.tsx.
 * §11 duplicate scan flagged the chip primitive as repeated three
 * times — this is the canonical home. Its classes live in the plain
 * `filter-kit` module (with the kit's select, label and toggle), so server
 * pages can use them too.
 *
 * Each chip is 36px, the house compact size, with a 44px tap area
 * (HIT_AREA_44). Wrapped rows are 8px apart, so two rows' areas meet but
 * never overlap; ChipScrollRow's padding leaves room for them on a phone.
 */

import { useId } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { FILTER_LABEL_CLASS, filterChipClass } from "@/components/ui/filter-kit";

/** Re-exported for the callers that import it from here. */
export { filterChipClass };

interface FilterChipOption<T extends string | null> {
  value: T;
  label: string;
}

interface FilterChipRowProps<T extends string | null> {
  label: string;
  options: FilterChipOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  /**
   * One sideways-scrolling line on a phone instead of wrapping (ChipScrollRow),
   * for a directory's filter panel. Off by default: the admin and search
   * rows keep wrapping.
   */
  scrollOnPhone?: boolean;
}

export function FilterChipRow<T extends string | null>({
  label,
  options,
  selected,
  onSelect,
  scrollOnPhone = false,
}: FilterChipRowProps<T>) {
  const labelId = useId();
  const chips = options.map((opt) => {
    const isActive = opt.value === selected;
    return (
      <button
        key={String(opt.value)}
        type="button"
        onClick={() => onSelect(opt.value)}
        aria-pressed={isActive}
        className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(isActive)}`}
      >
        {opt.label.toUpperCase()}
      </button>
    );
  });
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span id={labelId} className={FILTER_LABEL_CLASS}>
        {label}
      </span>
      {scrollOnPhone ? (
        <ChipScrollRow selected={String(selected)} labelledBy={labelId}>
          {chips}
        </ChipScrollRow>
      ) : (
        <div className="flex flex-wrap gap-2">{chips}</div>
      )}
    </div>
  );
}
