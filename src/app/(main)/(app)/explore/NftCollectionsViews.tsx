/**
 * Explore ▸ NFT Collections' two views, under the Explore tabs: the
 * collections (/explore/creators, unchanged) and their holder groups
 * (/explore/creators/groups). Each is its own route, so these are links,
 * as the Explore tabs are; the one on screen carries `aria-current`.
 *
 * Drawn as the filter chips are (36px, with a 44px tap area): the same
 * row the Communities type chips used, which these two views came from.
 * No hooks and no "use client": the Collections view (a client page) and
 * the Groups view (a server page) both render it.
 */

import type { Route } from "next";
import Link from "next/link";

import { NFT_COLLECTIONS_VIEWS } from "@/components/communities/explore-group-lists";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ChipScrollRow } from "@/components/ui/ChipScrollRow";
import { FILTER_LABEL_CLASS, filterChipClass } from "@/components/ui/filter-kit";

const LABEL_ID = "nft-collections-view";

export function NftCollectionsViews({ current }: { current: Route }) {
  return (
    <nav aria-label="NFT Collections views" className="mx-auto mt-4 flex max-w-[1560px] flex-col gap-2 px-4 sm:px-7">
      <span id={LABEL_ID} className={FILTER_LABEL_CLASS}>VIEW</span>
      <ChipScrollRow selected={current} labelledBy={LABEL_ID}>
        {NFT_COLLECTIONS_VIEWS.map((view) => {
          const active = view.href === current;
          return (
            <Link
              key={view.href}
              href={view.href}
              aria-current={active ? "page" : undefined}
              className={`${HIT_AREA_44} inline-flex min-h-[36px] items-center ${filterChipClass(active)}`}
            >
              {view.label.toUpperCase()}
            </Link>
          );
        })}
      </ChipScrollRow>
    </nav>
  );
}
