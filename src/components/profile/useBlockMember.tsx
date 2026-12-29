"use client";

/**
 * useBlockMember — block or unblock a member, from the "more" menu of their
 * page (MemberMoreActions, §K1) or of a conversation with them
 * (ConversationMoreMenu). The hook holds the state, the question and
 * the lines; the menu draws the item.
 *
 * Server-driven state via `viewer_blocking` on the user view-model. A
 * confirmation dialog gates the *block* direction; unblock is one tap,
 * mirrored locally for instant feedback and rolled back on error.
 *
 * `item` is null when the viewer can't block (anonymous / self / disabled
 * by tier).
 *
 * F-261 (audit M16): the confirm is the house ConfirmDialog, saying what a
 * block does on the server (BLOCK_COPY). The menu closes on a press, so the
 * state shows as a line under the header's buttons: "Blocked @x." for as long
 * as it holds, "Unblocked @x." when it ends. The same line is read out.
 * Either way the profile page is refreshed (router.refresh()), so its
 * server-rendered parts, such as Message, catch up.
 */

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import type { HeaderMenuItem } from "@/components/detail/HeaderMoreMenu";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useBlockUser, useUnblockUser } from "@/hooks/useBlocks";
import type { MemberProfile } from "@/lib/api/types";
import { BccApiError } from "@/lib/api/types";

/**
 * What a block does, each line matching the server:
 *  - posts: the feeds drop authors blocked in either direction
 *    (FeedRankingService::dropMutuallyBlockedAuthors);
 *  - messages: the send gate refuses a mutual block either way
 *    (MessagesService, PeepSoBlockRepository::isMutuallyBlocked);
 *  - watching: a new block removes follows in BOTH directions, and
 *    unblocking restores none (F-29; MyBlocksEndpoint → severFollowsBetween);
 *  - profile: a block doesn't close it, only "Who can see my profile" does.
 */
export const BLOCK_COPY = {
  title: (handle: string) => `Block @${handle}?`,
  body:
    "You won't see each other's posts in your feeds, and neither of you can message the other. " +
    "Any watching between you stops, and unblocking won't bring it back. " +
    "They can still open your profile if its setting allows it.",
  confirm: "Block",
  cancel: "Cancel",
  retry: "Try again",
  blocked: (handle: string) => `Blocked @${handle}.`,
  unblocked: (handle: string) => `Unblocked @${handle}.`,
} as const;

function failureCopy(err: unknown, verb: "block" | "unblock"): string {
  return err instanceof BccApiError && err.code === "bcc_rate_limited"
    ? `Slow down — too many ${verb} attempts. Wait a minute.`
    : verb === "block"
      ? "Couldn't block. Try again."
      : "Couldn't unblock. Try again.";
}

export function useBlockMember(
  profile: Pick<MemberProfile, "user_id" | "handle" | "viewer_blocking">,
  canBlock: boolean,
): {
  /** The menu's item; null when this viewer can't block this member. */
  item: HeaderMenuItem | null;
  /** The question and the lines. Render them outside the menu. */
  after: ReactNode;
} {
  const router = useRouter();
  const [optimisticBlocking, setOptimisticBlocking] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [justUnblocked, setJustUnblocked] = useState(false);

  const blocking = optimisticBlocking ?? profile.viewer_blocking;

  const blockMutation = useBlockUser();
  const unblockMutation = useUnblockUser({
    onError: (err) => {
      setOptimisticBlocking(true);
      setErrorMessage(failureCopy(err, "unblock"));
    },
  });

  if (!canBlock) return { item: null, after: null };

  const pending = blockMutation.isPending || unblockMutation.isPending;

  const handleClick = () => {
    // The item stays reachable while a request runs, so a second press is
    // ignored here.
    if (pending) return;
    setErrorMessage(null);
    if (blocking) {
      setOptimisticBlocking(false);
      unblockMutation.mutate(profile.user_id, {
        onSuccess: () => {
          setJustUnblocked(true);
          router.refresh();
        },
      });
    } else {
      setDialogError(null);
      setConfirming(true);
    }
  };

  const confirmBlock = () => {
    setDialogError(null);
    blockMutation.mutate(profile.user_id, {
      onSuccess: () => {
        setOptimisticBlocking(true);
        setJustUnblocked(false);
        setConfirming(false);
        router.refresh();
      },
      onError: (err) => setDialogError(failureCopy(err, "block")),
    });
  };

  // The old line stands until the server has answered.
  const line =
    blocking || unblockMutation.isPending
      ? BLOCK_COPY.blocked(profile.handle)
      : justUnblocked
        ? BLOCK_COPY.unblocked(profile.handle)
        : null;

  return {
    item: {
      id: "block",
      label: pending ? "WORKING…" : blocking ? "UNBLOCK" : "BLOCK",
      // Says whom it acts on, and starts with the visible word, so a
      // voice-control "click block" still matches (F-264).
      ariaLabel: pending ? undefined : `${blocking ? "Unblock" : "Block"} @${profile.handle}`,
      busy: pending,
      onSelect: handleClick,
    },
    after: (
      <>
        {/* `<p>`s, which the header's row puts under itself (DetailLayout,
            HEADER_ACTIONS). The status line is mounted empty, so what is put
            into it is read out; out of the layout while empty. */}
        <p
          role="status"
          className="bcc-mono text-[11px] leading-snug tracking-[0.06em] text-bcc-text-secondary empty:absolute"
        >
          {line}
        </p>
        {errorMessage !== null && (
          <p role="alert" className="bcc-mono text-[11px] leading-snug tracking-[0.06em] text-bcc-text-error">
            {errorMessage}
          </p>
        )}
        {confirming && (
          <ConfirmDialog
            title={BLOCK_COPY.title(profile.handle)}
            body={BLOCK_COPY.body}
            confirmLabel={BLOCK_COPY.confirm}
            cancelLabel={BLOCK_COPY.cancel}
            retryLabel={BLOCK_COPY.retry}
            errorMessage={dialogError}
            pending={blockMutation.isPending}
            onConfirm={confirmBlock}
            onCancel={() => {
              setConfirming(false);
              setDialogError(null);
            }}
          />
        )}
      </>
    ),
  };
}
