"use client";

/**
 * PostOrArticle — "Post | Article" at the top of the opened composer. "Post"
 * is where you are, so it is text and not a control; "Article" is a button
 * that leaves for the article editor on the member's profile, taking along
 * what was written (useMoveToArticle). Not a tab strip: a tab would promise a
 * panel right here.
 *
 * Only where an article can go: never in a community, a Hall or on a
 * validator page.
 */

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import type { MoveToArticle } from "@/components/composer/useMoveToArticle";
import { filterChipClass } from "@/components/ui/filter-kit";

export function PostOrArticle({ move, disabled }: { move: MoveToArticle; disabled: boolean }) {
  return (
    <div role="group" aria-label="What to write" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      <span aria-current="true" className={filterChipClass(true)}>
        POST
      </span>
      <button
        type="button"
        onClick={move.start}
        // Not disabled while it moves: it holds the focus, and a second press does nothing.
        disabled={disabled || !move.ready}
        aria-busy={move.moving}
        className={`${filterChipClass(false)} ${HIT_AREA_44} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {move.moving ? "MOVING…" : "ARTICLE"}
        {!move.moving && <span className="sr-only">: opens the article editor</span>}
      </button>
    </div>
  );
}
