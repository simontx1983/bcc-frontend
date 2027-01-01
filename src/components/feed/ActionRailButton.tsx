"use client";

/**
 * ActionRailButton — shared Reply/Share pill for both the feed action bar
 * and the comment rail, so the two surfaces can't drift apart on icon,
 * label, sizing, or hover-color grammar (see HANDOVER-comment-v2-polish.md
 * Items 6/7/12). Stoke keeps its own renderer (ReactionRail /
 * CommentStokeButton) since it carries the flame/glow/burst apparatus,
 * but shares this same lean sizing.
 *
 * Color grammar: secondary text at rest; on hover the pill fills with
 * --bcc-surface-active and the label goes to --bcc-text. It used to take a
 * hue per action (Reply → --bcc-info, Share → --bcc-success), but neither
 * has a text-safe value: info read 3.22:1 (light) / 3.82:1 (dark) on the
 * hover fill and success 4.39:1 in light. So the label goes neutral, as
 * the comment drawer's menu rows do (b03-text-safe-tokens.test.ts).
 */

import type { ReactNode } from "react";
import { HIT_AREA_44 } from "@/components/feed/hitArea";

export function ActionRailButton({
  icon,
  label,
  count,
  onClick,
  ariaLabel,
  ariaDescribedBy,
  title,
  disabled = false,
  busy = false,
  pressed,
  expanded,
  soon = false,
}: {
  icon: ReactNode;
  label: string;
  /**
   * Omit to hide the count slot entirely; 0 still hides it.
   *
   * `| undefined` is explicit under `exactOptionalPropertyTypes` so a
   * caller may pass an UNKNOWN count straight through rather than
   * coercing it to 0 — see `PostActionBar.commentCount`.
   */
  count?: number | undefined;
  onClick?: () => void;
  ariaLabel: string;
  ariaDescribedBy?: string;
  title?: string;
  disabled?: boolean;
  /**
   * Its request is under way: dimmed, but still focusable, because a browser
   * takes the focus off a disabled button. The caller ignores the press.
   */
  busy?: boolean;
  /** For a toggle only: what it is now. Omit on a plain action. */
  pressed?: boolean | undefined;
  /** For a button that opens something under it: whether that is open. */
  expanded?: boolean | undefined;
  /** "Coming soon" stub — same look/hover, but non-interactive. */
  soon?: boolean;
}) {
  const classes =
    `${HIT_AREA_44} bcc-mono inline-flex min-h-[26px] items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-[var(--bcc-text-secondary)] transition-colors duration-150 hover:bg-[var(--bcc-surface-active)] hover:text-[var(--bcc-text)]` +
    (soon ? " cursor-not-allowed opacity-70" : " disabled:cursor-not-allowed disabled:opacity-60") +
    (busy ? " cursor-not-allowed opacity-60" : "");
  // A tint behind the whole pill, as Helpful has: below sm there is no label.
  const on = pressed === true;

  const content = (
    <>
      <span className="inline-flex">{icon}</span>
      <span className="hidden sm:inline">{label}</span>
      {count !== undefined && count > 0 && <span>{count}</span>}
    </>
  );

  if (soon) {
    return (
      <span role="button" title={title} aria-label={ariaLabel} aria-describedby={ariaDescribedBy} aria-disabled="true" className={classes}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-disabled={busy || undefined}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      title={title ?? ariaLabel}
      className={classes}
      style={
        on
          ? { color: "var(--bcc-text)", backgroundColor: "color-mix(in srgb, var(--bcc-success) 14%, transparent)" }
          : undefined
      }
    >
      {content}
    </button>
  );
}
