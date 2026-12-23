import type { Route } from "next";

/**
 * Explore ▸ Chain Halls, the home of the Halls list: Explore's first tab,
 * and what /explore opens on (the owner, 2026-12-18). The one place this
 * URL is spelled; /halls forwards here (src/lib/route-moves.ts), and so does
 * an old /communities?tab=halls link (the Communities page redirects it).
 * Its filtered and later pages: groupListHref("/explore", …). Plain module,
 * so client components can import it without pulling in the
 * server-rendered HallsTabPanel.
 */
export const HALLS_TAB_HREF = "/explore" as Route;
