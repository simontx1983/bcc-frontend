"use client";

/**
 * PostStatsPanel — F-324: a post's stats, for its author, on the post's own
 * page. Design and copy: figma's spec (umbrella
 * `.claude/handoffs/f324-analytics-ui/SPEC.md`). Data:
 * `GET /me/posts/:id/analytics` (contract §4).
 *
 * The parent renders this only when the post's
 * `permissions.can_view_analytics` allows it; nothing here compares the
 * author with the viewer.
 *
 * Collapsed by default, and the request goes out only on the first open,
 * so a reader who never opens it costs nothing.
 *
 * REACH, ENGAGEMENT and TRUST stay three separate sections: nothing is
 * summed, blended, scored or ranked across them. TRUST never shows a
 * number. An unknown value is shown as unknown ("—", "Couldn't read this
 * right now."), never as a zero.
 */

import Link from "next/link";
import { useId, useState } from "react";

import { LoadFailure } from "@/components/ui/LoadFailure";
import { SKELETON_CLASS } from "@/components/ui/Skeleton";
import { usePostAnalytics } from "@/hooks/usePostAnalytics";
// The one number format for a post's counts, shared with the public view
// count on the post itself (PostActionBar).
import { formatCount } from "@/lib/format";
import type {
  PostAnalyticsEngagement,
  PostAnalyticsReach,
  PostEngagementCount,
  PostReachFigureName,
  PostReachSourceRow,
  PostViewSource,
} from "@/lib/api/types";

export const POST_STATS_COPY = {
  disclosure: "STATS FOR THIS POST",
  note: "Totals, and where views came from. Nobody is ever shown who viewed a post.",
  reach: "REACH",
  views: "VIEWS",
  dailyUniques: "DAILY UNIQUE VIEWERS",
  profileVisits: "PROFILE VISITS FROM THIS POST",
  bySource: "WHERE VIEWS CAME FROM",
  colViews: "VIEWS",
  colDaily: "DAILY UNIQUE",
  colVisits: "PROFILE VISITS",
  /** A source figure under 5 (contract §4): shown as this, never as the number. */
  belowFloor: "<5",
  belowFloorSpoken: "fewer than 5",
  figureUnreadSpoken: "couldn't read",
  reachFootnote:
    "Daily unique viewers counts each reader once a day, so someone who comes back another day counts again. Treat these as a sense of reach, not an exact count.",
  engagement: "ENGAGEMENT",
  reactions: "REACTIONS",
  comments: "COMMENTS",
  reposts: "REPOSTS",
  saves: "SAVES",
  rateUnit: "PER DAILY UNIQUE VIEWER",
  rateFootnote:
    "At least this. Readers who return on another day are counted again, so the true rate is a little higher.",
  rateLeavesOut: "Leaves out counts we couldn't read.",
  couldntRead: "COULDN'T READ",
  trust: "TRUST",
  trustLine: "Trust is earned on your profile, not per post.",
  trustLink: "SEE YOUR STANDING →",
  sectionUnavailable: "Couldn't read this right now.",
  noViews: "No views yet.",
  noEngagement: "No reactions, comments, reposts or saves yet.",
  nothingToMeasure: "There's nothing to measure against until someone views it.",
  rateAwaitsReach: "Shown once reach can be read.",
  requestFailed: "Couldn't load the stats for this post.",
  notAvailable: "Stats aren't available for this post.",
} as const;

/** Source names, per the spec. */
export const POST_VIEW_SOURCE_LABELS: Record<PostViewSource, string> = {
  feed: "Feeds",
  hot: "Hot",
  tag: "Tags",
  profile: "Your profile",
  group: "Halls and communities",
  direct: "Direct links",
};

/** Where SEE YOUR STANDING goes: the dedicated Standing page (main agent, 12-02). */
export const STANDING_HREF = "/me/progression";

/** `rate × 100`, one decimal. Only ever called with a non-null rate. */
export function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

const LABEL = "bcc-mono text-[10px] uppercase tracking-[0.18em] text-bcc-text-secondary";
const NUMBER = "bcc-stencil text-[22px] leading-none text-bcc-text";
const EXPLAIN = "font-serif text-[13px] italic leading-relaxed text-bcc-text-secondary sm:text-[14px]";

export function PostStatsPanel({ actId }: { actId: number }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const query = usePostAnalytics(actId, { enabled: open });

  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[44px] w-full items-center justify-between border-t border-bcc-border ${LABEL} hover:text-bcc-text`}
      >
        <span>{POST_STATS_COPY.disclosure}</span>
        <span aria-hidden>{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div
          id={panelId}
          className="bcc-panel flex flex-col"
          aria-busy={query.isLoading || undefined}
        >
          <p className={`px-4 pt-4 ${EXPLAIN} not-italic`}>{POST_STATS_COPY.note}</p>
          <PanelBody query={query} />
        </div>
      )}
    </div>
  );
}

function PanelBody({ query }: { query: ReturnType<typeof usePostAnalytics> }) {
  if (query.isLoading) return <PanelSkeleton />;
  if (query.data === undefined) {
    if (query.error?.status === 404) {
      return <p className={`px-4 py-4 ${EXPLAIN} not-italic`}>{POST_STATS_COPY.notAvailable}</p>;
    }
    return (
      <LoadFailure
        message={POST_STATS_COPY.requestFailed}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  const { reach, engagement } = query.data;
  return (
    <>
      <ReachSection reach={reach} />
      <EngagementSection engagement={engagement} reach={reach} />
      <TrustSection />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 border-t border-bcc-border px-4 py-4 first-of-type:mt-3">
      <h3 id={headingId} className={LABEL}>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Stat({ label, value, sub, className = "" }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className={`flex flex-col gap-1.5 bg-bcc-surface p-3 ${className}`}>
      <dt className={`order-2 ${LABEL}`}>{label}</dt>
      <dd className={`order-1 ${NUMBER}`}>{value}</dd>
      {sub !== undefined && <dd className={`order-3 ${LABEL}`}>{sub}</dd>}
    </div>
  );
}

function ReachSection({ reach }: { reach: PostAnalyticsReach }) {
  if (!reach.available) {
    return (
      <Section title={POST_STATS_COPY.reach}>
        <p className={EXPLAIN}>{POST_STATS_COPY.sectionUnavailable}</p>
      </Section>
    );
  }
  if (reach.views === 0) {
    return (
      <Section title={POST_STATS_COPY.reach}>
        <p className={EXPLAIN}>{POST_STATS_COPY.noViews}</p>
      </Section>
    );
  }
  // ⚠ No sort here. The server sends the rows in display order (contract
  // §4): shown views first, then the floored rows by name. Re-sorting by
  // views would rank two "<5" rows against each other.
  const sources = (Object.entries(reach.by_source) as [PostViewSource, PostReachSourceRow | undefined][]).filter(
    (e): e is [PostViewSource, PostReachSourceRow] => e[1] !== undefined,
  );
  return (
    <Section title={POST_STATS_COPY.reach}>
      <dl className="grid grid-cols-2 gap-px border border-bcc-border bg-bcc-border sm:grid-cols-3">
        <Stat label={POST_STATS_COPY.views} value={formatCount(reach.views)} />
        <Stat label={POST_STATS_COPY.dailyUniques} value={formatCount(reach.daily_unique_viewers)} />
        {/* Two across below sm: the odd third cell spans the row. */}
        <Stat
          label={POST_STATS_COPY.profileVisits}
          value={formatCount(reach.profile_visits)}
          className="col-span-2 sm:col-span-1"
        />
      </dl>

      {sources.length > 0 && (
        <>
          <table className="hidden w-full border-collapse sm:table">
            <caption className={`pb-2 text-left ${LABEL}`}>{POST_STATS_COPY.bySource}</caption>
            <thead>
              <tr>
                <th scope="col" className="sr-only">
                  Source
                </th>
                <th scope="col" className={`text-right ${LABEL}`}>{POST_STATS_COPY.colViews}</th>
                <th scope="col" className={`text-right ${LABEL}`}>{POST_STATS_COPY.colDaily}</th>
                <th scope="col" className={`text-right ${LABEL}`}>{POST_STATS_COPY.colVisits}</th>
              </tr>
            </thead>
            <tbody>
              {sources.map(([source, f]) => (
                <tr key={source} className="border-t border-bcc-border">
                  <th scope="row" className="py-1.5 text-left font-serif text-[14px] font-normal text-bcc-text">
                    {POST_VIEW_SOURCE_LABELS[source]}
                  </th>
                  <td className="bcc-mono py-1.5 text-right text-[12px] tabular-nums text-bcc-text">
                    <SourceFigure row={f} figure="views" />
                  </td>
                  <td className="bcc-mono py-1.5 text-right text-[12px] tabular-nums text-bcc-text">
                    <SourceFigure row={f} figure="daily_unique_viewers" />
                  </td>
                  <td className="bcc-mono py-1.5 text-right text-[12px] tabular-nums text-bcc-text">
                    <SourceFigure row={f} figure="profile_visits" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Below sm a table does not fit: one line per source. */}
          <div className="sm:hidden">
            <p className={`pb-2 ${LABEL}`}>{POST_STATS_COPY.bySource}</p>
            <dl className="flex flex-col gap-1">
              {sources.map(([source, f]) => (
                <div key={source} className="flex flex-wrap items-baseline gap-x-2">
                  <dt className="font-serif text-[14px] text-bcc-text">{POST_VIEW_SOURCE_LABELS[source]}</dt>
                  <dd className="bcc-mono text-[12px] tabular-nums text-bcc-text">
                    <SourceFigure row={f} figure="views" /> views · <SourceFigure row={f} figure="daily_unique_viewers" />{" "}
                    daily · <SourceFigure row={f} figure="profile_visits" /> profile visits
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}

      <p className={EXPLAIN}>{POST_STATS_COPY.reachFootnote}</p>
    </Section>
  );
}

/**
 * One figure of a source row. A figure the server floored (null and named
 * in `below_floor`) reads "<5"; a null it did not name could not be read,
 * so it reads "—", never "<5" and never 0.
 */
function SourceFigure({ row, figure }: { row: PostReachSourceRow; figure: PostReachFigureName }) {
  const value = row[figure];
  if (value !== null) return <>{formatCount(value)}</>;
  const floored = row.below_floor.includes(figure);
  return (
    <>
      <span aria-hidden>{floored ? POST_STATS_COPY.belowFloor : "—"}</span>
      <span className="sr-only">{floored ? POST_STATS_COPY.belowFloorSpoken : POST_STATS_COPY.figureUnreadSpoken}</span>
    </>
  );
}

const ENGAGEMENT_ORDER: PostEngagementCount[] = ["reactions", "comments", "reposts", "saves"];

function EngagementSection({ engagement, reach }: { engagement: PostAnalyticsEngagement; reach: PostAnalyticsReach }) {
  if (!engagement.available) {
    return (
      <Section title={POST_STATS_COPY.engagement}>
        <p className={EXPLAIN}>{POST_STATS_COPY.sectionUnavailable}</p>
      </Section>
    );
  }

  const noViews = reach.available && reach.views === 0;
  // With no views yet, only the counts that are not zero are worth a cell.
  const shown = ENGAGEMENT_ORDER.filter((key) => !noViews || engagement[key] !== 0);
  const rate = engagement.engagement_rate;
  const rateNote =
    rate !== null
      ? null
      : !reach.available
        ? POST_STATS_COPY.rateAwaitsReach
        : noViews
          ? POST_STATS_COPY.nothingToMeasure
          : null;

  return (
    <Section title={POST_STATS_COPY.engagement}>
      {shown.length === 0 ? (
        <p className={EXPLAIN}>{POST_STATS_COPY.noEngagement}</p>
      ) : (
        <dl className="grid grid-cols-2 gap-px border border-bcc-border bg-bcc-border sm:grid-cols-4">
          {shown.map((key) => {
            const n = engagement[key];
            return n === null ? (
              <Stat key={key} label={POST_STATS_COPY[key]} value="—" sub={POST_STATS_COPY.couldntRead} />
            ) : (
              <Stat key={key} label={POST_STATS_COPY[key]} value={formatCount(n)} />
            );
          })}
        </dl>
      )}

      <div className="flex flex-col gap-1.5">
        <p className="flex items-baseline gap-3">
          <span className={NUMBER}>{rate === null ? "—" : formatRate(rate)}</span>
          <span className={LABEL}>{POST_STATS_COPY.rateUnit}</span>
        </p>
        {rate !== null && <p className={EXPLAIN}>{POST_STATS_COPY.rateFootnote}</p>}
        {rate !== null && engagement.unreadable.length > 0 && (
          <p className={EXPLAIN}>{POST_STATS_COPY.rateLeavesOut}</p>
        )}
        {rateNote !== null && <p className={EXPLAIN}>{rateNote}</p>}
      </div>
    </Section>
  );
}

function TrustSection() {
  return (
    <Section title={POST_STATS_COPY.trust}>
      <p className="font-serif text-[14px] leading-relaxed text-bcc-text-secondary">{POST_STATS_COPY.trustLine}</p>
      <Link
        href={STANDING_HREF}
        className={`inline-flex min-h-[44px] items-center self-start ${LABEL} hover:text-bcc-text hover:underline`}
      >
        {POST_STATS_COPY.trustLink}
      </Link>
    </Section>
  );
}

function PanelSkeleton() {
  // Shaped like the three sections, so nothing shifts when the data lands.
  return (
    <>
      {[3, 4, 1].map((cells, i) => (
        <div key={i} className="flex flex-col gap-3 border-t border-bcc-border px-4 py-4 first-of-type:mt-3">
          <div className={`h-3 w-24 ${SKELETON_CLASS}`} />
          <div className={`grid gap-2 ${cells === 4 ? "grid-cols-2 sm:grid-cols-4" : cells === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1"}`}>
            {Array.from({ length: cells }, (_, j) => (
              <div key={j} className={`h-14 ${SKELETON_CLASS}`} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
