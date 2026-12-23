import type { SectionTab } from "@/components/ui/SectionTabs";

/**
 * Explore's section header (Site Structure A §10): the menu word as the
 * title, the same on every tab. One chain's validators are headed by the
 * chain instead (validatorChainListName). Collection pages keep the `creator`
 * wire kind and route; their display label also matches header search.
 */
export const EXPLORE_SECTION = {
  eyebrow: "EXPLORE · PAGES",
  title: "Explore",
  lede: "Research validators, projects and NFT collections, and find their communities.",
} as const;

/**
 * Explore's tabs, each its own route (Site Structure A). Explore holds the
 * pages and every group BCC creates (the owner, 2026-12-18), in his order:
 * Chain Halls is the front door, so it owns the bare /explore; Validators
 * moved to /explore/validators. NFT Collections has two views, Collections
 * and Groups (explore-group-lists.ts). No counts yet: /cards sends no
 * `total` (a backend row).
 */
export const EXPLORE_TABS: readonly SectionTab[] = [
  { label: "Chain Halls", href: "/explore" },
  { label: "Validators", href: "/explore/validators" },
  { label: "Validators Communities", href: "/explore/validator-communities" },
  { label: "Projects", href: "/explore/projects" },
  { label: "NFT Collections", href: "/explore/creators" },
];
