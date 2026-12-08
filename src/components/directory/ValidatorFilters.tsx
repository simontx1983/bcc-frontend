"use client";

/**
 * ValidatorFilters — filter controls for Explore ▸ Validators (/explore).
 *
 * Sibling to DirectoryFilters, but specialised for the single
 * `kind=validator` slice, so it:
 *   - DROPS the kind chips (the page is implicitly validators-only)
 *   - ALWAYS shows the chain dropdown (no `kind === 'validator'` guard —
 *     every row here is a validator, so the chain JOIN is always valid)
 *   - ADDS validator-only axes the shared directory can't express:
 *       · Status chips (active / jailed / inactive)
 *       · Self-stake in the sort dropdown (bonded self-stake, DESC)
 *   - KEEPS search and the trust chips (TIER_OPTIONS, shared with the
 *     other Explore tabs, so "Elite" reads the same everywhere). Tier
 *     came back with Site Structure A: old /directory?kind=validator&tier=…
 *     links forward here, and Explore filters every tab by tier.
 *
 * Leaner than DirectoryFilters: good-standing and the min-self-stake floor
 * are not on this surface (the underlying `DirectoryFilters` shape still
 * carries those fields — they default to false/null here).
 *
 * Stateless like DirectoryFilters: the parent owns the filter values +
 * URL state, this component just renders controls and fires onChange.
 *
 * Laid out as a bar ABOVE the grid, as Members has it (vibe audit #8,
 * 2026-12-03): a 300px side panel left the grid one 316px card wide at
 * 1440. Fields in one row (search, chain, sort), chip rows in the next.
 * The choices that fit on a chip are chips, so every option is in view
 * and one tap applies it; chain and sort, longer lists, stay dropdowns.
 * On a phone each chip row is one line that scrolls sideways.
 */

import type { ChangeEvent } from "react";

import { TIER_OPTIONS } from "@/components/directory/DirectoryFilters";
import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { ScopedSearchField } from "@/components/search/ScopedSearchField";
import { FilterChipRow } from "@/components/ui/FilterChipRow";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS } from "@/components/ui/filter-kit";
import type {
  DirectorySort,
  ValidatorStatusFilter,
} from "@/lib/api/types";
import { VALIDATOR_CHAIN_CATALOG } from "@/lib/validators/chain-catalog";

import type { DirectoryFilters as Filters } from "@/hooks/useDirectory";

interface Props {
  value: Filters;
  onChange: (next: Filters) => void;
}

export const STATUS_OPTIONS: { value: ValidatorStatusFilter | null; label: string }[] = [
  { value: null,       label: "Any" },
  { value: "active",   label: "Active" },
  { value: "jailed",   label: "Jailed" },
  { value: "inactive", label: "Inactive" },
];

export const SORT_OPTIONS: { value: DirectorySort; label: string }[] = [
  { value: "trust",        label: "Trust" },
  { value: "self_stake",   label: "Self stake" },
  { value: "endorsements", label: "Vouches" },
  { value: "followers",    label: "Watchers" },
  { value: "newest",       label: "Newest" },
];

export function ValidatorFilters({ value, onChange }: Props) {
  const update = (patch: Partial<Filters>) => {
    onChange({ ...value, ...patch });
  };

  return (
    <DirectoryFilterPanel label="Validator filters">
      <div className="flex flex-wrap items-end gap-4">
        {/* Search: scoped to validators (Structure A §9). GET /cards caps q at 100. */}
        <div className="w-full sm:min-w-[16rem] sm:flex-1 md:max-w-md">
          <ScopedSearchField
            label="SEARCH"
            placeholder="Search validators by moniker or @handle…"
            value={value.q}
            onChange={(q) => update({ q })}
            onClear={() => update({ q: "" })}
            maxLength={100}
          />
        </div>

        {/* Chain and sort flex as one group, so when the row wraps they move together and sort is never left alone on a line (#516 review). */}
        <div className="flex w-full gap-4 sm:min-w-[20rem] sm:flex-1">
          {/* Chain dropdown — always shown; every row here is a validator. */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <label
              htmlFor="validators-chain"
              className={FILTER_LABEL_CLASS}
            >
              CHAIN
            </label>
            <select
              id="validators-chain"
              value={value.chain ?? ""}
              onChange={(e: ChangeEvent<HTMLSelectElement>) =>
                update({ chain: e.target.value === "" ? null : e.target.value })
              }
              className={FILTER_SELECT_CLASS}
            >
              <option value="">All chains</option>
              {VALIDATOR_CHAIN_CATALOG.map((opt) => (
                <option key={opt.slug} value={opt.slug}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <label
              htmlFor="validators-sort"
              className={FILTER_LABEL_CLASS}
            >
              SORT BY
            </label>
            <select
              id="validators-sort"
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

      {/* Stacked on a phone, so each row can scroll inside the panel's width; side by side from sm. */}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-x-10">
        {/* Status chips (validator-only) */}
        <FilterChipRow
          label="STATUS"
          options={STATUS_OPTIONS}
          selected={value.status ?? null}
          onSelect={(next) => update({ status: next })}
          scrollOnPhone
        />

        {/* Trust chips — shared with the other Explore tabs */}
        <FilterChipRow
          label="TRUST"
          options={TIER_OPTIONS}
          selected={value.tier}
          onSelect={(next) => update({ tier: next })}
          scrollOnPhone
        />
      </div>
    </DirectoryFilterPanel>
  );
}
