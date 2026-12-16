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
import { validatorChainLabel } from "@/lib/validators/chain-catalog";

// `self_stake` IS offered here (unlike the shared directory): every row is
// a validator, so the validator-only sort is always meaningful.
const VALID_SORTS = new Set<DirectorySort>(["trust", "newest", "endorsements", "followers", "self_stake"]);
const VALID_STATUSES = new Set<ValidatorStatusFilter>(["active", "jailed", "inactive"]);
const VALID_TIERS = new Set<DirectoryTier>(["elite", "trusted", "neutral", "caution", "risky"]);

/** GET /cards refuses a page past this one. */
const MAX_PAGE = 20;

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

/** The URL of a filter set. `page` is left out for the first page, so each list has one address. */
export function validatorListHref(filters: DirectoryFilters, page = 1): Route {
  const params = new URLSearchParams();
  if (filters.sort !== "trust") params.set("sort", filters.sort);
  if (filters.q !== "") params.set("q", filters.q);
  if (filters.chain !== null) params.set("chain", filters.chain);
  if (filters.tier !== null) params.set("tier", filters.tier);
  if ((filters.status ?? null) !== null) params.set("status", filters.status as string);
  if (page > 1) params.set("page", String(page));

  const qs = params.toString();
  return (qs === "" ? "/explore" : `/explore?${qs}`) as Route;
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
  const title = validatorChainListName(filters) ?? "Explore validators";
  const page = isPlainValidatorList(filters) ? filters.startPage ?? 1 : 1;
  return page > 1 ? `${title}, page ${page}` : title;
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
