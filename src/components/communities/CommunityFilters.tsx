/**
 * The filter panel of a group list (/communities and Explore's group tabs):
 * a name search and the chain, in one row, on a phone too (the chain select
 * narrows to 10rem there), so the results start on the first screen. They're
 * a GET form (next/form, which navigates on the client, so focus stays put;
 * without JavaScript it's a plain GET form) to the list's own path, with a
 * hidden input that keeps the My communities scope:
 * - the search submits on Enter or the magnifier inside the field;
 * - the chain applies on change (AutoSubmitSelect: ArrowDown through the
 *   chains doesn't reload the page, WCAG 3.2.2).
 *
 * CLEAR FILTERS shows only while a filter is set. Following it removes it,
 * so it moves focus to the search field first (FocusOnClickLink); otherwise
 * focus fell to <body>.
 *
 * GroupListSearch renders it, and takes over sending the form and CLEAR
 * FILTERS for a search that stays out of the URL.
 */

import Form from "next/form";
import { Search } from "lucide-react";
import type { FormEvent } from "react";

import { GROUP_SEARCH_MAX_LENGTH, groupListHref, groupListKeys, type GroupListPath } from "@/components/communities/group-list-url";
import { DirectoryFilterPanel } from "@/components/directory/DirectoryFilterPanel";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { AutoSubmitSelect } from "@/components/ui/AutoSubmitSelect";
import { FILTER_LABEL_CLASS, FILTER_SELECT_CLASS, FILTER_SEARCH_INPUT_CLASS } from "@/components/ui/filter-kit";
import { FocusOnClickLink } from "@/components/ui/FocusOnClickLink";
import { SyncedInput } from "@/components/ui/SyncedInput";
import { COMMUNITY_CHAIN_CATALOG, communityChainLabel, type CommunityChainOption } from "@/lib/communities/chain-catalog";

/** The chain select's id and the search field's id (where CLEAR FILTERS leaves focus). */
const CHAIN_SELECT_ID = "communities-chain";
const SEARCH_INPUT_ID = "communities-search";

export function CommunityFilters({
  path,
  chain,
  q,
  mineOnly = false,
  chains = COMMUNITY_CHAIN_CATALOG,
  onSubmit,
  onClear,
}: {
  /** The list's own path: the form's action and CLEAR FILTERS' target. */
  path: GroupListPath;
  chain: string | null;
  q: string;
  /** Communities' My communities scope, kept through the form and CLEAR. */
  mineOnly?: boolean;
  /** The chains to choose from, when they aren't the catalog's (Chain Halls). */
  chains?: readonly CommunityChainOption[];
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /** CLEAR FILTERS was followed. */
  onClear?: () => void;
}) {
  const filtered = q !== "" || chain !== null;
  // The list's own field names: Chain Halls' differ (group-list-url.ts).
  const keys = groupListKeys(path);

  return (
    <DirectoryFilterPanel label="Community filters">
      <Form action={path} {...(onSubmit !== undefined ? { onSubmit } : {})} className="flex items-end gap-2 sm:gap-4">
        {mineOnly && <input type="hidden" name="mine" value="1" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label htmlFor={SEARCH_INPUT_ID} className={FILTER_LABEL_CLASS}>SEARCH</label>
          <div className="relative">
            {/* Not re-keyed by q: replacing the field would drop the focus a
                search (Enter) or CLEAR FILTERS leaves on it. */}
            <SyncedInput id={SEARCH_INPUT_ID} name={keys.q} type="search" defaultValue={q}
              maxLength={GROUP_SEARCH_MAX_LENGTH} placeholder="By name…" autoComplete="off"
              className={FILTER_SEARCH_INPUT_CLASS} />
            {/* The field's right 44px is kept clear for this (pr-11). */}
            <button
              type="submit"
              aria-label="Search"
              className="absolute inset-y-0 right-0 inline-flex h-11 w-11 items-center justify-center text-bcc-text-secondary hover:text-bcc-text"
            >
              <Search size={18} aria-hidden strokeWidth={1.8} />
            </button>
          </div>
        </div>
        <div className="flex w-40 shrink-0 flex-col gap-2 sm:w-56">
          {/* 16px text: anything smaller zooms the page on focus in iOS
              Safari. A <select> draws no ::before, so it takes a real 44px
              box (F-317 M-gr3). */}
          <label htmlFor={CHAIN_SELECT_ID} className={FILTER_LABEL_CLASS}>CHAIN</label>
          <AutoSubmitSelect id={CHAIN_SELECT_ID} name={keys.chain} defaultValue={chain ?? ""}
            className={FILTER_SELECT_CLASS}>
            <option value="">All chains</option>
            {/* A Hall link's chain can be one the dropdown doesn't offer
                (a Hall exists for every indexed chain): named when a chain
                list knows it. */}
            {chain !== null && !chains.some((option) => option.slug === chain) && (
              <option value={chain}>{communityChainLabel(chain) ?? "Unknown chain"}</option>
            )}
            {chains.map((opt) => (
              <option key={opt.slug} value={opt.slug}>{opt.label}</option>
            ))}
          </AutoSubmitSelect>
        </div>
      </Form>

      {filtered && (
        <div className="flex sm:justify-end">
          <FocusOnClickLink
            href={groupListHref(path, { mine: mineOnly })}
            focusId={SEARCH_INPUT_ID}
            {...(onClear !== undefined ? { onFollow: onClear } : {})}
            // A quiet text link, not a chip: it isn't one of the choices.
            // 36px tall like the chips, with a 44px tap area.
            className={`${HIT_AREA_44} bcc-mono inline-flex min-h-[36px] shrink-0 items-center text-[10px] tracking-[0.18em] text-bcc-text-secondary underline underline-offset-4 hover:text-bcc-text`}
          >
            CLEAR FILTERS
          </FocusOnClickLink>
        </div>
      )}
    </DirectoryFilterPanel>
  );
}
