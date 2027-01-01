"use client";

/**
 * "Posts from others": what members wrote on this member's profile (E-342).
 *
 * ProfileTabs mounts it only when the server says that this viewer gets the
 * section (`shows_profile_posts`). Who may write, who sees which post and
 * what may be done with it all come with the answer; nothing here decides it.
 *
 * It is made of what the site has: the composer, the post card with its menu
 * and the comment thread. A post here has no page of its own, so its comments
 * open under it, and a bell leads to this section with the post on top.
 */

import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Composer } from "@/components/composer/Composer";
import { FeedItemCard } from "@/components/feed/FeedItemCard";
import { ProfileReadFailure } from "@/components/profile/ProfilePrivateNotice";
import { Skeleton } from "@/components/ui/Skeleton";
import { BUTTON_ROLE } from "@/components/ui/button-roles";
import { useNextPageAfterRefresh } from "@/hooks/useNextPageAfterRefresh";
import { useProfilePrefs } from "@/hooks/useProfilePrefs";
import { profilePostsQueryKey, useProfilePosts } from "@/hooks/useProfilePosts";
import { humanizeCode, isPermissionDenial } from "@/lib/api/errors";
import { shouldWithdrawOnDenial, useDenialGate, useReportDenial } from "@/lib/api/resource-denial";
import { PROFILE_POSTS_COPY, PROFILE_POSTS_PROPOSED_COPY } from "@/lib/copy/profile-posts";
import { focusWhatIsLeft } from "@/lib/dom/focus-after-removal";
import { isAllowed, unlockHint } from "@/lib/permissions";

interface PostsFromOthersPanelProps {
  handle: string;
  displayName: string;
  isOwner: boolean;
  /** The signed-in reader, for the link to their own privacy settings. */
  viewerHandle: string | null;
  /** The post a bell led to, which then comes first. Give the panel a new `key` with it. */
  post: number | null;
}

/** The denial gate, as on the wall: it owns no query, see `lib/api/resource-denial`. */
export function PostsFromOthersPanel(props: PostsFromOthersPanelProps) {
  const gate = useDenialGate(profilePostsQueryKey(props.handle, props.post));
  if (gate.withdrawn) {
    return (
      <div className="py-8">
        <ProfileReadFailure error={gate.cause} message={PROFILE_POSTS_PROPOSED_COPY.loadDenied} />
      </div>
    );
  }
  return <PostsFromOthers {...props} onDenied={gate.withdraw} />;
}

function PostsFromOthers({
  handle,
  displayName,
  isOwner,
  viewerHandle,
  post,
  onDenied,
}: PostsFromOthersPanelProps & { onDenied: (cause?: unknown) => void }) {
  const query = useProfilePosts(handle, post);
  useReportDenial(
    shouldWithdrawOnDenial(query.error, query.isRefetchError, query.data !== undefined),
    onDenied,
    query.error,
  );

  const denied = isPermissionDenial(query.error);
  const { loadMore, isLoadingMore } = useNextPageAfterRefresh({
    listKey: handle,
    isRefreshing: query.isRefetching,
    isFetchingNextPage: query.isFetchingNextPage,
    canLoadMore: query.hasNextPage && !denied,
    fetchNextPage: query.fetchNextPage,
  });

  const first = query.data?.pages[0];
  // What is written stays on the screen, also when the answer changes under
  // it: a third post today, or the owner switching the section off.
  const [hasDraft, setHasDraft] = useState(false);
  const showForm = first !== undefined && !isOwner && (isAllowed(first.permissions, "can_write") || hasDraft);

  // The form goes after the last post of the day, and the focus with it.
  const panelRef = useRef<HTMLDivElement>(null);
  const hadForm = useRef(false);
  useEffect(() => {
    if (hadForm.current && !showForm) focusWhatIsLeft([], panelRef.current);
    hadForm.current = showForm;
  }, [showForm]);

  const failure = (onRetry: () => void) => (
    <ProfileReadFailure
      error={query.error}
      message={humanizeCode(
        query.error,
        {
          bcc_unauthorized: PROFILE_POSTS_PROPOSED_COPY.loadSignIn,
          bcc_rate_limited: PROFILE_POSTS_PROPOSED_COPY.loadTooFast,
          bcc_forbidden: PROFILE_POSTS_PROPOSED_COPY.loadDenied,
          bcc_permission_denied: PROFILE_POSTS_PROPOSED_COPY.loadDenied,
        },
        PROFILE_POSTS_PROPOSED_COPY.loadFailed,
      )}
      {...(denied ? {} : { onRetry })}
    />
  );

  if (query.isLoadingError) {
    return <div className="py-8">{failure(() => void query.refetch())}</div>;
  }
  if (query.data === undefined || first === undefined) {
    return (
      <div role="status" aria-label={PROFILE_POSTS_PROPOSED_COPY.loading} className="flex flex-col gap-4 py-4">
        <Skeleton className="h-28" count={2} />
      </div>
    );
  }

  const items = query.data.pages.flatMap((page) => page.items);
  const linked = items.find((item) => item.id === first.linked_id);
  const hint = isOwner || showForm ? null : unlockHint(first.permissions, "can_write");

  return (
    <div ref={panelRef} tabIndex={-1} className="flex flex-col gap-4 py-4 focus:outline-none">
      {post !== null && first.linked_id === null && <Note>{PROFILE_POSTS_PROPOSED_COPY.linkedGone}</Note>}
      {linked !== undefined && (
        <FeedItemCard key={linked.id} item={linked} marker={PROFILE_POSTS_COPY.fromBell} />
      )}

      {isOwner && first.posting_enabled && <OwnProfileLine handle={handle} />}
      {showForm && (
        <Composer
          profile={{ handle, name: displayName, maxLength: first.max_length }}
          onDraftChange={setHasDraft}
        />
      )}
      {hint !== null && (
        <Note>
          <WithPrivacyLink text={hint} viewerHandle={viewerHandle} />
        </Note>
      )}

      {items.map((item) => (item === linked ? null : <FeedItemCard key={item.id} item={item} />))}
      {items.length === 0 && !query.hasNextPage && !query.isError && <Note>{PROFILE_POSTS_COPY.empty}</Note>}

      {query.isRefetchError && failure(() => void query.refetch())}
      {query.isFetchNextPageError
        ? failure(loadMore)
        : query.hasNextPage &&
          !denied && (
            <button
              type="button"
              onClick={loadMore}
              disabled={isLoadingMore}
              className={`${BUTTON_ROLE.quiet} mx-auto mt-4`}
            >
              {isLoadingMore ? "Loading…" : "Load more"}
            </button>
          )}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="bcc-panel p-4 font-serif text-[15px] leading-snug text-bcc-text">{children}</p>;
}

/**
 * On one's own profile. Only while others really can write: the member's own
 * setting isn't in the list's answer, so it is read where the setting is kept.
 */
function OwnProfileLine({ handle }: { handle: string }) {
  const prefs = useProfilePrefs();
  if (prefs.data?.post_visibility !== "members") return null;
  return (
    <p className="border-l-2 border-bcc-accent pl-3 font-serif text-[15px] leading-snug text-bcc-text">
      {PROFILE_POSTS_COPY.ownBefore}
      <PrivacyLink handle={handle}>{PROFILE_POSTS_COPY.ownLink}</PrivacyLink>
      {PROFILE_POSTS_COPY.ownAfter}
    </p>
  );
}

/** The server's sentence as it is; where it names the way to the setting, that part is the link. */
function WithPrivacyLink({ text, viewerHandle }: { text: string; viewerHandle: string | null }) {
  const link = PROFILE_POSTS_COPY.writerPrivateLink;
  const at = text.indexOf(link);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <PrivacyLink handle={viewerHandle ?? "me"}>{link}</PrivacyLink>
      {text.slice(at + link.length)}
    </>
  );
}

function PrivacyLink({ handle, children }: { handle: string; children: ReactNode }) {
  return (
    <Link
      href={`/u/${encodeURIComponent(handle)}?tab=privacy` as Route}
      className="relative underline underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-3 before:content-['']"
    >
      {children}
    </Link>
  );
}
