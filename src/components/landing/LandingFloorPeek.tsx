"use client";

/**
 * LandingFloorPeek — "on the floor now," the bounded 3-post proof-of-life
 * section (handover Item 1). Deliberately NOT the interactive infinite
 * feed: no useInfiniteQuery, no composer, no live reaction rail — a
 * marketing page's job is to convert, and an infinite feed is an exit
 * ramp into context-less scrolling (the exact problem the old FloorIntro
 * was built to solve). The reaction rail here is read-only display; the
 * whole card is the CTA — it links straight to the post permalink, which
 * doubles as the sign-in prompt for an anon click.
 *
 * Graceful-degrade: loading shows lean skeletons, but an empty/error
 * result omits the section entirely rather than showing a broken feed.
 *
 * `LandingFloorPosts` (server) mounts this and, for a signed-out visitor,
 * passes the posts it read, so they are in the page's HTML.
 */

import Link from "next/link";
import type { Route } from "next";

import { FlameIcon, ReplyIcon } from "@/components/feed/actionIcons";
import { deriveBodySummary, readString } from "@/components/feed/postBody";
import { RankChip } from "@/components/profile/RankChip";
import { useHotFeedPeek, type HotFeedPeekSeed } from "@/hooks/useFeed";
import { formatRelativeTime } from "@/lib/format";
import type { FeedItem } from "@/lib/api/types";
import { readFeedIdentity } from "@/lib/validators/feed-identity";
import { readPostedBy } from "@/lib/validators/team-posts";

function peekBodyText(item: FeedItem): string {
  const summary = deriveBodySummary(item);
  if (summary !== "") return summary;
  return (
    readString(item.body, "text") ??
    readString(item.body, "excerpt") ??
    readString(item.body, "caption") ??
    ""
  );
}

function PeekCard({ item }: { item: FeedItem }) {
  const identity = readFeedIdentity(item);
  const name = identity.kind === "member" ? identity.author.display_name ?? identity.author.handle : identity.name;
  const avatar = identity.kind === "member" ? identity.author.avatar_url : identity.avatarUrl;
  const teamRole = identity.kind === "page" ? readPostedBy(item.posted_by)?.role : null;
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const body = peekBodyText(item);
  const stokeCount = item.reactions.stoke_count ?? 0;

  return (
    <Link href={item.links.self as Route} className="bcc-ldg-pcard">
      <div className="bcc-ldg-pc-head">
        <span className="bcc-ldg-pc-av" aria-hidden>
          {avatar !== undefined && avatar !== null && avatar !== "" ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote PeepSo avatar, no per-tenant remotePatterns allow-list
            <img src={avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            initial
          )}
        </span>
        <div className="bcc-ldg-pc-id">
          <div className="bcc-ldg-pc-nm">{name}</div>
          <div className="bcc-ldg-pc-hd">{identity.kind === "member" ? `@${identity.author.handle}` : teamRole ? `Validator team · ${teamRole}` : "Validator team"}</div>
        </div>
        {identity.kind === "member" && identity.author.rank_label !== undefined && identity.author.rank_label !== null && identity.author.rank_label !== "" && (
          <RankChip
            reputationTier={identity.author.reputation_tier ?? null}
            tierLabel={identity.author.reputation_tier_label ?? null}
            rankLabel={identity.author.rank_label}
            size="compact"
            className="bcc-ldg-pc-rank"
          />
        )}
      </div>
      {body !== "" && <p className="bcc-ldg-pc-body">{body}</p>}
      <div className="bcc-ldg-pc-rail" aria-hidden>
        <span className="stoke">
          <FlameIcon size={14} color="var(--bcc-secondary)" outline={false} /> Stoke {stokeCount}
        </span>
        <span>
          <ReplyIcon size={14} /> {item.comment_count}
        </span>
        {/* Reads the clock, so the server's text and the browser's can differ. */}
        <span suppressHydrationWarning>{formatRelativeTime(item.posted_at)}</span>
      </div>
    </Link>
  );
}

function PeekSkeleton() {
  return (
    <div className="bcc-ldg-pcard motion-safe:animate-pulse" aria-hidden>
      <div className="bcc-ldg-pc-head">
        <span className="bcc-ldg-pc-av" style={{ opacity: 0.4 }} />
        <div className="bcc-ldg-pc-id" style={{ flex: 1 }}>
          <div style={{ height: 14, width: "60%", background: "var(--bcc-border)", borderRadius: 4, opacity: 0.6 }} />
          <div style={{ height: 10, width: "40%", background: "var(--bcc-border)", borderRadius: 4, opacity: 0.4, marginTop: 6 }} />
        </div>
      </div>
      <div style={{ height: 12, width: "90%", background: "var(--bcc-border)", borderRadius: 4, opacity: 0.4 }} />
      <div style={{ height: 12, width: "70%", background: "var(--bcc-border)", borderRadius: 4, opacity: 0.4 }} />
    </div>
  );
}

export function LandingFloorPeekSkeleton({ count }: { count: number }) {
  return (
    <div className="bcc-ldg-peek">
      {Array.from({ length: count }).map((_, idx) => (
        <PeekSkeleton key={idx} />
      ))}
    </div>
  );
}

export function LandingFloorPeek({ count, seed }: { count: number; seed?: HotFeedPeekSeed }) {
  const query = useHotFeedPeek(count, seed);

  if (query.isLoading) {
    return <LandingFloorPeekSkeleton count={count} />;
  }

  // A failed first read has no data, so it is empty too. A failed refresh
  // keeps the posts already on the page.
  const items = query.data?.items ?? [];
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="bcc-ldg-peek">
      {items.slice(0, count).map((item) => (
        <PeekCard key={item.id} item={item} />
      ))}
    </div>
  );
}
