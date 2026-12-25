"use client";

/**
 * GroupFeedSection — the §4.7.6 group-scoped feed surface.
 *
 * Two paths driven by `group.feed_visible` (server-authoritative gate
 * per §A2 / §S — frontend NEVER recomputes from privacy + type):
 *
 *   feed_visible = false → render <GroupGatedNotice/> (verbatim
 *                          unlock_hint), do NOT mount the feed query
 *                          (avoids hitting the wire for a known 403).
 *   feed_visible = true  → optional in-context Composer for active
 *                          members + useGroupFeed(group.id) →
 *                          existing FeedItemCard list.
 *
 * Composer mount rule (§4.7.6): only when the viewer is an active
 * member of the group (`viewer_membership.is_member === true`). The
 * composer carries `groupId={group.id}` so every submit (status /
 * photo / GIF) lands inside the group's wall and the
 * useCreatePost*Mutation hooks invalidate
 * `[GROUP_FEED_QUERY_KEY_ROOT, group.id]` so the new post surfaces
 * here without a manual refetch. The server enforces membership
 * (POST returns 403 `bcc_permission_denied` otherwise) — the FE mount
 * gate is convenience, not security.
 *
 * The rendered card list is wrapped in a `React.memo()` row component
 * so per-row re-renders don't cascade across the list when only one
 * item updates (matches the §S "memoize feed cards" rule).
 */

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Route } from "next";
import { memo, useCallback } from "react";

import { Composer } from "@/components/composer/Composer";
import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { GroupGatedNotice } from "@/components/groups/GroupGatedNotice";
import { GroupPostPolicyToggle } from "@/components/groups/GroupPostPolicyToggle";
import { useEmptyPageAutoFetch } from "@/hooks/useEmptyPageAutoFetch";
import { GROUP_FEED_QUERY_KEY_ROOT, useGroupFeed } from "@/hooks/useGroupFeed";
import { useNextPageAfterRefresh } from "@/hooks/useNextPageAfterRefresh";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import {
  shouldWithdrawOnDenial,
  useDenialGate,
  useReportDenial,
} from "@/lib/api/resource-denial";
import { filterChipClass } from "@/components/ui/FilterChipRow";
import { buttonRoleClass } from "@/components/ui/button-roles";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Spinner } from "@/components/ui/Spinner";
import type {
  FeedItem,
  GroupDetailResponse,
  HallFeedChannel,
} from "@/lib/api/types";
import { unlockHint } from "@/lib/permissions";

interface GroupFeedSectionProps {
  group: GroupDetailResponse;
}

export function GroupFeedSection({ group }: GroupFeedSectionProps) {
  // §21.3 (v1.62) — Hall feed channel, URL param as source of truth
  // (`?feed=ranked`; anything else = main). Halls only; every other
  // kind ignores the param and renders exactly as before. Reading is
  // open to everyone — only POSTING into ranked is gated (server-side).
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const isHall = group.type === "hall";
  const channel: HallFeedChannel =
    isHall && searchParams.get("feed") === "ranked" ? "ranked" : "main";

  const setChannel = useCallback(
    (next: HallFeedChannel) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "ranked") {
        params.set("feed", "ranked");
      } else {
        params.delete("feed");
      }
      const qs = params.toString();
      router.replace(
        (qs === "" ? pathname : `${pathname}?${qs}`) as Route,
        { scroll: false },
      );
    },
    [searchParams, router, pathname],
  );

  if (!group.feed_visible) {
    return (
      <GroupGatedNotice
        hint={unlockHint(group.permissions, "can_read_feed")}
        variant="feed"
      />
    );
  }

  // Server-derived "viewer is an active member here right now." Drives
  // BOTH the composer mount AND the per-card write affordances. Phase 2:
  // feed_visible is now true for non-members of nft/closed groups (they
  // get a public-only filtered teaser), so feed_visible alone no longer
  // implies the viewer can interact — membership does. Anonymous
  // viewers and non-members never see the composer; the membership flip
  // is handled upstream by the join/leave mutations invalidating the
  // useGroup query, which re-renders this section with a fresh
  // viewer_membership block.
  const canInteract =
    group.viewer_membership !== null &&
    group.viewer_membership.is_member === true;

  return (
    <div className="flex flex-col gap-6">
      {/* CL-FN06 leader control — server says this viewer may manage
          the members-can-post-public policy (owner/manager/site-admin;
          `public_all_members_enabled` carries its real value exactly
          when this flag is true). Explicit === true so pre-CL-FN06
          backends (field absent) never mount a control that would 404. */}
      {group.can_manage_public_all_policy === true && (
        <GroupPostPolicyToggle
          groupId={group.id}
          enabled={group.public_all_members_enabled === true}
        />
      )}
      {/* §21.3 — MAIN | RANKED channel toggle, Halls only. Everyone may
          read both channels; posting into ranked is server-gated. */}
      {isHall && (
        <div
          className="flex items-center gap-2"
          role="group"
          aria-label="Hall feed channel"
        >
          <ChannelChip
            label="MAIN"
            active={channel === "main"}
            onClick={() => setChannel("main")}
          />
          <ChannelChip
            label="RANKED"
            active={channel === "ranked"}
            onClick={() => setChannel("ranked")}
          />
        </div>
      )}
      {canInteract && (
        <div className="flex flex-col gap-2">
          {/* §21.3 — static state note on the ranked composer. The
              server owns the gate; we don't pre-compute the viewer's
              rank here (the deny reason renders inline on submit, from
              useComposerSubmit's RANKED_FEED_DENY_COPY). F-317 M-gr5: it
              used to name one condition, "Journeyman and above", but the
              gate is Journeyman+ AND Neutral+ AND not suspended AND not
              in recovery (§4.14), so the note names none of them. */}
          {channel === "ranked" && (
            <p className="bcc-mono text-[11px] tracking-[0.16em] text-bcc-text-secondary">
              Ranked feed — who can post here depends on rank and standing. A post
              that can&apos;t go here says why.
            </p>
          )}
          <Composer
            variant="inline"
            groupId={group.id}
            groupScopeLabel={`POST IN ${group.name.toUpperCase()}`}
            canUsePublicAll={group.can_use_public_all}
            hallFeed={channel}
          />
        </div>
      )}
      {/* Non-member teaser hint (Phase 2): feed_visible is true but the
          viewer can't write here. Client-authored affordance copy — not
          a server verdict. The actual CHECK & JOIN button lives on
          GroupMembershipStrip, so we don't duplicate it; this is just a
          one-line orientation so the disabled comment/reaction controls
          below don't read as broken. */}
      {!canInteract && (
        <p className="bcc-mono text-[11px] tracking-[0.16em] text-bcc-text-secondary">
          You&apos;re viewing public posts. Join to comment and react.
        </p>
      )}
      <GroupFeedBody
        groupId={group.id}
        canInteract={canInteract}
        groupKind={group.type}
        channel={channel}
      />
    </div>
  );
}

/**
 * ChannelChip — one MAIN/RANKED toggle chip, in the shared chip look
 * (`filterChipClass`: selected = accent fill, as every other chip; it was a
 * white fill here, UI audit A10). Drawn at
 * ~28px; HIT_AREA_44 makes the tap target 44px without changing that
 * (F-317 M-gr3). Each chip is wider than 44px, so the areas stay inside
 * their own chip across the row's gap.
 */
function ChannelChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${HIT_AREA_44} motion-reduce:transition-none ${filterChipClass(active)}`}
    >
      {label}
    </button>
  );
}

/** Shown once the server has withdrawn permission to read this feed. */
const FEED_WITHDRAWN_COPY = "You can’t read this group’s feed.";

interface GroupFeedBodyProps {
  groupId: number;
  canInteract: boolean;
  groupKind: GroupDetailResponse["type"];
  channel: HallFeedChannel;
}

/**
 * The denial gate. Owns no query, so latching it unmounts the body below —
 * which is what makes removing the cache entry safe. See
 * `lib/api/resource-denial`.
 *
 * The in-context <Composer> is a sibling in the PARENT component, not a
 * child of this gate, so a withdrawn feed never destroys a group post the
 * viewer was typing. Checked, not assumed.
 */
function GroupFeedBody(props: GroupFeedBodyProps) {
  const gate = useDenialGate([
    ...GROUP_FEED_QUERY_KEY_ROOT,
    props.groupId,
    props.channel,
  ]);

  if (gate.withdrawn) {
    return (
      <div className="py-8">
        <LoadFailure message={FEED_WITHDRAWN_COPY} />
      </div>
    );
  }

  return <GroupFeedBodyData {...props} onDenied={gate.withdraw} />;
}

function GroupFeedBodyData({
  groupId,
  canInteract,
  groupKind,
  channel,
  onDenied,
}: GroupFeedBodyProps & { onDenied: () => void }) {
  const query = useGroupFeed(groupId, channel);

  // A denied REFRESH of the posts already on screen withdraws them. A
  // denied next page does not — it says nothing about the pages served.
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
  );

  const denied = isPermissionDenial(query.error);

  // The home feed's rule: a further page waits for a running refresh, so
  // the viewer's own new post isn't dropped with it.
  const { loadMore: handleLoadMore, isLoadingMore } = useNextPageAfterRefresh({
    listKey: `${groupId}:${channel}`,
    isRefreshing: query.isRefetching,
    isFetchingNextPage: query.isFetchingNextPage,
    canLoadMore: query.hasNextPage && !denied,
    fetchNextPage: query.fetchNextPage,
  });

  const items = (query.data?.pages ?? []).flatMap((page) => page.items);

  // F-420: every page so far came back empty (the per-viewer filter emptied
  // it) while the server says more exist. That is not an empty wall: fetch
  // on, a bounded number of pages, then offer Load more. Same rule and
  // bound as the home feed (#329).
  const { emptyRun, keepAutoFetching } = useEmptyPageAutoFetch({
    itemCount: items.length,
    pageCount: query.data?.pages.length ?? 1,
    hasNextPage: query.hasNextPage,
    isError: query.isError,
    isFetchingNextPage: isLoadingMore,
    fetchNextPage: handleLoadMore,
  });

  if (query.isLoading || keepAutoFetching) {
    return (
      <div className="py-8 text-center">
        <p className="bcc-mono text-bcc-text-secondary">Loading the floor…</p>
      </div>
    );
  }

  // §γ — copy is keyed on err.code; never render err.message.
  const failureCopy = humanizeCode(
    query.error,
    {
      bcc_unauthorized: "Sign in to read this group's feed.",
      bcc_rate_limited: "Loading too fast — give it a moment and try again.",
      bcc_unavailable: "This group's feed is temporarily unavailable. Try again shortly.",
      // All three denial codes, or the copy falls through to a default
      // ending in "Try again in a moment" — advice this component then
      // refuses to offer, since the control is withheld.
      bcc_forbidden: FEED_WITHDRAWN_COPY,
      bcc_permission_denied: FEED_WITHDRAWN_COPY,
      bcc_blocked: FEED_WITHDRAWN_COPY,
    },
    "Couldn't load this group's feed. Try again in a moment.",
  );

  const refetchProps = denied ? {} : { onRetry: () => void query.refetch() };
  const nextPageProps = denied ? {} : { onRetry: handleLoadMore };

  // ONLY a first-load failure may replace the feed. A blanket `isError` was
  // true for all three failures and returned here BEFORE reading
  // `data.pages`, so one failed LOAD MORE discarded a feed that had loaded
  // fine. The other two are handled at the foot of the list.
  if (query.isLoadingError) {
    return (
      <div className="py-8">
        <LoadFailure message={failureCopy} {...refetchProps} />
      </div>
    );
  }

  // Past the auto-fetch bound and every page still filtered empty. The
  // server says more exist, so this is not the empty state: the viewer
  // pages on by hand.
  //
  // The block stays mounted while that manual fetch runs and is swapped out
  // only when rows arrive, so keyboard focus stays on the button (the
  // loading state above is for the auto-fetch only). `aria-disabled` +
  // `aria-busy`, not `disabled`: the browser blurs a focused control that
  // turns disabled (same reason as ProfileUnavailable's isBusy, and the
  // home feed's block in #335). handleLoadMore ignores a press while a
  // page loads or waits.
  if (emptyRun) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <p className="bcc-mono text-center text-[11px] text-bcc-text-secondary">
          No posts to show so far.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleLoadMore}
            aria-disabled={isLoadingMore}
            aria-busy={isLoadingMore}
            className={buttonRoleClass("quiet", isLoadingMore)}
          >
            Load more
          </button>
          {isLoadingMore && (
            <span className="text-[var(--bcc-accent-text)]">
              <Spinner size={18} />
            </span>
          )}
        </div>
      </div>
    );
  }

  // An empty claim is about the SERVER having no posts; a failed read
  // does not support it, so it is withheld while in error. Nor does a page
  // the per-viewer filter emptied while more exist (handled above).
  if (items.length === 0 && !query.isError && channel === "ranked") {
    // §21.3 — ranked channel has its own empty copy: the founder-chair
    // hall framing below assumes the whole Hall is quiet, which is
    // wrong when only the ranked channel is. Plain state, no nudge.
    return (
      <div className="bcc-panel mx-auto w-full p-6 text-center">
        <h2 className="bcc-stencil text-2xl text-bcc-text">
          Nothing on the ranked feed yet.
        </h2>
        <p className="mt-2 font-serif text-bcc-text-secondary">
          Ranked posts come from members whose rank and standing allow it.
          Everyone can read along.
        </p>
      </div>
    );
  }

  if (items.length === 0 && !query.isError) {
    // Phase γ retention pass (2026-05-13): rather than the generic
    // "Quiet inside" copy, surface a founder-chair frame when the
    // viewer is a member who can post — turns the empty room from
    // "this place is dead" into "you're early, and the next move is
    // yours." For anonymous viewers / non-members the original copy
    // stands because they can't act on the prompt anyway. On a collection's
    // page a visitor sees only posts shared with everyone, so it says that.
    const visitor =
      groupKind === "nft"
        ? { title: "No public posts yet.", body: "Posts here are for members, unless they’re shared with everyone." }
        : { title: "Quiet inside", body: "Members will write the first chapter here." };
    return (
      <div className="bcc-panel mx-auto w-full p-6 text-center">
        <h2 className="bcc-stencil text-2xl text-bcc-text">
          {canInteract ? emptyHeading(groupKind) : visitor.title}
        </h2>
        <p className="mt-2 font-serif text-bcc-text-secondary">
          {canInteract
            ? emptyBody(groupKind)
            : visitor.body}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {items.map((item) => (
        <GroupFeedItem key={item.id} item={item} canInteract={canInteract} />
      ))}

      {/* A failed REFRESH keeps the posts and localises the recovery; the
          cursor is still coherent so paging stays open. */}
      {query.isRefetchError && <LoadFailure message={failureCopy} {...refetchProps} />}

      {/* Cursor safety: while the NEXT page is failed, LOAD MORE is
          withdrawn so it cannot advance past the page that failed. */}
      {query.isFetchNextPageError ? (
        <LoadFailure message={failureCopy} {...nextPageProps} />
      ) : (
        query.hasNextPage &&
        !denied && (
          // Same as the past-bound block above: the button stays put and
          // keeps focus while the next page loads. `aria-disabled` +
          // `aria-busy`, not `disabled` (the browser blurs a focused
          // control that turns disabled), and a constant name, so the
          // focused button isn't renamed mid-press. handleLoadMore ignores
          // a press while a page loads or waits.
          <div className="mx-auto mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={handleLoadMore}
              aria-disabled={isLoadingMore}
              aria-busy={isLoadingMore}
              className={buttonRoleClass("quiet", isLoadingMore)}
            >
              Load more
            </button>
            {isLoadingMore && (
              <span className="text-[var(--bcc-accent-text)]">
                <Spinner size={18} />
              </span>
            )}
          </div>
        )
      )}

      {/* "End of the feed" is a claim about the SERVER having no more
          posts. A failed next page means we do not know that. */}
      {!query.hasNextPage && !query.isFetchNextPageError && items.length > 0 && (
        <p className="bcc-mono mt-4 text-center text-bcc-text-secondary">
          End of the feed.
        </p>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────
// Empty-feed founder-chair copy — surfaces only when the viewer is a
// member who can post. Tone matches the platform's civic register
// (no exclamation marks, no fake urgency); the goal is "you're early"
// not "engagement bait."
// ──────────────────────────────────────────────────────────────────────

function emptyHeading(kind: GroupDetailResponse["type"]): string {
  switch (kind) {
    case "hall":
      return "Looking for its first shift.";
    case "nft":
      return "Empty room. Your call.";
    case "system":
    case "user":
    default:
      return "First post lands here.";
  }
}

function emptyBody(kind: GroupDetailResponse["type"]): string {
  switch (kind) {
    case "hall":
      return "Nobody's posted in this Hall yet. The first post sets the tone — the rest of the chain sees it when they show up.";
    case "nft":
      return "You hold the gating NFT and you're inside. So is anyone else who qualifies — but the room's quiet. First post sets the tone for the holders.";
    case "system":
    case "user":
    default:
      return "No posts here yet. You're early. The first post on the floor of this room is a permanent piece of its record.";
  }
}

// ──────────────────────────────────────────────────────────────────────
// Memoized row wrapper. `FeedItemCard` may have its own internal state
// (open comments, reaction-rail focus); wrapping with `memo` here means
// a reference-stable `item` skips the re-render. The `FeedItem` from
// React Query's cache IS reference-stable across re-renders unless the
// item actually changed, so default shallow-equality is sufficient.
// ──────────────────────────────────────────────────────────────────────

const GroupFeedItem = memo(function GroupFeedItem({
  item,
  canInteract,
}: {
  item: FeedItem;
  canInteract: boolean;
}) {
  return <FeedItemCard item={item} canInteract={canInteract} />;
});
