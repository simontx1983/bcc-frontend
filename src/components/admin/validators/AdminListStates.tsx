/**
 * Loading / empty / load-more shapes shared by the validator admin lists
 * (Validator Directory, Audit History). Failed reads live in
 * AdminReadFailure.
 *
 *   - loading: SKELETON_CLASS rows shaped like the real rows, plus a
 *     screen-reader status line (the skeletons are aria-hidden).
 *   - empty: the shared state box (StateBox) — eyebrow, stencil heading, serif
 *     body, and a way out when there is one.
 *   - load more: one outline button; disabled while the next page loads.
 */

import { STATE_ACTION, StateBox } from "@/components/ui/PanelParts";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";

export function AdminListSkeleton({ label, rowClassName }: { label: string; rowClassName: string }) {
  return (
    <div>
      <p role="status" className="sr-only">
        {label}
      </p>
      <ul aria-hidden className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className={SKELETON_CLASS + " " + rowClassName} />
        ))}
      </ul>
    </div>
  );
}

export interface AdminEmptyStateProps {
  eyebrow: string;
  heading: string;
  body: string;
  action?: { label: string; onClick: () => void } | undefined;
}

export function AdminEmptyState({ eyebrow, heading, body, action }: AdminEmptyStateProps) {
  return (
    <StateBox eyebrow={eyebrow} heading={heading} hint={body}>
      {action !== undefined && (
        <button type="button" onClick={action.onClick} className={STATE_ACTION.secondary}>
          {action.label}
        </button>
      )}
    </StateBox>
  );
}

export interface AdminLoadMoreProps {
  loading: boolean;
  onLoadMore: () => void;
}

export function AdminLoadMore({ loading, onLoadMore }: AdminLoadMoreProps) {
  return (
    <div className="flex justify-center">
      <button
        type="button"
        onClick={() => {
          if (!loading) onLoadMore();
        }}
        disabled={loading}
        className="bcc-btn bcc-btn-outline min-h-[44px]"
      >
        {loading ? "Loading…" : "Load more"}
      </button>
    </div>
  );
}
