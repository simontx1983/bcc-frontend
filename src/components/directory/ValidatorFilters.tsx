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
 *       · Status dropdown (active / jailed / inactive)
 *       · Self-stake in the sort dropdown (bonded self-stake, DESC)
 *   - KEEPS search and trust options (TIER_OPTIONS, shared with the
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
 * 1440. Search comes first; the relevant dropdowns wrap below it.
 */

import type { ChangeEvent } from "react";

import { TIER_OPTIONS } from "@/components/directory/DirectoryFilters";
import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { ScopedSearchField } from "@/components/search/ScopedSearchField";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS } from "@/components/ui/filter-kit";
import type {
  DirectorySort,
  DirectoryTier,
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
      {/* Search: scoped to validators (Structure A §9). GET /cards caps q at 100. */}
      <div className="w-full">
        <ScopedSearchField
          label="SEARCH"
          placeholder="Search validators by moniker or @handle…"
          value={value.q}
          onChange={(q) => update({ q })}
          onClear={() => update({ q: "" })}
          maxLength={100}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Chain dropdown — always shown; every row here is a validator. */}
        <div className="flex min-w-0 flex-col gap-2">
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

        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="validators-status" className={FILTER_LABEL_CLASS}>
            STATUS
          </label>
          <select
            id="validators-status"
            value={value.status ?? ""}
            onChange={(e: ChangeEvent<HTMLSelectElement>) =>
              update({ status: e.target.value === "" ? null : e.target.value as ValidatorStatusFilter })
            }
            className={FILTER_SELECT_CLASS}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value ?? "all"} value={opt.value ?? ""}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Sort */}
        <div className="flex min-w-0 flex-col gap-2">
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

        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="validators-trust" className={FILTER_LABEL_CLASS}>
            TRUST
          </label>
          <select
            id="validators-trust"
            value={value.tier ?? ""}
            onChange={(e: ChangeEvent<HTMLSelectElement>) =>
              update({ tier: e.target.value === "" ? null : e.target.value as DirectoryTier })
            }
            className={FILTER_SELECT_CLASS}
          >
            {TIER_OPTIONS.map((opt) => (
              <option key={opt.value ?? "all"} value={opt.value ?? ""}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </DirectoryFilterPanel>
  );
}
