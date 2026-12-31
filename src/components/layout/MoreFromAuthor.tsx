"use client";

/**
 * MoreFromAuthor — right-rail widget on the post detail view. Shows up to
 * two OTHER recent posts by the same author, with a "view more" link to
 * their profile. Renders nothing when the author has no other posts, so
 * the rail stays quiet for one-off posters (a dynamic, not fixed, card).
 *
 * Reuses the existing per-user activity feed (`useUserActivity`) — same
 * one-author slice the profile page renders — so no new backend. For a guest
 * the server may have picked the posts already (`guestCopy`); then nothing is
 * read here.
 */

import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

import { AuthorBadge } from "@/components/identity/AuthorBadge";
import { isWpMediaUrl } from "@/lib/media";
import { Skeleton } from "@/components/ui/Skeleton";
import { postPreviewText, readString } from "@/components/feed/postBody";
import { useUserActivity } from "@/hooks/useUserActivity";
import type { FeedItem } from "@/lib/api/types";
import { MORE_FROM_AUTHOR_COUNT } from "@/lib/post/guest-rail-seed";

export function MoreFromAuthor({
  handle,
  authorName,
  excludeFeedId,
  guestCopy,
}: {
  handle: string;
  authorName: string;
  excludeFeedId: string;
  /** The server's pick for a guest, or "pending" while it is on its way. */
  guestCopy?: readonly FeedItem[] | "pending" | undefined;
}) {
  // No handle, no read.
  const { data, isLoading: isReading } = useUserActivity(guestCopy === undefined ? handle : "");
  const isLoading = guestCopy === "pending" || isReading;
  const picked = guestCopy === "pending" ? undefined : guestCopy;

  const items = (picked ?? data?.pages[0]?.items ?? [])
    .filter((i) => i.id !== excludeFeedId)
    .slice(0, MORE_FROM_AUTHOR_COUNT);

  if (isLoading) {
    return (
      <div className="bcc-widget">
        <div className="bcc-widget-head">More from {authorName}</div>
        <div className="bcc-widget-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Skeleton className="h-10" count={2} />
        </div>
      </div>
    );
  }

  // Dynamic: only render when this author actually has other posts.
  if (items.length === 0) return null;

  return (
    <div className="bcc-widget">
      <div className="bcc-widget-head">More from {authorName}</div>
      <div className="bcc-widget-body flex flex-col gap-2.5">
        {items.map((item) => (
          <MoreRow key={item.id} item={item} />
        ))}
        <Link
          href={`/u/${handle}` as Route}
          // Matches the Follow button's outline treatment (B10) — outline,
          // not a highlight fill.
          className="bcc-btn bcc-btn-sm bcc-btn-outline mt-0.5 w-full"
        >
          View more →
        </Link>
      </div>
    </div>
  );
}

/**
 * A miniaturised feed post: the same identity header as the main feed
 * (avatar + name/handle stack, via AuthorBadge → so the hover card works
 * here too) over a short body preview + optional media thumbnail. No
 * reaction rail — this is a compact pointer, not an interactive row.
 */
function MoreRow({ item }: { item: FeedItem }) {
  const summary = postPreviewText(item);
  const mediaUrl =
    readString(item.body, "photo_url") ?? readString(item.body, "gif_url") ?? "";

  return (
    <div className="rounded-xl border border-[var(--bcc-border)] p-2.5">
      {/* No hover card (the full author card is right above this widget)
          and no rank chip (visible up there too) — keeps the mini clean.
          text-[13px] tightens the name so name+handle ≈ the avatar height
          (B9) instead of inheriting the looser body size. */}
      <AuthorBadge
        author={item.author}
        size="sm"
        hovercard={false}
        showRank={false}
        avatarRingColor="var(--bcc-accent)"
        className="text-[13px]"
      />
      <Link href={item.links.self as Route} className="mt-2 block">
        {summary !== "" && (
          <p className="line-clamp-2 font-serif text-[12px] leading-snug text-[var(--bcc-text)]">
            {summary}
          </p>
        )}
        {mediaUrl !== "" &&
          (isWpMediaUrl(mediaUrl) ? (
            <Image
              src={mediaUrl}
              alt=""
              width={280}
              height={80}
              sizes="280px"
              className="mt-1.5 h-20 w-full rounded-md border border-[var(--bcc-border)] object-cover"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- non-WP host (Giphy GIFs land here) — outside the next/image allowlist; see lib/media.ts
            <img
              src={mediaUrl}
              alt=""
              className="mt-1.5 h-20 w-full rounded-md border border-[var(--bcc-border)] object-cover"
              loading="lazy"
            />
          ))}
      </Link>
    </div>
  );
}
