"use client";

/**
 * PostStatsPanel — a post's stats, for its author, on the post's own page.
 * Data: `GET /me/posts/:id/analytics` (contract §4).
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
 *
 * Views are the only reach figure. The server also answers with daily unique
 * viewers, profile visits and a rate per unique viewer; those need a code
 * made from who each reader is, so the panel leaves them out.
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
  PostReachSourceRow,
  PostViewSource,
} from "@/lib/api/types";

export const POST_STATS_COPY = {
  disclosure: "STATS FOR THIS POST",
  note: "Totals, and where views came from. Nobody is ever shown who viewed a post.",
  reach: "REACH",
  views: "VIEWS",
  bySource: "WHERE VIEWS CAME FROM",
  /** A source figure under 5 (contract §4): shown as this, never as the number. */
  belowFloor: "<5",
  belowFloorSpoken: "fewer than 5",
  figureUnreadSpoken: "couldn't read",
  reachFootnote:
    "Someone who comes back to a post can be counted again. Treat these as a sense of reach, not an exact count.",
  engagement: "ENGAGEMENT",
  reactions: "REACTIONS",
  comments: "COMMENTS",
  reposts: "REPOSTS",
  saves: "SAVES",
  couldntRead: "COULDN'T READ",
  trust: "TRUST",
  trustLine: "Trust is earned on your profile, not per post.",
  trustLink: "SEE YOUR STANDING →",
  sectionUnavailable: "Couldn't read this right now.",
  noViews: "No views yet.",
  noEngagement: "No reactions, comments, reposts or saves yet.",
  requestFailed: "Couldn't load the stats for this post.",
  notAvailable: "Stats aren't available for this post.",
} as const;

/** Source names. */
export const POST_VIEW_SOURCE_LABELS: Record<PostViewSource, string> = {
  feed: "Feeds",
  hot: "Hot",
  tag: "Tags",
  profile: "Your profile",
  group: "Halls and communities",
  direct: "Direct links",
};

/** Where SEE YOUR STANDING goes: the member's own Standing page. */
export const STANDING_HREF = "/me/progression";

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
      <EngagementSection engagement={engagement} noViews={reach.available && reach.views === 0} />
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

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-1.5 bg-bcc-surface p-3">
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
      <dl className="border border-bcc-border">
        <Stat label={POST_STATS_COPY.views} value={formatCount(reach.views)} />
      </dl>

      {sources.length > 0 && (
        <div>
          <p className={`pb-2 ${LABEL}`}>{POST_STATS_COPY.bySource}</p>
          <dl>
            {sources.map(([source, row]) => (
              <div key={source} className="flex items-baseline justify-between gap-3 border-t border-bcc-border py-1.5">
                <dt className="font-serif text-[14px] text-bcc-text">{POST_VIEW_SOURCE_LABELS[source]}</dt>
                <dd className="bcc-mono text-[12px] tabular-nums text-bcc-text">
                  <SourceViews row={row} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <p className={EXPLAIN}>{POST_STATS_COPY.reachFootnote}</p>
    </Section>
  );
}

/**
 * One source's views. A figure the server floored (null and named in
 * `below_floor`) reads "<5"; a null it did not name could not be read, so it
 * reads "—", never "<5" and never 0.
 */
function SourceViews({ row }: { row: PostReachSourceRow }) {
  if (row.views !== null) return <>{formatCount(row.views)}</>;
  const floored = row.below_floor.includes("views");
  return (
    <>
      <span aria-hidden>{floored ? POST_STATS_COPY.belowFloor : "—"}</span>
      <span className="sr-only">{floored ? POST_STATS_COPY.belowFloorSpoken : POST_STATS_COPY.figureUnreadSpoken}</span>
    </>
  );
}

const ENGAGEMENT_ORDER: PostEngagementCount[] = ["reactions", "comments", "reposts", "saves"];

function EngagementSection({ engagement, noViews }: { engagement: PostAnalyticsEngagement; noViews: boolean }) {
  if (!engagement.available) {
    return (
      <Section title={POST_STATS_COPY.engagement}>
        <p className={EXPLAIN}>{POST_STATS_COPY.sectionUnavailable}</p>
      </Section>
    );
  }

  // With no views yet, only the counts that are not zero are worth a cell.
  const shown = ENGAGEMENT_ORDER.filter((key) => !noViews || engagement[key] !== 0);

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
      {[1, 4, 1].map((cells, i) => (
        <div key={i} className="flex flex-col gap-3 border-t border-bcc-border px-4 py-4 first-of-type:mt-3">
          <div className={`h-3 w-24 ${SKELETON_CLASS}`} />
          <div className={`grid gap-2 ${cells === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1"}`}>
            {Array.from({ length: cells }, (_, j) => (
              <div key={j} className={`h-14 ${SKELETON_CLASS}`} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
