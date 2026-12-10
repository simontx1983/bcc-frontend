"use client";

/**
 * DirectoryFilters — tier / sort / search controls atop the §G1/§G2
 * directory grid on Explore ▸ Projects and Explore ▸ NFT Collections.
 *
 * The kind is fixed by the route (Site Structure A), so there are no
 * kind chips, and no chain dropdown either: the server's chain filter is
 * validator-only, and validators have their own page and filter panel
 * (ValidatorFilters on /explore).
 *
 * Stateless: parent owns the filter values and the `onChange` callback.
 * Drives URL state at the page level so a filter set is shareable +
 * back-button-navigable. The component itself just renders chips +
 * inputs and fires onChange.
 *
 * V1 controls (per §G2 launch checklist):
 *   - Trust chips (elite / trusted / neutral / caution / risky)
 *   - Good-Standing-Only toggle (§G2) — restricts to tier ≥ neutral
 *   - Sort dropdown (trust / newest / vouches / followers)
 *   - Search box (debounced upstream)
 *
 * Deferred (per scope discipline §P): chain filter, self-bonded filter,
 * view toggle. Each requires either a schema change or an additional
 * backend filter that V1 does not yet expose.
 */

import type { ChangeEvent } from "react";

import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { FilterChipRow } from "@/components/ui/FilterChipRow";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS, FILTER_TOGGLE_CLASS } from "@/components/ui/filter-kit";
import type {
  DirectorySort,
  DirectoryTier,
} from "@/lib/api/types";

import { ScopedSearchField } from "@/components/search/ScopedSearchField";
import type { DirectoryFilters as Filters } from "@/hooks/useDirectory";

interface Props {
  value: Filters;
  onChange: (next: Filters) => void;
}

/**
 * An option's own label, for the active-filter chips on the Explore
 * tabs, so a chip never prints a wire slug. The raw value only
 * when no option matches (a value from an old link).
 */
export function filterOptionLabel<V extends string>(
  options: ReadonlyArray<{ value: V | null; label: string }>,
  value: V,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export const TIER_OPTIONS: { value: DirectoryTier | null; label: string }[] = [
  { value: null,      label: "Any" },
  // "Elite" everywhere (Phillip): the filter, its chip and the card's
  // tier chip use one word.
  { value: "elite",   label: "Elite" },
  { value: "trusted", label: "Trusted" },
  { value: "neutral", label: "Neutral" },
  { value: "caution", label: "Caution" },
  // v1.57: filterable for the first time. The rarity slugs had no way to
  // express risky, so the one cohort an operator most needs to review was
  // the one the directory could not surface.
  { value: "risky",   label: "Risky" },
];

export const SORT_OPTIONS: { value: DirectorySort; label: string }[] = [
  { value: "trust",        label: "Trust" },
  { value: "endorsements", label: "Vouches" },
  { value: "followers",    label: "Watchers" },
  { value: "newest",       label: "Newest" },
];

/** GET /cards caps `q` at 100 characters. */
const CARDS_QUERY_MAX = 100;

/** The placeholder names what this search covers (Structure A §9). */
const DIRECTORY_SEARCH_PLACEHOLDER: Record<NonNullable<Filters["kind"]> | "all", string> = {
  all: "Search pages…",
  validator: "Search validators…",
  project: "Search projects…",
  creator: "Search NFT collections…",
};

export function DirectoryFilters({ value, onChange }: Props) {
  const update = (patch: Partial<Filters>) => {
    onChange({ ...value, ...patch });
  };

  return (
    // Fields in one row (search, standing, sort), the trust chips in the
    // next, as on Validators; on a phone the chips are one sideways line.
    <DirectoryFilterPanel>
      <div className="flex flex-wrap items-end gap-4">
        {/* Search: scoped to the kind on screen (Structure A §9). */}
        <div className="w-full sm:min-w-[16rem] sm:flex-1 md:max-w-md">
          <ScopedSearchField
            label="SEARCH"
            placeholder={DIRECTORY_SEARCH_PLACEHOLDER[value.kind ?? "all"]}
            value={value.q}
            onChange={(q) => update({ q })}
            onClear={() => update({ q: "" })}
            maxLength={CARDS_QUERY_MAX}
          />
        </div>

        {/* Standing and sort flex as one group, so when the row wraps they move together (#516 review). */}
        <div className="flex w-full gap-4 sm:min-w-[20rem] sm:flex-1">
          {/* Good-Standing-Only toggle (§G2) */}
          <div className="flex flex-col gap-2">
            <span className={FILTER_LABEL_CLASS}>
              STANDING
            </span>
            <label className={FILTER_TOGGLE_CLASS}>
              <input
                type="checkbox"
                checked={value.goodStandingOnly}
                onChange={(e) => update({ goodStandingOnly: e.target.checked })}
                className="h-3 w-3 accent-[var(--bcc-on-accent)]"
              />
              <span>GOOD STANDING ONLY</span>
            </label>
          </div>

          {/* Sort */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <label
              htmlFor="directory-sort"
              className={FILTER_LABEL_CLASS}
            >
              SORT BY
            </label>
            <select
              id="directory-sort"
              value={value.sort}
              onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                update({ sort: e.target.value as DirectorySort })
              }
              className={FILTER_SELECT_CLASS}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Trust chips */}
      <FilterChipRow
        label="TRUST"
        options={TIER_OPTIONS}
        selected={value.tier}
        onSelect={(next) => update({ tier: next })}
        scrollOnPhone
      />
    </DirectoryFilterPanel>
  );
}

