"use client";

/**
 * PostRightRail — the right sidebar's contents on a post detail view.
 * Swapped in for the default `RightSidebar` via the RightRail slot when
 * `/post/[id]` registers its author + id. Composes:
 *   - the author card (same component as the avatar hover card)
 *   - "more from this author" (dynamic; hides when there are none)
 *
 * On a guest's page load the server hands over what both show (`guestSeed`,
 * see `lib/post/guest-rail-seed`), and neither asks from the browser. It is
 * the ANONYMOUS answer, so it is used only while the viewer is signed out.
 * A copy that is missing, failed or no longer fresh leaves its widget
 * reading in the browser as before.
 */

import { Suspense, use, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";

import { AuthorCard } from "@/components/identity/AuthorCard";
import { MoreFromAuthor } from "@/components/layout/MoreFromAuthor";
import type { RightRailData } from "@/components/layout/RightRailContext";
import { SeedFailOpen } from "@/components/ui/SeedFailOpen";
import { seedUpdatedAt, type AnonSeed } from "@/lib/api/anon-seed";
import type { FeedItem } from "@/lib/api/types";
import type { AuthorCardProfile } from "@/lib/post/guest-rail-seed";

export function PostRightRail({ author, feedId, guestSeed }: RightRailData) {
  const guest = useSession().status === "unauthenticated" ? guestSeed : undefined;
  const userId = author.id ?? author.user_id;
  const authorName =
    typeof author.display_name === "string" && author.display_name !== ""
      ? author.display_name
      : `@${author.handle}`;

  const card = (guestCopy: AuthorCardProfile | "pending" | undefined) => (
    <AuthorCard
      handle={author.handle}
      displayName={author.display_name}
      avatarUrl={author.avatar_url}
      reputationTier={author.reputation_tier}
      tierLabel={author.reputation_tier_label}
      rankLabel={author.rank_label ?? ""}
      isOperator={author.is_operator}
      userId={userId}
      viewerAttestation={author.viewer_attestation}
      canVouch={author.can_vouch}
      enabled
      guestCopy={guestCopy}
    />
  );
  const more = (guestCopy: readonly FeedItem[] | "pending" | undefined) => (
    <MoreFromAuthor handle={author.handle} authorName={authorName} excludeFeedId={feedId} guestCopy={guestCopy} />
  );

  return (
    <div className="bcc-sidebar-inner">
      {/* Author card — glass panel, matching the hover card's treatment. */}
      <div
        className="mb-3 overflow-hidden rounded-2xl shadow-sm"
        style={{
          background: "var(--bcc-glass-bg-solid)",
          backdropFilter: "blur(var(--bcc-glass-blur))",
          WebkitBackdropFilter: "blur(var(--bcc-glass-blur))",
          border: "1px solid var(--bcc-glass-border)",
        }}
      >
        {guest === undefined ? card(undefined) : <WithGuestCopy key={feedId} seed={guest.card} render={card} />}
      </div>

      {guest === undefined ? more(undefined) : <WithGuestCopy key={feedId} seed={guest.posts} render={more} />}

    </div>
  );
}

/**
 * One widget with its guest copy: its loading look while the copy is on its
 * way, then the copy, or the widget reading for itself when there is none.
 */
function WithGuestCopy<T>({
  seed,
  render,
}: {
  seed: Promise<AnonSeed<T> | undefined>;
  render: (guestCopy: T | "pending" | undefined) => ReactNode;
}) {
  return (
    <SeedFailOpen fallback={render(undefined)}>
      <Suspense fallback={render("pending")}>
        <GuestCopy seed={seed} render={render} />
      </Suspense>
    </SeedFailOpen>
  );
}

function GuestCopy<T>({
  seed,
  render,
}: {
  seed: Promise<AnonSeed<T> | undefined>;
  render: (guestCopy: T | undefined) => ReactNode;
}) {
  const copy = use(seed);
  // Judged once, when the widget opens: a page that Back brings up again
  // carries the copy it was rendered with, and that one may be old by now.
  const [fresh] = useState(() => copy !== undefined && Date.now() < seedUpdatedAt(copy) + copy.windowMs);
  return render(fresh ? copy?.data : undefined);
}
