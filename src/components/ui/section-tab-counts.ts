/**
 * Tab counts for SectionTabs, kept out of the `"use client"` component
 * module on purpose. A server page (Communities) calls this while it
 * renders. An export of a client module is only a client reference on the
 * server, so calling it there throws and the page returns 500. A plain
 * module works from server and client pages alike.
 * `src/app/server-client-boundary.test.ts` holds that rule for every
 * server file.
 */

import type { Route } from "next";

import type { SectionTab } from "@/components/ui/SectionTabs";

/**
 * The tabs with `count` set on the active one, when the page has a count
 * for it (its list's `total`). The other tabs get none: a count there
 * would cost a read per tab.
 */
export function withActiveCount(
  tabs: readonly SectionTab[],
  activeHref: Route,
  count: number | undefined,
): readonly SectionTab[] {
  if (count === undefined) return tabs;
  return tabs.map((tab) => (tab.href === activeHref ? { ...tab, count } : tab));
}
