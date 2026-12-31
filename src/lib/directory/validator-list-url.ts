/**
 * Explore ▸ Validators' URL: the one place that reads it and writes it. A
 * plain module, so the server page (title, canonical, first list page) and
 * the client component (filters) can't read the same address differently.
 *
 * `kind` is never in the URL: the route fixes it to "validator".
 */

import type { Route } from "next";

import type { DirectoryFilters } from "@/hooks/useDirectory";
import type { DirectorySort, DirectoryTier, ValidatorStatusFilter } from "@/lib/api/types";
import { looksLikeWholeAddress } from "@/lib/directory/whole-address";
import { VALIDATOR_CHAIN_CATALOG, validatorChainLabel } from "@/lib/validators/chain-catalog";

// `self_stake` IS offered here (unlike the shared directory): every row is
// a validator, so the validator-only sort is always meaningful.
const VALID_SORTS = new Set<DirectorySort>(["trust", "newest", "endorsements", "followers", "self_stake"]);
const VALID_STATUSES = new Set<ValidatorStatusFilter>(["active", "jailed", "inactive"]);
const VALID_TIERS = new Set<DirectoryTier>(["elite", "trusted", "neutral", "caution", "risky"]);

/** GET /cards refuses a page past this one. */
const MAX_PAGE = 20;

/**
 * Every query key this list reads (parseValidatorFilters). /explore was its
 * address until 2026-12-18, so a link to /explore carrying any of them is an
 * old validator link: explore/page.tsx forwards it here, whole.
 */
export const VALIDATOR_LIST_KEYS = ["sort", "q", "chain", "status", "tier", "page"] as const;

export const DEFAULT_VALIDATOR_FILTERS: DirectoryFilters = {
  kind: "validator",
  tier: null,
  // goodStandingOnly is part of the shared filter shape but is not exposed
  // on this tab: it stays at its inert default.
  sort: "trust",
  q: "",
  goodStandingOnly: false,
  chain: null,
  status: null,
};

export function parseValidatorFilters(searchParams: Pick<URLSearchParams, "get"> | null): DirectoryFilters {
  if (searchParams === null) {
    return DEFAULT_VALIDATOR_FILTERS;
  }

  const sortRaw = searchParams.get("sort");
  const sort = sortRaw !== null && VALID_SORTS.has(sortRaw as DirectorySort)
    ? (sortRaw as DirectorySort)
    : "trust";

  const q = searchParams.get("q") ?? "";

  const chainRaw = searchParams.get("chain");
  const chain = chainRaw !== null && chainRaw !== "" ? chainRaw : null;

  const statusRaw = searchParams.get("status");
  const status = statusRaw !== null && VALID_STATUSES.has(statusRaw as ValidatorStatusFilter)
    ? (statusRaw as ValidatorStatusFilter)
    : null;

  // Tier is honoured on every Explore tab, so an old
  // /directory?kind=validator&tier=… link keeps its filter after the
  // forward. An unknown value is dropped rather than sent.
  const tierRaw = searchParams.get("tier");
  const tier = tierRaw !== null && VALID_TIERS.has(tierRaw as DirectoryTier)
    ? (tierRaw as DirectoryTier)
    : null;

  // Anything that isn't a page the server has is page 1.
  const pageRaw = searchParams.get("page") ?? "";
  const page = /^[1-9]\d?$/.test(pageRaw) ? Number(pageRaw) : 1;

  return {
    kind: "validator",
    tier,
    sort,
    q,
    goodStandingOnly: false,
    chain,
    status,
    ...(page > 1 && page <= MAX_PAGE ? { startPage: page } : {}),
  };
}

/**
 * The URL of a filter set. `page` is left out for the first page, so each list
 * has one address. A searched text that looks like a whole address is left out
 * too; the page keeps it in its box.
 */
export function validatorListHref(filters: DirectoryFilters, page = 1): Route {
  const params = new URLSearchParams();
  if (filters.sort !== "trust") params.set("sort", filters.sort);
  if (filters.q !== "" && !looksLikeWholeAddress(filters.q)) params.set("q", filters.q);
  if (filters.chain !== null) params.set("chain", filters.chain);
  if (filters.tier !== null) params.set("tier", filters.tier);
  if ((filters.status ?? null) !== null) params.set("status", filters.status as string);
  if (page > 1) params.set("page", String(page));

  const qs = params.toString();
  return (qs === "" ? "/explore/validators" : `/explore/validators?${qs}`) as Route;
}

/**
 * A chain list's name ("Cosmos Hub validators"): its heading, and what its
 * tab title starts with. Null for the list of every validator, and for a
 * chain the catalog doesn't know.
 */
export function validatorChainListName(filters: DirectoryFilters): string | null {
  const label = filters.chain !== null ? validatorChainLabel(filters.chain) : null;
  return label !== null ? `${label} validators` : null;
}

/** The tab title of a list, without the site name. Page 2 and later say so, in the title only. */
export function validatorListTitle(filters: DirectoryFilters): string {
  const chainList = validatorChainListName(filters);
  const page = isPlainValidatorList(filters) ? filters.startPage ?? 1 : 1;
  if (chainList !== null) return page > 1 ? `${chainList} list, page ${page}` : `${chainList} list`;
  return page > 1 ? `Explore validators, page ${page}` : "Explore validators: every chain we cover";
}

/**
 * A round number the catalog's chains are safely above: 3,445 validators on
 * 2026-12-16. Not the list's own total, which also counts pages on none of
 * these chains. Raise it when the chains pass the next hundred.
 */
const VALIDATORS_AT_LEAST = 3400;

/**
 * A list's search description. `total` is how many validators the chain's
 * list has, or null when it wasn't read: the sentence then has no number.
 */
export function validatorListDescription(filters: DirectoryFilters, total: number | null): string {
  const chainList = validatorChainListName(filters);
  if (chainList === null) {
    return `Over ${VALIDATORS_AT_LEAST.toLocaleString("en-US")} validators on ${VALIDATOR_CHAIN_CATALOG.length} chains, from Cosmos Hub to Solana, each with its own page. Filter by chain and status. Trust Scores can’t be bought.`;
  }
  const count = total !== null && total > 1 ? `${total.toLocaleString("en-US")} ` : "";
  return `${count}${chainList}, each with its own page. Filter by status, or sort by trust, vouches or self stake. Trust Scores can’t be bought.`;
}

/**
 * Is this one of the lists search engines should keep: every validator, or
 * one known chain's, in the default order? A search, sort, trust or status
 * view is the same validators again.
 */
export function isPlainValidatorList(filters: DirectoryFilters): boolean {
  return (
    filters.q === "" &&
    filters.sort === "trust" &&
    filters.tier === null &&
    (filters.status ?? null) === null &&
    (filters.chain === null || validatorChainLabel(filters.chain) !== null)
  );
}
