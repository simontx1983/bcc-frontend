/**
 * Pages that share a name arrive as one entry (`group=name`), with those
 * pages inside. Anyone can give a page a name that another page has, so an
 * entry says nothing about who owns them, and nothing here may.
 */

import type { Route } from "next";

import type { DirectoryKind, ProjectNameGroup, SearchNameGroup } from "@/lib/api/types";
import { toInternalHref } from "@/lib/internal-route";

/** What a page of each kind is called in search. */
export const PAGE_KIND_WORDS: Readonly<Record<DirectoryKind, { one: string; many: string }>> = {
  validator: { one: "Validator", many: "validators" },
  project: { one: "Project", many: "projects" },
  creator: { one: "NFT Collection", many: "NFT collections" },
};

export const SAME_NAME_NOTE = "The same name doesn't mean the same owner.";

/** The search parameter that holds a name whose pages are shown; one for each. */
export const OPEN_NAME_PARAM = "open";

type NameGroup = SearchNameGroup | ProjectNameGroup;

export function isNameGroup<Row extends object, Group extends NameGroup>(entry: Row | Group): entry is Group {
  return "pages" in entry;
}

const amount = (group: NameGroup): string => `${group.page_count}${group.page_count_is_minimum ? "+" : ""}`;

/** "4 pages with this name"; with a filter on, only that kind was counted. */
export function pagesWithThisName(group: NameGroup, kind: DirectoryKind | null): string {
  return `${amount(group)} ${kind === null ? "pages" : PAGE_KIND_WORDS[kind].many} with this name`;
}

/** What an open name shows: "4 pages", or "4 of 18 pages" when not all came. */
export function pagesShown(group: NameGroup): string {
  const here = group.pages.length;
  return `${here < group.page_count ? `${here} of ` : ""}${amount(group)} pages`;
}

const sameName = (a: string, b: string): boolean => {
  const plain = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return plain(a) === plain(b);
};

/**
 * Where the rest of a long list is: the results for the name itself. Null
 * when every page is here for certain, or when `query` is that name already.
 */
export function restOfName(
  group: NameGroup,
  name: string,
  query: string,
  kind: DirectoryKind | null,
): { label: string; href: Route } | null {
  const allHere = group.page_count <= group.pages.length && !group.page_count_is_minimum;
  if (allHere || sameName(name, query)) return null;
  const params = new URLSearchParams({ q: name });
  if (kind !== null) {
    params.set("tab", "projects");
    params.set("type", kind);
  }
  params.set(OPEN_NAME_PARAM, name);
  return { label: `See all ${amount(group)}`, href: toInternalHref(`/search?${params.toString()}`) };
}

/** Rows of `/search` carry no kind of their own; their address does. */
export function pageKindOf(pageUrl: string): DirectoryKind {
  if (pageUrl.startsWith("/v/")) return "validator";
  return pageUrl.startsWith("/c/") ? "creator" : "project";
}
