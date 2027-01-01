/**
 * StatusBadge: where a dispute stands, the same words in the room and on the
 * dispute's page. Neutral: the reader may have filed it, voted on it, or
 * given the downvote.
 */

import type { DisputeState } from "./disputeState";

const LIVE = {
  color: "var(--bcc-accent-text-primary)",
  background: "rgb(var(--steel-blue-rgb) / 0.08)",
  borderColor: "rgb(var(--steel-blue-rgb) / 0.32)",
};
const PLAIN = { color: "var(--bcc-text-secondary)", borderColor: "var(--bcc-border-strong)" };

const CONFIG: Record<DisputeState, { label: string; color: string; background?: string; borderColor: string }> = {
  reviewing: { label: "VOTE OPEN", ...LIVE },
  awaiting_staff: { label: "WAITING FOR STAFF", ...LIVE },
  // No tint under it: the verified text would lose contrast.
  accepted: {
    label: "DOWNVOTE REMOVED",
    color: "var(--verified)",
    borderColor: "rgb(var(--verified-rgb) / 0.32)",
  },
  rejected: {
    label: "DOWNVOTE STAYS",
    color: "var(--bcc-text-safety)",
    background: "rgb(var(--safety-rgb) / 0.08)",
    borderColor: "rgb(var(--safety-rgb) / 0.32)",
  },
  timeout_no_quorum: { label: "NO DECISION", ...PLAIN },
  dismissed: { label: "DISMISSED", ...PLAIN },
  closed: { label: "CLOSED", ...PLAIN },
  review_deleted: { label: "DISMISSED", ...PLAIN },
  ended: { label: "VOTING ENDED", ...PLAIN },
};

export function StatusBadge({ state }: { state: DisputeState }) {
  const { label, ...style } = CONFIG[state];
  return <Chip style={style}>{label}</Chip>;
}

/** On an open dispute the reader has voted on. */
export function VotedBadge() {
  return <Chip style={LIVE}>YOU VOTED</Chip>;
}

function Chip({ style, children }: { style: { color: string; background?: string; borderColor: string }; children: string }) {
  return (
    <span
      className="bcc-mono inline-flex w-fit shrink-0 items-center rounded-bcc-md border px-3 py-2 text-[10px] tracking-[0.22em]"
      style={style}
    >
      {children}
    </span>
  );
}
