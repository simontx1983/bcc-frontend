"use client";

/**
 * WatchingHeader — §N9 identity-snapshot metrics.
 *
 * Metrics-only since the /watching two-tab rebuild: the page title,
 * kicker and subtitle now live in <WatchingTabs> (they describe the
 * whole surface, not the Watching tab), and the outer layout container
 * is the shell's. What's left is the three-slot metric strip that makes
 * the watchlist a portrait, not a list:
 *   - Collection size
 *   - Tier distribution (stacked bar + legend)
 *   - Monthly activity (rolling 30 days)
 *
 * Data comes pre-shaped from `GET /me/watching/summary` per §A2/§L5 —
 * counts and percentages are server-computed, the component only
 * renders. Summary failures keep the collection size and expose recovery.
 *
 * Renamed from `BinderHeader` 2026-05-13 per the §1.1.1 additive-
 * deprecation runway (`docs/api-contract-v1.md §4.5.1`).
 */

import { type ReactNode } from "react";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Skeleton } from "@/components/ui/Skeleton";

import type {
  WatchingMonthlyActivity,
  WatchingSummaryResponse,
  WatchingReputationDistribution,
  ReputationTier,
} from "@/lib/api/types";

export interface WatchingHeaderProps {
  /** Total watchlist size (from WatchingResponse.pagination.total). */
  total: number;
  /**
   * §N9 summary view-model. When undefined the slots fall back to
   * placeholders; pagination total still drives the collection-size
   * slot so the header isn't fully blank during the summary fetch.
   */
  summary?: WatchingSummaryResponse | undefined;
  summaryPending?: boolean;
  summaryError?: string | null;
  onRetrySummary?: () => void;
}

export function WatchingHeader({
  total,
  summary,
  summaryPending = false,
  summaryError = null,
  onRetrySummary,
}: WatchingHeaderProps) {
  return (
    <section>
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-bcc-border py-4 sm:mt-10 sm:gap-6 sm:py-6 md:grid-cols-3">
        <Metric
          label="Collection size"
          value={total.toString()}
          hint={total === 1 ? "card" : "cards"}
        />

        {summaryError !== null ? (
          <div className="col-span-2">
            <LoadFailure message={summaryError} {...(onRetrySummary !== undefined ? { onRetry: onRetrySummary } : {})} />
          </div>
        ) : summary === undefined && summaryPending ? (
          <div className="col-span-2 grid gap-6 md:grid-cols-2" role="status" aria-label="Loading watchlist summary">
            <Skeleton className="h-20" count={2} />
          </div>
        ) : (
          <>
            {/* Phones: the two short figures share a row and this one, with its
                bar, goes below them. One under the other they pushed the
                first card off the screen. */}
            <div className="max-md:order-last max-md:col-span-2">
              <TierDistribution distribution={summary?.reputation_distribution} />
            </div>
            <MonthlyActivity activity={summary?.monthly_activity} />
          </>
        )}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Tier distribution — stacked bar + legend
// ─────────────────────────────────────────────────────────────────────

const TIER_COLORS: Record<ReputationTier, string> = {
  elite: "var(--bcc-trust-elite)",
  trusted: "var(--bcc-trust-trusted)",
  neutral: "var(--bcc-trust-neutral)",
  caution: "var(--bcc-trust-caution)",
  risky: "var(--bcc-trust-risky)",
};

function TierDistribution({
  distribution,
}: {
  distribution: WatchingReputationDistribution | undefined;
}) {
  if (distribution === undefined) {
    return (
      <Metric
        label="Tier distribution"
        value="—"
        hint="Tier breakdown unavailable."
        stubbed
      />
    );
  }

  const visibleSlots = distribution.buckets.filter((bucket) => bucket.count > 0);

  if (visibleSlots.length === 0) {
    return (
      <Metric
        label="Tier distribution"
        value="—"
        hint={distribution.total === 0 ? "no cards yet" : "Tier breakdown unavailable."}
        stubbed
      />
    );
  }

  return (
    <div>
      <p className="bcc-mono text-xs text-bcc-text-secondary">
        Tier distribution
      </p>

      <div
        className="mt-3 flex h-2 overflow-hidden rounded-sm bg-bcc-surface-hover"
        role="img"
        aria-label={visibleSlots
          .map((bucket) => `${bucket.label}: ${bucket.count}`)
          .join(", ")}
      >
        {visibleSlots.map((bucket) => (
          <div
            key={bucket.tier ?? "unknown"}
            style={{
              width: `${bucket.percent}%`,
              minWidth: 2,
              background: bucket.tier === null ? "var(--bcc-text-secondary)" : TIER_COLORS[bucket.tier],
            }}
            title={`${bucket.label}: ${bucket.count}`}
          />
        ))}
      </div>

      <ul className="bcc-mono mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-bcc-text-secondary">
        {visibleSlots.map((bucket) => (
          <li key={bucket.tier ?? "unknown"} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-sm"
              style={{ background: bucket.tier === null ? "var(--bcc-text-secondary)" : TIER_COLORS[bucket.tier] }}
              aria-hidden
            />
            {bucket.label} {bucket.count}
          </li>
        ))}
      </ul>
      <p className="mt-2 font-serif text-sm text-bcc-text-secondary">
        Tiers recorded when you started watching. A missing or older tier record is shown as “Tier not recorded”; it does not mean unscored.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Monthly activity — rolling 30 days
// ─────────────────────────────────────────────────────────────────────

function MonthlyActivity({
  activity,
}: {
  activity: WatchingMonthlyActivity | undefined;
}) {
  if (activity === undefined) {
    return (
      <Metric label="This month" value="—" hint="Activity summary unavailable." stubbed />
    );
  }

  const total =
    activity.reviews + activity.solids_received + activity.disputes_signed;

  if (total === 0) {
    return (
      <Metric
        label="This month"
        value="Quiet shift"
        hint="no recorded activity"
        stubbed
      />
    );
  }

  return (
    <div>
      <p className="bcc-mono text-xs text-bcc-text-secondary">This month</p>

      <ul className="mt-1 space-y-0.5 font-serif text-bcc-text">
        {activity.reviews > 0 && (
          <li className="bcc-stencil text-2xl">
            {activity.reviews}{" "}
            <span className="bcc-mono text-xs text-bcc-text-secondary">
              review{activity.reviews === 1 ? "" : "s"}
            </span>
          </li>
        )}
        {activity.solids_received > 0 && (
          <li className="bcc-stencil text-2xl">
            {activity.solids_received}{" "}
            <span className="bcc-mono text-xs text-bcc-text-secondary">
              solid{activity.solids_received === 1 ? "" : "s"} received
            </span>
          </li>
        )}
        {activity.disputes_signed > 0 && (
          <li className="bcc-stencil text-2xl">
            {activity.disputes_signed}{" "}
            <span className="bcc-mono text-xs text-bcc-text-secondary">
              dispute{activity.disputes_signed === 1 ? "" : "s"} signed
            </span>
          </li>
        )}
      </ul>
      <p className="bcc-mono mt-1 text-xs text-bcc-text-secondary">
        rolling 30d
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Metric — shared placeholder slot used by collection-size + stubs
// ─────────────────────────────────────────────────────────────────────

function Metric({
  label,
  value,
  hint,
  stubbed = false,
}: {
  label: string;
  value: ReactNode;
  hint: string;
  stubbed?: boolean;
}) {
  return (
    <div>
      <p className="bcc-mono text-xs text-bcc-text-secondary">{label}</p>
      <p
        className={
          stubbed
            ? "bcc-stencil mt-1 text-2xl text-bcc-text-secondary"
            : "bcc-stencil mt-1 text-3xl text-bcc-text"
        }
      >
        {value}
      </p>
      <p className="bcc-mono mt-1 text-xs text-bcc-text-secondary">{hint}</p>
    </div>
  );
}
