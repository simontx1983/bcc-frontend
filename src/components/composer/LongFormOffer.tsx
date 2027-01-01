"use client";

/**
 * LongFormOffer — the over-limit status post → article draft handoff.
 *
 * Renders only once the post passes STATUS_POST_MAX_LENGTH, under the
 * character counter of both status composers (the inline Floor composer
 * and the modal StatusForm). What the click does is useMoveToArticle's.
 *
 * In a community there is no such offer, so it says how much to remove.
 */

import { useId } from "react";

import type { MoveToArticle } from "@/components/composer/useMoveToArticle";
import { STATUS_POST_MAX_LENGTH } from "@/lib/api/types";
import { pluralize } from "@/lib/format";

/**
 * Whether a composer may offer the blog handoff at all. Blogs can't
 * target a group yet, so a group-scoped composer never offers it; when
 * group blogs land, this is the one place to change.
 */
function isLongFormHandoffAvailable(groupId: number | undefined): boolean {
  return groupId === undefined;
}

export interface LongFormOfferProps {
  /** Current post length in characters. */
  length: number;
  /** The composer's group scope, if any — see isLongFormHandoffAvailable. */
  groupId?: number | undefined;
  /** The host's move. It renders `move.messages` itself. */
  move: MoveToArticle;
  /** A composer write is in flight. */
  disabled?: boolean | undefined;
}

export function LongFormOffer({ length, groupId, move, disabled = false }: LongFormOfferProps) {
  const { ready, moving, start } = move;
  const labelId = useId();

  if (length <= STATUS_POST_MAX_LENGTH) return null;
  if (!isLongFormHandoffAvailable(groupId)) {
    const over = length - STATUS_POST_MAX_LENGTH;
    return (
      <p className="bcc-mono text-[11px] text-bcc-text-secondary">
        Too long for a post. Remove {over} {pluralize(over, "character", "characters")}.
      </p>
    );
  }

  const isDisabled = disabled || moving || !ready;

  return (
    <p className="bcc-mono flex flex-wrap items-center gap-x-2 text-[11px] text-bcc-text-secondary">
      <span id={labelId}>Too long for a post.</span>
      <button
        type="button"
        onClick={start}
        disabled={isDisabled}
        aria-describedby={labelId}
        aria-busy={moving}
        title={ready ? undefined : "Available once your session has loaded."}
        // --bcc-text with a persistent underline, the house link style
        // since #74: accent as small text reads 2.39:1 in light.
        className="bcc-mono inline-flex min-h-[44px] items-center text-[11px] text-bcc-text underline underline-offset-2 hover:no-underline disabled:cursor-not-allowed disabled:opacity-50"
      >
        {moving ? (
          "Moving to an article…"
        ) : (
          <>
            Turn it into an article<span aria-hidden="true">&nbsp;→</span>
          </>
        )}
      </button>
    </p>
  );
}
