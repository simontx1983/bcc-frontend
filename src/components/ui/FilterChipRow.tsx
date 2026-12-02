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
 * times — this is the canonical home.
 */

interface FilterChipOption<T extends string | null> {
  value: T;
  label: string;
}

interface FilterChipRowProps<T extends string | null> {
  label: string;
  options: FilterChipOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
}

export function FilterChipRow<T extends string | null>({
  label,
  options,
  selected,
  onSelect,
}: FilterChipRowProps<T>) {
  return (
    <div className="flex flex-col gap-2">
      <span className="bcc-mono text-[10px] tracking-[0.2em] text-bcc-text-secondary">
        {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isActive = opt.value === selected;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onSelect(opt.value)}
              aria-pressed={isActive}
              className={`min-h-[36px] ${filterChipClass(isActive)}`}
            >
              {opt.label.toUpperCase()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The one single-select chip look (doctrine §5.9: selected = accent fill
 * with on-accent text; pair it with `aria-pressed`). Shared by every chip
 * group, including ones with no visible label of their own or a larger tap
 * target (a Hall's MAIN | RANKED channel adds HIT_AREA_44, F-317 M-gr3).
 * The caller adds the height / tap-target class.
 */
export function filterChipClass(active: boolean): string {
  return (
    "bcc-mono rounded-sm px-3 py-1.5 text-[10px] tracking-[0.18em] transition " +
    (active
      ? "bg-bcc-accent text-bcc-on-accent"
      : "bg-bcc-surface-hover text-bcc-text ring-1 ring-bcc-border hover:bg-bcc-surface-active")
  );
}
