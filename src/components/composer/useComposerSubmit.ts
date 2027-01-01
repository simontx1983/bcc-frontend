"use client";

/**
 * useInlineComposerSubmit — the inline composer's mutation
 * orchestration: the status / photo / GIF submit pipelines, the
 * chained §4.18 alt-text write, and the shared error humanization.
 * Extracted from Composer.tsx (Phase 3.3 god-component split);
 * logic unchanged. State stays in useComposerState — this module
 * only owns "send it and recover from failure."
 */

import {
  useCreateGifPostMutation,
  useCreatePhotoPostMutation,
  useCreatePostMutation,
} from "@/hooks/useCreatePost";
import { useCreateProfilePostMutation } from "@/hooks/useProfilePosts";
import { useSetPhotoAltMutation } from "@/hooks/useSetPhotoAlt";
import { captureAnalyticsEvent } from "@/lib/analytics/posthog";
import { ACCOUNT_SUSPENDED_COPY, humanizeCode, retryAfterSeconds } from "@/lib/api/errors";
import { exactPhotoId } from "@/lib/api/photo-id";
import {
  BccApiError,
  type CreateGifPostResponse,
  type CreatePhotoPostResponse,
  type CreatePostResponse,
  type GiphySearchResult,
  type GroupPostVisibility,
  type HallFeedChannel,
  type RankedFeedDenyReason,
} from "@/lib/api/types";
import { PROFILE_POSTS_COPY } from "@/lib/copy/profile-posts";
import { formatWaitDuration } from "@/lib/format";

/** The profile a post is written on (E-342), when it isn't the writer's own. */
export interface ProfilePostTarget {
  handle: string;
  name: string;
  /** The server's limit for such a post. */
  maxLength: number;
}

interface UseInlineComposerSubmitArgs {
  /** When present, the text goes on that member's profile. Text only. */
  profile?: ProfilePostTarget | undefined;
  /**
   * §4.7.6 — when present, every submit (status / photo / GIF) carries
   * `group_id` so the post lands inside that group's wall. Membership
   * is enforced server-side.
   */
  groupId: number | undefined;
  /** §4.7.6 group-post visibility — only sent when groupId is present. */
  visibility: GroupPostVisibility;
  /**
   * §21.3 (v1.62) — Hall feed channel. `"ranked"` travels on the wire
   * only when the composer is group-scoped; the server owns the
   * Journeyman+/tier gate (403 `bcc_forbidden` + `data.reason`).
   * `undefined`/"main" keeps the payload byte-identical to today.
   */
  hallFeed: HallFeedChannel | undefined;
  /**
   * When present, a status submit carries `target_page_id` so the post
   * lands on that validator page's feed. Text only, so photo and GIF
   * submits never carry it. Operator status is enforced server-side.
   */
  pageId: number | undefined;
  /**
   * §3.3.9 alt text — read at photo-success time so the chained §4.18
   * PATCH carries whatever the author had typed when the upload landed.
   */
  altText: string;
  /**
   * Each success callback receives the new post's activity id (`act_id`
   * from the create response), so the composer can link to it (F-258
   * M6). `/post/{act_id}` is the numeric permalink the `/post/[id]`
   * page serves; the `feed_<n>` wire id matches no `GET /feed/{id}`
   * route. Null when the server sent no usable id.
   */
  onStatusSuccess: (actId: number | null) => void;
  onPhotoSuccess: (actId: number | null) => void;
  onGifSuccess: (actId: number | null) => void;
  onError: (message: string) => void;
}

export interface InlineComposerSubmitPayload {
  trimmed: string;
  attachedFile: File | null;
  selectedGif: GiphySearchResult | null;
}

export function useInlineComposerSubmit({
  profile,
  groupId,
  visibility,
  hallFeed,
  pageId,
  altText,
  onStatusSuccess,
  onPhotoSuccess,
  onGifSuccess,
  onError,
}: UseInlineComposerSubmitArgs) {
  const statusMutation = useCreatePostMutation({
    onSuccess: (response) => {
      capturePostPublished("status", groupId !== undefined, visibility, hallFeed);
      onStatusSuccess(createdPostActId(response));
    },
    onError: (err) => onError(humanizeError(err)),
  });

  // No id for the "View post" link: such a post has no page of its own.
  const profileMutation = useCreateProfilePostMutation({
    onSuccess: () => onStatusSuccess(null),
    onError: (err) => onError(humanizeProfilePostError(err, profile?.name ?? "")),
  });

  // §3.3.9 / §4.18 alt-text writer. Fired after the photo upload
  // returns its `photo_id`. Fire-and-forget by design — if the alt
  // POST fails we surface a non-blocking inline note but the post
  // itself stays published. The user can re-set alt later via the
  // same endpoint (Phase 2 surface; not built yet).
  const onAltTextNotSaved = () =>
    onError("Photo posted, but we couldn't save your alt text. You can edit the photo to try again.");
  const photoAltMutation = useSetPhotoAltMutation({ onError: onAltTextNotSaved });

  const photoMutation = useCreatePhotoPostMutation({
    onSuccess: (response) => {
      const cleanedAlt = altText.trim();
      const photoId = exactPhotoId(response.photo_id);
      if (cleanedAlt !== "" && photoId !== null) {
        photoAltMutation.mutate({ pho_id: photoId, alt: cleanedAlt });
      }
      capturePostPublished("photo", groupId !== undefined, visibility, hallFeed);
      onPhotoSuccess(createdPostActId(response));
      // No exact id: never write the text to a guessed photo. Said after the
      // success callback, which clears the note.
      if (cleanedAlt !== "" && photoId === null) onAltTextNotSaved();
    },
    onError: (err) => onError(humanizeError(err)),
  });

  const gifMutation = useCreateGifPostMutation({
    onSuccess: (response) => {
      capturePostPublished("gif", groupId !== undefined, visibility, hallFeed);
      onGifSuccess(createdPostActId(response));
    },
    onError: (err) => onError(humanizeError(err)),
  });

  const isPending =
    statusMutation.isPending || photoMutation.isPending || gifMutation.isPending || profileMutation.isPending;

  // §4.7.6 — when this composer is mounted on a group page, every
  // submit carries `group_id` so the post lands inside that group's
  // wall. The mutation hooks invalidate the per-group feed query
  // (in addition to the global feed roots) so the new post surfaces
  // on /groups/[slug] without a manual refetch. `group_id` is
  // omitted from the payload entirely when undefined to keep the
  // wire body identical to today for non-group submits.
  // §21.3 — the ranked channel marker rides only on group-scoped
  // submits ("main" is spelled by omission; the endpoint wrappers drop
  // anything that isn't the literal "ranked" anyway).
  const groupScope =
    groupId !== undefined
      ? {
          group_id: groupId,
          visibility,
          ...(hallFeed === "ranked" ? { hall_feed: hallFeed } : {}),
        }
      : {};

  const submit = ({
    trimmed,
    attachedFile,
    selectedGif,
  }: InlineComposerSubmitPayload): void => {
    if (profile !== undefined) {
      profileMutation.mutate({ handle: profile.handle, body: trimmed });
    } else if (selectedGif !== null) {
      gifMutation.mutate({
        url: selectedGif.url,
        caption: trimmed,
        ...groupScope,
      });
    } else if (attachedFile !== null) {
      photoMutation.mutate({
        file: attachedFile,
        caption: trimmed,
        ...groupScope,
      });
    } else {
      statusMutation.mutate({
        content: trimmed,
        ...groupScope,
        ...(pageId !== undefined ? { target_page_id: pageId } : {}),
      });
    }
  };

  return { isPending, submit };
}

/**
 * The new post's id for its `/post/{id}` link (PostedNotice), or null: a
 * missing or malformed id links nowhere. CreatePostResponse is a union
 * (status / review / blog) and only the status shape carries `act_id`.
 * Shared by the inline composer and the modal StatusForm.
 */
function createdPostActId(
  response: CreatePostResponse | CreatePhotoPostResponse | CreateGifPostResponse,
): number | null {
  const actId = "act_id" in response ? response.act_id : null;
  return typeof actId === "number" && Number.isInteger(actId) && actId > 0 ? actId : null;
}

function capturePostPublished(
  postType: "status" | "photo" | "gif",
  isGroupPost: boolean,
  visibility: GroupPostVisibility,
  hallFeed: HallFeedChannel | undefined,
) {
  captureAnalyticsEvent("post_published", {
    post_type: postType,
    is_group_post: isGroupPost,
    visibility,
    feed_channel: hallFeed ?? "main",
  });
}

/**
 * §21.3 — ranked-channel deny copy, keyed on the stable machine
 * `data.reason` of a `bcc_forbidden` 403 (§γ: never the message text).
 * Plain state descriptions; no cadence pressure. Keyed on the contract
 * union so a new server reason is a compile-time hole here.
 */
const RANKED_FEED_DENY_COPY: Record<RankedFeedDenyReason, string> = {
  suspended: ACCOUNT_SUSPENDED_COPY,
  new_member: "Reach Journeyman rank to post in the ranked feed.",
  below_journeyman: "Reach Journeyman rank to post in the ranked feed.",
  below_neutral:
    "Your standing must be Neutral or better to post in the ranked feed.",
  in_recovery:
    "Ranked-feed posting is paused while your rank is in recovery.",
};

function isRankedFeedDenyReason(value: unknown): value is RankedFeedDenyReason {
  return typeof value === "string" && value in RANKED_FEED_DENY_COPY;
}

/**
 * Why a post on somebody's profile wasn't taken. The server names the reason
 * in `data.reason_code`; everything else gets the one sentence, which also
 * says that the text is safe.
 */
function humanizeProfilePostError(err: unknown, name: string): string {
  switch (err instanceof BccApiError ? err.data?.["reason_code"] : undefined) {
    case "owner_closed":
      return PROFILE_POSTS_COPY.ownerClosed(name);
    case "writer_private":
      return PROFILE_POSTS_COPY.writerPrivate;
    case "profile_limit":
      return PROFILE_POSTS_COPY.profileLimit;
    case "daily_limit":
      return PROFILE_POSTS_COPY.dailyLimit;
    default:
      // A suspended account has its own sentence, the same on every form.
      return humanizeCode(err, {}, PROFILE_POSTS_COPY.notSent);
  }
}

/**
 * Map BCC API error codes to user-readable strings for the composer
 * surface. Exported so sibling composer forms can share the same
 * humanization.
 */
export function humanizeError(err: unknown): string {
  // §21.3 — a ranked-channel 403 carries a stable `data.reason`
  // (RankedFeedDenyReason). Branch on the machine reason before the
  // generic bcc_forbidden copy so the operator learns WHICH gate held.
  if (err instanceof BccApiError && err.code === "bcc_forbidden") {
    const reason = err.data?.["reason"];
    if (isRankedFeedDenyReason(reason)) {
      return RANKED_FEED_DENY_COPY[reason];
    }
    // A page post refused because the viewer no longer operates the
    // validator. The generic copy below describes an unlock, which this
    // is not. Same wording as the announcement composer's refusal.
    if (err.data?.["reason_code"] === "not_claimer") {
      return "You're not the verified operator of this validator any more.";
    }
  }
  // `bcc_too_many_mentions` carries a structured `data.max` we want to
  // surface in the copy, so it needs its own branch before falling into
  // the helper's static copy map.
  if (err instanceof BccApiError && err.code === "bcc_too_many_mentions") {
    const maxRaw = err.data?.["max"];
    const max = typeof maxRaw === "number" ? maxRaw : null;
    return max !== null
      ? `Too many mentions — please mention up to ${max} people per post.`
      : "Too many mentions in this post. Trim some and try again.";
  }
  const wait = retryAfterSeconds(err);
  return humanizeCode(
    err,
    {
      bcc_unauthorized: "Sign in to post.",
      bcc_forbidden:
        // cadence-pressure-guard:allow — unlock-requirement explanation on a denied action, not a schedule nudge
        "You haven't unlocked this yet — keep watching cards and writing on the Floor.",
      bcc_invalid_request: "That post can't be sent — check the content.",
      // Per §3.3.12 — the server intentionally hides which user failed
      // which check (privacy posture). The `user_id` in `data` is for
      // telemetry only and is never user-visible.
      bcc_invalid_mention_target:
        "Couldn't mention that user. Try removing the mention and posting again.",
      bcc_rate_limited: `Your post wasn't sent. ${
        wait === null ? "Try again in a few minutes" : `You can post again in ${formatWaitDuration(wait)}`
      }.`,
      bcc_unavailable: "Posts are temporarily unavailable. Try again shortly.",
    },
    "Couldn't send your post. Try again.",
  );
}
