"use client";

/**
 * GroupActionButton — presentational button for group join/leave (and
 * other per-group actions) with built-in pending state, inline error
 * surfacing, and a11y wiring.
 *
 * Hook-agnostic: the consumer owns the mutation and passes `isPending`
 * / `errorMessage` / `onClick`. This is the §4.7.x cross-kind primitive
 * — used by holder groups (`useJoinHolderGroupMutation`) in
 * `components/settings/CommunitiesList.tsx` and by plain groups
 * (`useJoinPlainGroupMutation`) on the discovery page.
 *
 * `errorMessage` is rendered as given. Callers pass copy keyed on the
 * error's code (§γ; e.g. humanizeMembershipError), never the server's
 * `BccApiError.message`. A server unlock_hint, which IS display copy, comes
 * from `permissions` (§A2) and is shown beside the button, not through
 * this prop.
 */

import { HIT_AREA_44 } from "@/components/feed/hitArea";

export interface GroupActionButtonProps {
  /** Used for the error-region id (`bcc-action-error-${groupId}`). */
  groupId: number;
  /** Idle-state label (e.g. "JOIN" / "LEAVE"). */
  label: string;
  /** Pending-state label (e.g. "JOINING…"). */
  pendingLabel: string;
  isPending: boolean;
  /** Server `error.message` to surface inline; `null` when no error. */
  errorMessage: string | null;
  onClick: () => void;
  /** A drawn 44px box, for a standalone primary action (the group page
   *  strip). Off by default: dense card rows keep their drawn size and get
   *  an invisible 44×44 hit area (HIT_AREA_44) instead, so the tap target
   *  is 44px either way (F-317 M-gr3). */
  touchTarget?: boolean;
}

export function GroupActionButton({
  groupId,
  label,
  pendingLabel,
  isPending,
  errorMessage,
  onClick,
  touchTarget = false,
}: GroupActionButtonProps) {
  const errorId = `bcc-action-error-${groupId}`;
  return (
    <div className="flex min-w-0 flex-col items-end gap-2">
      <button
        type="button"
        onClick={(e) => {
          // The /communities discovery card wraps each tile in a
          // surrounding link (PeepSo group page for plain groups,
          // /halls/[slug] for Halls). Without this stop, clicking
          // JOIN would also navigate away from the discovery surface
          // mid-mutation. preventDefault for the same reason if any
          // ancestor anchor wraps via SSR.
          e.stopPropagation();
          e.preventDefault();
          // Pending is aria-disabled, not `disabled`: a disabled button
          // drops keyboard focus to <body> the moment it is pressed
          // (F-317 M-gr2), so the guard lives here instead.
          if (isPending) return;
          onClick();
        }}
        aria-disabled={isPending}
        aria-busy={isPending}
        aria-describedby={errorMessage !== null ? errorId : undefined}
        className={`bcc-mono inline-flex items-center border-2 rounded-bcc-md border-bcc-border px-3 py-1.5 ${touchTarget ? "min-h-[44px]" : HIT_AREA_44} text-[11px] tracking-[0.18em] text-bcc-text-secondary transition motion-reduce:transition-none hover:border-bcc-border-strong hover:text-bcc-text aria-disabled:cursor-wait aria-disabled:opacity-60`}
      >
        {isPending ? pendingLabel : label}
      </button>
      {errorMessage !== null && (
        <p
          id={errorId}
          role="alert"
          className="bcc-mono max-w-[14rem] text-right text-[10px] tracking-[0.12em] text-bcc-text-error"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
