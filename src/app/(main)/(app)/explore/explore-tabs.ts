import type { SectionTab } from "@/components/ui/SectionTabs";

/**
 * Explore's section header (Site Structure A §10): the menu word as the
 * title, the same on all three tabs. One chain's validators are headed by
 * the chain instead (validatorChainListName). Collection pages keep the `creator`
 * wire kind and route; their display label also matches header search.
 */
export const EXPLORE_SECTION = {
  eyebrow: "EXPLORE · PAGES",
  title: "Explore",
  lede: "Research validators, projects and NFT collections, and find their communities.",
} as const;

/**
 * Explore's tabs: one per page kind, each its own route (Site Structure A).
 * Validators is the section's front door, so it owns the bare /explore.
 * No counts yet: /cards sends no `total` (a backend row).
 */
export const EXPLORE_TABS: readonly SectionTab[] = [
  { label: "Validators", href: "/explore" },
  { label: "Projects", href: "/explore/projects" },
  { label: "NFT Collections", href: "/explore/creators" },
];
