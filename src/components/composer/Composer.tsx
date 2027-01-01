"use client";

/**
 * Composer — §D1 unified content-creation surface.
 *
 * Single component, two variants, two modes (v1.5):
 *
 *   variants:  "inline" | "modal"
 *   modes:     "status" | "review"
 *
 * Variant is presentation only. State + submit pipelines are identical
 * across both — no forks. The inline variant renders directly on the
 * Floor (and on a viewer's own per-user wall) for authed viewers; the
 * modal variant is launched from action entry points (today:
 * ReviewCallout) with the right defaultMode + reviewTargetId pre-set.
 *
 *   ┌──────── strict scope rule ──────────────────────────────────────┐
 *   │ The Composer handles content creation only. Pull, Endorse, and │
 *   │ Dispute are NOT modes here — they're either one-click signals  │
 *   │ (pull, endorse) or context-bound flows (dispute) with their    │
 *   │ own UX shape. Adding them back would dilute the surface.       │
 *   └────────────────────────────────────────────────────────────────┘
 *
 * v1.5 changes:
 *   - The inline variant is no longer a cream-panel form with mode
 *     tabs. It's a quiet single-line idle row in the dark feed flow
 *     that expands on focus into a textarea + Publish + close-X.
 *     Phillip's framing: "the collapsed state should almost feel
 *     like a thought waiting to happen." PeepSo provides the
 *     storage primitive (peepso_activities) underneath; BCC owns
 *     the entire frontend identity.
 *   - The Blog tab is gone from this surface. Long-form lives on the
 *     author's Blog tab CREATE sub-tab
 *     (`/u/{handle}?tab=blog&blogsub=create`). Once a status post
 *     passes STATUS_POST_MAX_LENGTH, both status composers offer to
 *     move it there (LongFormOffer): text, plus the first photo as the
 *     cover. Group-scoped composers don't offer it.
 *
 * Review-mode contract (modal variant only in V1):
 *   - REQUIRES reviewTargetId (numeric page id) + reviewTargetName
 *   - Renders a "Reviewing @handle" header + locks the target (no
 *     mid-composer target switching in V1)
 *   - Adds a grade picker (trust / caution)
 *
 * Cache: each submit path invalidates the feed + highlights query
 * roots so a refetch surfaces the new post via the canonical
 * FeedRankingService hydration. No optimistic insert.
 */

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { counterToneClass } from "@/lib/counter-tone";
import { useCreatePostMutation } from "@/hooks/useCreatePost";
import { PhotoIcon } from "@/components/feed/actionIcons";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { Avatar } from "@/components/identity/Avatar";
import { DiscardPostDialog } from "@/components/composer/DiscardPostDialog";
import { GifPicker } from "@/components/composer/GifPicker";
import { LongFormOffer } from "@/components/composer/LongFormOffer";
import { MentionPopover } from "@/components/composer/MentionPopover";
import { PhotoPicker, REMOVE_AREA } from "@/components/composer/PhotoPicker";
import { PostOrArticle } from "@/components/composer/PostOrArticle";
import { PostAudienceMenu, type PostAudienceOption } from "@/components/composer/PostAudienceMenu";
import {
  COMPOSER_PROMPTS,
  MENTION_LISTBOX_ID,
  useComposerState,
} from "@/components/composer/useComposerState";
import { PostedNotice } from "@/components/composer/PostedNotice";
import { useMoveToArticle } from "@/components/composer/useMoveToArticle";
import { humanizeError, type ProfilePostTarget } from "@/components/composer/useComposerSubmit";
import { RankChip } from "@/components/profile/RankChip";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { DisabledReason } from "@/components/ui/DisabledReason";
import { Spinner } from "@/components/ui/Spinner";
import { buttonRoleClass } from "@/components/ui/button-roles";
import { cautionChoice, humanizeReviewError } from "@/components/composer/review-error-copy";
import { createReview } from "@/lib/api/posts-endpoints";
import { PROFILE_POSTS_COPY } from "@/lib/copy/profile-posts";
import { imageAccept } from "@/lib/images/prepare-image";
import {
  MENTIONS_PER_POST_MAX,
  REVIEW_BODY_MAX_LENGTH,
  STATUS_POST_MAX_LENGTH,
  type HallFeedChannel,
  type PointsPermissionEntry,
  type ReputationTier,
  type GroupPostVisibility,
  type ReviewGrade,
} from "@/lib/api/types";
import { CARD_REVIEWS_QUERY_KEY_ROOT } from "@/hooks/useCardTabs";
import { FEED_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { HIGHLIGHTS_QUERY_KEY } from "@/hooks/useHighlights";
import {
  USER_ACTIVITY_QUERY_KEY_ROOT,
  USER_REVIEWS_QUERY_KEY_ROOT,
} from "@/hooks/useUserActivity";

/**
 * A text field that grows with its text and scrolls once it is at its
 * `max-h`. `rows` no longer counts then, so each field also names its
 * smallest height (`min-h-[…lh…]`: the same rows, plus padding and edge).
 * A browser without `field-sizing` keeps the fixed field of `rows` lines.
 */
const GROWS = "[field-sizing:content]";

/**
 * The 44×44 tap area of the photo and GIF buttons. It starts at the button's
 * left edge: the form cuts off what goes past its own, and the next button's
 * area begins where this one ends.
 */
const ATTACH_AREA =
  "relative before:absolute before:left-0 before:top-1/2 before:h-11 before:w-11 before:-translate-y-1/2 before:content-['']";

export type ComposerMode = "status" | "review";

export type ComposerVariant = "inline" | "modal";

export interface ComposerProps {
  /** Default tab. Inline variant always uses "status"; modal accepts both. */
  defaultMode?: ComposerMode;
  /** Review mode (entity target) — the page id being reviewed. Ignored otherwise. */
  reviewTargetId?: number;
  /**
   * Review mode (member target, Slice 2) — the user_id of the member being
   * reviewed. Mutually exclusive with reviewTargetId; when > 0 the review is
   * submitted with target_kind=user_profile and the server resolves the
   * self-page. Ignored otherwise.
   */
  reviewTargetUserId?: number;
  /** Required for review mode — the name shown in the "Reviewing @x" header. */
  reviewTargetName?: string;
  /** Review mode: `permissions.can_review_caution` of the target's card. Absent = not asked. */
  cautionPermission?: PointsPermissionEntry | null | undefined;
  /** "inline" embeds in the page; "modal" wraps in a fixed-position overlay with backdrop + close. */
  variant?: ComposerVariant;
  /** Called on dismiss + on success. Required when variant === "modal"; inline callers pass it when they're hosting the composer inside their own Dialog (e.g. the New Post modal — see NewPostTrigger). */
  onClose?: () => void;
  /**
   * Inline variant only — mounts already expanded (textarea visible)
   * instead of the idle collapsed row. Used by NewPostTrigger's modal
   * and by the homepage's own `?compose=1` deep link (e.g. after a
   * guest signs in from the New Post redirect).
   */
  startExpanded?: boolean;
  /**
   * Inline variant only — drops the homepage-specific outer margin/
   * page-gutter since a host container (e.g. Dialog) already supplies
   * width/inset. Independent of `startExpanded`: the homepage's
   * `?compose=1` deep link wants startExpanded WITHOUT hosted (it's
   * still laid out on the page, not inside a modal). Used by
   * NewPostTrigger's modal.
   */
  hosted?: boolean;
  /**
   * Inline variant only — told whether the composer holds a draft (text,
   * a photo or a GIF) whenever that changes. A HOST that can dismiss the
   * composer on its own (NewPostTrigger's Dialog: Esc, backdrop) uses it
   * to ask before throwing the draft away (H3).
   */
  onDraftChange?: (hasDraft: boolean) => void;
  /**
   * Called with the new post's activity id (null when the server sent
   * no usable one) on a successful post, just before `onClose`; it links
   * as `/post/{actId}`. Inline variant only: the modal is the review
   * dialog (F-561: review-only), and a review is not a post with a
   * permalink of its own here.
   * A host that closes on success (NewPostTrigger's Dialog) unmounts the
   * composer's own "Posted" line, so it shows its own from this.
   */
  onPosted?: (actId: number | null) => void;
  /**
   * Modal variant only: called when a review was posted, just before
   * `onClose`. The window closes with it, so the page it was opened from
   * says that it worked.
   */
  onReviewPosted?: () => void;
  /**
   * Inline-variant props for the collapsed-row identity treatment.
   * All optional — when missing, the composer falls back to a quiet
   * initial-letter placeholder. Server-resolved per §A2 (the Floor
   * page SSR-fetches MemberProfile and threads it through; ActivityPanel
   * may omit and accept the fallback).
   */
  viewerAvatarUrl?: string | undefined;
  viewerHandle?: string | undefined;
  viewerDisplayName?: string | null | undefined;
  /**
   * §C1 card-tier slug + pre-rendered tier/rank labels for the
   * collapsed card's identity header (avatar + RankChip). Sourced
   * from the same MemberProfile fields the old FloorBriefing
   * IdentityRow used. Omitted entirely → header renders avatar +
   * name only, no RankChip.
   */
  viewerReputationTier?: ReputationTier | undefined;
  viewerTierLabel?: string | null | undefined;
  viewerRankLabel?: string | undefined;
  /**
   * §4.7.6 — when present and > 0, posts authored from this composer
   * land inside that PeepSo group's wall (server sets `peepso_group_id`
   * post-meta + validates the viewer is an active member). Used by
   * `/groups/[slug]` to host an in-context composer above the group
   * feed. When omitted / 0, posts go to the viewer's own wall (the
   * default Floor / per-user-wall behavior). A group-scoped composer
   * never offers the long-form blog handoff — blogs can't target a
   * group yet (see isLongFormHandoffAvailable).
   */
  groupId?: number;
  /**
   * When present and > 0, posts from this composer are written for that
   * validator page: the submit carries `target_page_id`, so the post also
   * shows on the page's feed. TEXT ONLY — photo, GIF and the attachment
   * stubs are not offered. The server enforces that the viewer is the
   * page's current operator; the caller mounts this only on
   * `card.page_stream.can_post`. A positive `groupId` wins if both are
   * passed, because the server refuses the pair.
   */
  pageId?: number;
  /**
   * When present, what is written goes on THIS member's profile instead of
   * the writer's own (E-342). Plain text only, and the field always stands
   * open, without the writer's picture above it. The server decides who may
   * write; the caller mounts this only on `permissions.can_write`.
   */
  profile?: ProfilePostTarget;
  /**
   * Optional one-line scope label rendered as a kicker above the
   * collapsed placeholder when `groupId` or `pageId` is set (e.g. "POST
   * IN HOLDERS: JUPPETS"). Server-pinned text per §A2 / §L5; when omitted
   * the composer falls back to the bare placeholder.
   */
  groupScopeLabel?: string;
  /**
   * CL-FN06 — the group detail's `can_use_public_all`: may THIS viewer
   * pick `visibility=public_all` here? `false` locks the "Everyone"
   * choice and says why (§N7 — gated actions stay visible). Absent/undefined = pre-CL-FN06 backend (no server
   * gate) → option stays enabled, matching that backend's behavior.
   * The server enforces authoritatively either way (403 reject).
   */
  canUsePublicAll?: boolean | undefined;
  /**
   * §21.3 (v1.62) — Hall feed channel for group-scoped submits.
   * `"ranked"` posts into the Hall's ranked feed (server-gated:
   * Journeyman+ AND tier ≥ Neutral; 403 `bcc_forbidden` +
   * `data.reason` otherwise). Omit / "main" = today's behavior.
   * Only meaningful together with `groupId` on a Hall.
   */
  hallFeed?: HallFeedChannel | undefined;
}

// ─────────────────────────────────────────────────────────────────────
// Outer shell: variant-aware wrapper.
//
// Inline variant: dark-flow collapsed-idle composer. Status-only.
// Modal variant: cream-panel form with mode tabs + ESC close.
// ─────────────────────────────────────────────────────────────────────

export function Composer({
  defaultMode = "status",
  reviewTargetId,
  reviewTargetUserId,
  reviewTargetName,
  cautionPermission,
  variant = "inline",
  onClose,
  startExpanded,
  hosted,
  onDraftChange,
  onPosted,
  onReviewPosted,
  viewerAvatarUrl,
  viewerHandle,
  viewerDisplayName,
  viewerReputationTier,
  viewerTierLabel,
  viewerRankLabel,
  groupId,
  pageId,
  profile,
  groupScopeLabel,
  canUsePublicAll,
  hallFeed,
}: ComposerProps) {
  // Review tab is only available when a target (entity page OR member) is
  // supplied. Fail closed.
  const hasEntityTarget =
    typeof reviewTargetId === "number" && reviewTargetId > 0;
  const hasMemberTarget =
    typeof reviewTargetUserId === "number" && reviewTargetUserId > 0;
  const reviewAvailable =
    (hasEntityTarget || hasMemberTarget) &&
    typeof reviewTargetName === "string" &&
    reviewTargetName.length > 0;

  // Normalize groupId once: any non-positive value (undefined, 0,
  // negative) collapses to undefined so the InlineStatusComposer's
  // membership-required code path stays binary.
  const scopedGroupId = typeof groupId === "number" && groupId > 0 ? groupId : undefined;
  const scopedPageId =
    scopedGroupId === undefined && typeof pageId === "number" && pageId > 0
      ? pageId
      : undefined;

  if (variant === "inline") {
    // Inline is status-only by design (v1.5). Review uses the modal
    // variant; long-form lives on the author's blog tab CREATE
    // sub-tab, offered by LongFormOffer once a post is over the limit.
    return (
      <InlineStatusComposer
        viewerAvatarUrl={viewerAvatarUrl}
        viewerHandle={viewerHandle}
        viewerDisplayName={viewerDisplayName ?? null}
        viewerReputationTier={viewerReputationTier ?? "neutral"}
        viewerTierLabel={viewerTierLabel ?? "Neutral"}
        viewerRankLabel={viewerRankLabel ?? ""}
        groupId={scopedGroupId}
        pageId={scopedPageId}
        profile={profile}
        groupScopeLabel={groupScopeLabel}
        canUsePublicAll={canUsePublicAll}
        hallFeed={hallFeed}
        startExpanded={startExpanded}
        hosted={hosted}
        onClose={onClose}
        onDraftChange={onDraftChange}
        onPosted={onPosted}
      />
    );
  }

  // Modal variant — keeps the existing cardstock-panel form for review
  // composer flows + any future status-from-modal paths.
  const initialMode: ComposerMode =
    defaultMode === "review" && !reviewAvailable ? "status" : defaultMode;

  return (
    <ModalComposerShell
      title={
        initialMode === "review" && reviewAvailable
          ? `Write a review of ${reviewTargetName ?? ""}`
          : "Compose"
      }
      onClose={onClose ?? noop}
      onReviewPosted={onReviewPosted}
      initialMode={initialMode}
      reviewTargetId={reviewAvailable && hasEntityTarget ? reviewTargetId : undefined}
      reviewTargetUserId={reviewAvailable && hasMemberTarget ? reviewTargetUserId : undefined}
      reviewTargetName={reviewAvailable ? reviewTargetName : undefined}
      cautionPermission={cautionPermission}
      reviewAvailable={reviewAvailable}
    />
  );
}

// F-249 (H3 follow-up): the modal composer's Dialog closed on Esc, a
// backdrop tap or the corner X straight away, unmounting the form and
// losing a written review (or a status) with no warning. Same guard as
// the New Post dialog (NewPostTrigger): the active form reports whether
// it holds a draft; with one, closing asks "Discard this post?" first.
// A successful submit still closes directly.
function ModalComposerShell({
  title,
  onClose,
  ...core
}: { title: string; onClose: () => void } & Omit<ModalCoreProps, "onSubmitSuccess" | "onDraftChange">) {
  const [hasDraft, setHasDraft] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const requestClose = useCallback(() => {
    if (hasDraft) {
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  }, [hasDraft, onClose]);

  return (
    <>
      <Dialog title={title} onClose={requestClose} panelClassName="max-w-2xl flex flex-col gap-3">
        <ModalCore {...core} onSubmitSuccess={onClose} onDraftChange={setHasDraft} />
      </Dialog>
      {confirmingDiscard && (
        <ConfirmDialog
          title="Discard this post?"
          body="Discard this post? What you've written will be lost."
          confirmLabel="DISCARD"
          cancelLabel="KEEP EDITING"
          pending={false}
          onConfirm={onClose}
          onCancel={() => setConfirmingDiscard(false)}
        />
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// InlineStatusComposer — v1.5 quiet-idle / focused-expanded composer.
//
// Two states:
//   - Collapsed (default): avatar chip + placeholder, sits in the dark
//     feed flow with a faint top/bottom border. Reads as "a thought
//     waiting to happen." Clicking anywhere on the row expands.
//   - Expanded: textarea + char counter + Publish button + close-X,
//     plus the long-form offer once the post is over the limit. The
//     textarea autofocuses on expand.
//
// Click-outside collapses ONLY when the textarea is empty — never lose
// a draft to a stray click. ESC behaves the same. The X button collapses
// and clears, and asks first when there is something to lose.
// ─────────────────────────────────────────────────────────────────────

interface InlineStatusComposerProps {
  viewerAvatarUrl: string | undefined;
  viewerHandle: string | undefined;
  viewerDisplayName: string | null;
  /** §C1 card-tier slug for the identity header's Avatar tint + RankChip rail. */
  viewerReputationTier: ReputationTier;
  /** Pre-rendered §A2 tier display string, sr-only/tooltip only on RankChip. */
  viewerTierLabel: string | null;
  /** Pre-rendered rank display string. Empty → RankChip omitted. */
  viewerRankLabel: string;
  /**
   * §4.7.6 — when present, every submit (status / photo / GIF) carries
   * `group_id` so the post lands inside that group's wall. Membership
   * is enforced server-side; the parent (`GroupFeedSection`) is
   * responsible for not mounting this composer when the viewer isn't
   * a member.
   */
  groupId: number | undefined;
  /** See ComposerProps.pageId. Present means text only. */
  pageId: number | undefined;
  /** See ComposerProps.profile. Present means plain text only. */
  profile: ProfilePostTarget | undefined;
  /** Optional kicker copy rendered above the placeholder when group- or page-scoped. */
  groupScopeLabel: string | undefined;
  /** See ComposerProps.canUsePublicAll (CL-FN06 visibility gate). */
  canUsePublicAll: boolean | undefined;
  /** See ComposerProps.hallFeed (§21.3 ranked Hall channel). */
  hallFeed?: HallFeedChannel | undefined;
  /** See ComposerProps.startExpanded. */
  startExpanded?: boolean | undefined;
  /** See ComposerProps.hosted. */
  hosted?: boolean | undefined;
  /** See ComposerProps.onClose. */
  onClose?: (() => void) | undefined;
  /** See ComposerProps.onDraftChange. */
  onDraftChange?: ((hasDraft: boolean) => void) | undefined;
  /** See ComposerProps.onPosted. */
  onPosted?: ((actId: number | null) => void) | undefined;
}

// Sprint 2 civic prompts + the §3.3.12 mention listbox id moved to
// useComposerState.ts in the Phase 3.3 split — they're part of the
// state machine's vocabulary and are re-imported above for the JSX.

// Seed/wallet-provisioned accounts carry WordPress's default
// display_name == user_login == "u_<handle>". Strip that artifact
// prefix wherever a display name or handle becomes user-facing text.
function stripSeedPrefix(value: string): string {
  return value.startsWith("u_") ? value.slice(2) : value;
}

// Render-only — leaves the rest of the string untouched (no full
// title-casing), so e.g. "tiamiyu" -> "Tiamiyu" but "u_van halen" ->
// "Van halen".
function capitalizeFirst(value: string): string {
  return value === "" ? value : value.charAt(0).toUpperCase() + value.slice(1);
}

// §4.7.6 — who can see a group post. Static copy only; the wire value (`key`)
// is forwarded verbatim and the server owns enforcement.
const VISIBILITY_OPTIONS: ReadonlyArray<{
  key: GroupPostVisibility;
  label: string;
  description: string;
}> = [
  {
    key: "members_only",
    label: "Members only",
    description: "Only members of this community can see this.",
  },
  {
    key: "public_group",
    label: "Community page",
    // F-317 M-gr5: true in every group. Non-members read open and closed
    // groups' pages, but a secret group's page is members-only (§4.7.6),
    // so "anyone can see it" was false there.
    description: "Anyone who can open the community page can see it.",
  },
  {
    key: "public_all",
    label: "Everyone",
    description: "Shows in the community and in the main feed.",
  },
];

/**
 * CL-FN06 — `public_all` is server-gated per viewer. Only an explicit `false`
 * locks it (§N7: visible but inert, with the reason); absent means a
 * pre-CL-FN06 backend with no gate, so the choice stays open there.
 */
function audienceOptions(canUsePublicAll: boolean | undefined): PostAudienceOption<GroupPostVisibility>[] {
  return VISIBILITY_OPTIONS.map((option) => ({
    ...option,
    lockedReason:
      option.key === "public_all" && canUsePublicAll === false
        ? "Only community leaders can post to the main feed from here."
        : null,
  }));
}

function InlineStatusComposer({
  viewerAvatarUrl,
  viewerHandle,
  viewerDisplayName,
  viewerReputationTier,
  viewerTierLabel,
  viewerRankLabel,
  groupId,
  pageId,
  profile,
  groupScopeLabel,
  canUsePublicAll,
  hallFeed,
  startExpanded,
  hosted,
  onClose,
  onDraftChange,
  onPosted,
}: InlineStatusComposerProps) {
  // Phase 3.3 split — the entire form state machine (expand/collapse,
  // prompt rotation, body + validation, photo/GIF attachment slots,
  // §3.3.12 mention detection, and the submit dispatch) lives in
  // useComposerState / useComposerSubmit. This component is render-only.
  const {
    expanded,
    setExpanded,
    posted,
    triggerRef,
    promptIndex,
    setPromptPaused,
    content,
    handleTextChange,
    contentAsPlainText,
    error,
    length,
    maxLength,
    canSubmit: canPost,
    isPending: isPosting,
    visibility,
    setVisibility,
    attachedFile,
    preparingPhoto,
    previewUrl,
    altText,
    setAltText,
    clearAttachment,
    handleFileSelect,
    selectedGif,
    gifPickerOpen,
    setGifPickerOpen,
    closeGifPicker,
    clearGif,
    handleGifSelect,
    giphyConfig,
    giphyEnabled,
    mentionCount,
    mentionTrigger,
    mentionPickerOpen,
    overMentionCap,
    mentionActiveOptionId,
    setMentionActiveOptionId,
    handleMentionSelect,
    syncCaretFromEvent,
    closeMentionPicker,
    containerRef,
    textareaRef,
    fileInputRef,
    gifButtonRef,
    handleSubmit,
    dismiss,
    hasPhoto,
    hasGif,
    hasAttachment,
    placeholder,
  } = useComposerState({ groupId, hallFeed, pageId, profile, initialExpanded: startExpanded, hosted, onClose, onPosted });

  // H3: report "is there a draft?" to a host that can dismiss us itself.
  const hasDraft = content.trim() !== "" || hasAttachment;
  useEffect(() => {
    onDraftChange?.(hasDraft);
  }, [hasDraft, onDraftChange]);
  const [askingDiscard, setAskingDiscard] = useState(false);
  // The post went up while the question was open: nothing is left to ask, and
  // the next draft must not find the question still open.
  if (askingDiscard && !hasDraft) setAskingDiscard(false);

  // A page post is text only in this version, so nothing that attaches
  // anything is offered, and neither is the "where does this go" stub:
  // a page composer already says where.
  const isPageScoped = pageId !== undefined;
  const isFixed = profile !== undefined;
  const isTextOnly = isPageScoped || isFixed;
  const whoSeesId = useId();
  // An article lives on its writer's profile, so a composer for a community,
  // a Hall or a validator page doesn't offer one.
  const canBeArticle = groupId === undefined && !isTextOnly;
  const toArticle = useMoveToArticle({
    getText: contentAsPlainText,
    photo: attachedFile,
    hasGif,
    viewerHandle,
    onMoved: dismiss,
  });
  // Locked while it posts and while it moves: what is typed after the click
  // would be in neither the post nor the article.
  const isPending = isPosting || toArticle.moving;
  const canSubmit = canPost && !isPending;
  const discard = () => {
    toArticle.cancel();
    dismiss();
  };

  // Identity-header label for the collapsed card: display name, else
  // handle, else nothing (bare-mount call sites like ActivityPanel pass
  // neither — the header degrades to avatar-only). Seed/wallet-provisioned
  // accounts ship WordPress's default display_name == user_login ==
  // "u_<handle>" until the member sets a real display name — strip that
  // artifact prefix so the header never shows a raw "u_" username.
  const identityLabel = capitalizeFirst(
    viewerDisplayName !== null && viewerDisplayName !== ""
      ? stripSeedPrefix(viewerDisplayName)
      : viewerHandle !== undefined && viewerHandle !== ""
        ? stripSeedPrefix(viewerHandle)
        : "",
  );
  const hasRank = viewerRankLabel !== "";

  return (
    <section
      ref={containerRef}
      // hosted implies a host container (e.g. Dialog) already supplies
      // width/inset — skip the homepage outer margin/gutter.
      className={"w-full " + (hosted === true || isFixed ? "" : "mx-auto mt-2 max-w-3xl px-2 sm:mt-4 sm:px-3")}
      aria-label={isFixed ? placeholder : "Compose a status post"}
      // Takes the focus after a post, when its button is off again.
      {...(isFixed ? { tabIndex: -1 } : {})}
    >
      {/*
        Composer-as-card: a single persistent bcc-panel that never
        unmounts across collapsed/expanded. An inner card holds the
        shared identity row (avatar + name + rank chip) plus the prompt
        row; the prompt row and the form below the inner card each
        animate open via a CSS grid 0fr<->1fr row (an "accordion"), so
        expand/collapse reads as one card opening, not two surfaces
        swapping. motion-safe gates the transition; reduced-motion users
        get an instant swap to the same end state.
      */}
      <div
        className={
          "bcc-panel bcc-field-frame flex flex-col rounded-2xl p-2 shadow-[var(--bcc-shadow-md)] transition-colors sm:p-3 " +
          (expanded ? "gap-2" : "gap-0 sm:gap-2") + " " +
          (hasAttachment ? "border-blueprint/40" : "")
        }
      >
        {groupScopeLabel !== undefined && groupScopeLabel !== "" && (
          <span
            className="bcc-mono text-bcc-text-secondary"
            style={{ fontSize: "9px", letterSpacing: "0.24em" }}
          >
            {groupScopeLabel}
          </span>
        )}

        <div
          className={
            "flex flex-col rounded-xl bg-[var(--bcc-surface-raised)] p-2 transition-colors sm:p-3 " +
            (expanded ? "" : "cursor-pointer hover:bg-[var(--bcc-surface-active)]")
          }
          onClick={() => {
            if (!expanded) setExpanded(true);
          }}
        >
          {!isFixed && (
            <div className={(expanded ? "flex" : "hidden sm:flex") + " items-center justify-between gap-2 pb-2 sm:gap-3"}>
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar
                  avatarUrl={
                    viewerAvatarUrl !== undefined && viewerAvatarUrl !== ""
                      ? viewerAvatarUrl
                      : null
                  }
                  handle={viewerHandle ?? ""}
                  displayName={viewerDisplayName}
                  size="md"
                  variant="rounded"
                  tier={viewerReputationTier ?? undefined}
                  // Accent glow ring, matching the header avatar and the
                  // sidebar's Newest Members / Suggested widgets.
                  ringColor="var(--bcc-accent)"
                />
                {(identityLabel !== "" || hasRank || expanded) && (
                  <div className="flex h-9 min-w-0 flex-col justify-between">
                    {identityLabel !== "" && (
                      <span
                        className={
                          "bcc-mono max-w-full truncate text-[12px] font-semibold tracking-[0.04em] text-[var(--bcc-text)] " +
                          (expanded ? "" : "hidden sm:inline")
                        }
                      >
                        {identityLabel}
                      </span>
                    )}
                    {!expanded && hasRank && (
                      <span className="hidden sm:inline-flex">
                        <RankChip
                          reputationTier={viewerReputationTier ?? "neutral"}
                          tierLabel={viewerTierLabel ?? "Neutral"}
                          rankLabel={viewerRankLabel}
                          size="micro"
                          className="self-start"
                        />
                      </span>
                    )}
                    {expanded && !isPageScoped && groupId === undefined && (
                      // Where this post goes: the Floor. A plain label, not a
                      // control (F-258 M7). It was a focusable button with a
                      // dropdown chevron that did nothing, and it also showed in
                      // GROUP composers, where a post does not go to the Floor
                      // (those already say "Post to this group…"). A destination
                      // switcher waits on a backend "post destinations" contract
                      // ([[project-homepage-redesign]]).
                      <span className="bcc-mono inline-flex w-fit items-center self-start rounded-full bg-[var(--bcc-surface-active)] px-2 py-[3px] text-[9px] tracking-[0.18em] text-[var(--bcc-text-secondary)]">
                        <span className="sr-only">Posting to the </span>
                        FLOOR
                      </span>
                    )}
                  </div>
                )}
              </div>
              {expanded && canBeArticle && (
                <span className="ml-auto">
                  <PostOrArticle move={toArticle} disabled={isPosting || preparingPhoto} />
                </span>
              )}
              {expanded && (
                <button
                  type="button"
                  onClick={() => (hasDraft ? setAskingDiscard(true) : discard())}
                  aria-label="Discard draft"
                  title="Discard draft"
                  className={`${HIT_AREA_44} inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--bcc-text-secondary)] transition hover:bg-[var(--bcc-surface-hover)] hover:text-[var(--bcc-text)]`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                    <path
                      d="M3 3L13 13M13 3L3 13"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              )}
            </div>
          )}

          {/* Prompt + Post row — single prompt rotates every 18s (group
              composer pins "Post to this group…"), pausing while
              hovered/focused. Collapses to nothing once the form opens. */}
          {!isFixed && (
            <div
              className={
                "grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200 motion-safe:ease-out " +
                (expanded ? "grid-rows-[0fr]" : "grid-rows-[1fr]")
              }
            >
              <div className="min-h-0 overflow-hidden">
                <button
                  type="button"
                  ref={triggerRef}
                  onClick={() => setExpanded(true)}
                  onMouseEnter={() => setPromptPaused(true)}
                  onMouseLeave={() => setPromptPaused(false)}
                  onFocus={() => setPromptPaused(true)}
                  onBlur={() => setPromptPaused(false)}
                  inert={expanded}
                  className="flex w-full items-center gap-2.5 rounded-lg pt-0 pl-0 text-left transition focus-visible:outline-offset-[-2px] sm:gap-3 sm:pt-1.5 sm:pl-[46px]"
                >
                  {/* Mobile-only — at sm+ the header row above already
                      carries the avatar, so this would duplicate it. */}
                  <span className="shrink-0 sm:hidden">
                    <Avatar
                      avatarUrl={
                        viewerAvatarUrl !== undefined && viewerAvatarUrl !== ""
                          ? viewerAvatarUrl
                          : null
                      }
                      handle={viewerHandle ?? ""}
                      displayName={viewerDisplayName}
                      size="md"
                      variant="rounded"
                      tier={viewerReputationTier ?? undefined}
                      ringColor="var(--bcc-accent)"
                    />
                  </span>
                  {groupId !== undefined || isPageScoped ? (
                    <span className="bcc-mono ml-1 min-w-0 flex-1 truncate text-xs tracking-[0.25em] text-[var(--bcc-text-secondary)] sm:ml-0 sm:tracking-[0.3em]">
                      {isPageScoped ? "Post to this page…" : "Post to this group…"}
                    </span>
                  ) : (
                    <span className="bcc-mono ml-1 min-w-0 flex-1 truncate text-xs tracking-[0.25em] text-[var(--bcc-text-secondary)] sm:ml-0 sm:tracking-[0.3em]">
                      What&apos;s the{" "}
                      <span
                        key={promptIndex}
                        className="motion-safe:animate-[bcc-fade-in_360ms_ease-out]"
                      >
                        {COMPOSER_PROMPTS[promptIndex] ?? COMPOSER_PROMPTS[0]}
                      </span>
                    </span>
                  )}
                  <span className="bcc-stencil inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--bcc-accent)] text-[11px] tracking-[0.18em] text-bcc-on-accent shadow-[0_0_0_3px_var(--bcc-accent-subtle)] sm:h-auto sm:w-auto sm:px-4 sm:py-1.5 sm:shadow-none">
                    <span className="sr-only sm:not-sr-only">POST</span>
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                      <path
                        d="M14.5 1.5L7.5 8.5M14.5 1.5L10 14.5L7.5 8.5L1.5 6L14.5 1.5Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Expanded form — grows open from the same 0fr<->1fr grid trick. */}
          <form
            onSubmit={handleSubmit}
            inert={!expanded}
            className={
              "grid motion-safe:transition-[grid-template-rows] motion-safe:duration-200 motion-safe:ease-out " +
              (expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
            }
          >
            {/* The clipping is for the opening movement; an open menu
                (PostAudienceMenu) reaches past the card. */}
            <div className="flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden has-[[role=menu]]:overflow-visible">
            <label htmlFor="composer-status-content" className="sr-only">
              {placeholder}
            </label>
            <textarea
              id="composer-status-content"
              ref={textareaRef}
              value={content}
              onChange={handleTextChange}
              // §3.3.12 — keep caretPos in lockstep with the textarea
              // so the mention-trigger detector reflects arrow-key
              // movement / mouse drag-positioning / focus restore.
              onSelect={syncCaretFromEvent}
              placeholder={placeholder}
              rows={3}
              maxLength={maxLength + 100}
              disabled={isPending}
              aria-describedby={isFixed ? whoSeesId : undefined}
              // ARIA combobox role wires the textarea to the popover
              // listbox so screen readers narrate "X of N" as the user
              // arrows through suggestions. The popover only mounts
              // when mentionPickerOpen is true; aria-expanded mirrors.
              // aria-activedescendant points at the currently-active
              // option's DOM id (reported back from MentionPopover) so
              // SR users hear the focused row as they arrow.
              {...(isFixed
                ? {}
                : {
                    role: "combobox",
                    "aria-autocomplete": "list" as const,
                    "aria-expanded": mentionPickerOpen,
                    "aria-controls": MENTION_LISTBOX_ID,
                    "aria-activedescendant": mentionActiveOptionId ?? undefined,
                  })}
              // mt-2 (not pt-2 on the wrapper above) — padding on the
              // grid-collapsing wrapper itself can't be clipped away by
              // its own overflow-hidden when grid-rows-[0fr] forces it
              // to zero height (padding is part of the box, not
              // overflowing content), which left a permanent sliver at
              // the card's bottom edge when collapsed. A child's margin
              // is ordinary overflowing content and collapses cleanly.
              //
              // Six lines at most on a phone, as in the comment field, and
              // three on a low screen (a small phone, or one held sideways):
              // Post has to stay clear of the keyboard.
              className={`${GROWS} bcc-field-frame-input mt-2 max-h-[6lh] min-h-[3lh] w-full resize-none sm:max-h-[40dvh] [@media(max-height:600px)]:max-h-[3lh] bg-transparent font-serif text-base text-[var(--bcc-text)] placeholder:text-[var(--bcc-text-placeholder)] focus:outline-none disabled:opacity-60`}
            />

            {/*
              §3.3.12 mention popover — mounts directly under the
              textarea when the trigger is active. Anchored to the
              composer container so outside-click detection treats the
              whole composer surface as "inside" (clicking back into
              the textarea preserves the picker). Listbox id is the
              same constant the textarea points `aria-controls` at.
            */}
            {mentionPickerOpen && (
              <MentionPopover
                query={mentionTrigger.active ? mentionTrigger.query : ""}
                open={mentionPickerOpen}
                onSelect={handleMentionSelect}
                onClose={closeMentionPicker}
                anchorRef={containerRef}
                listboxId={MENTION_LISTBOX_ID}
                onActiveOptionChange={setMentionActiveOptionId}
              />
            )}

            {/* The photo is being made to fit: the comment box's waiting
                tile, in the preview's own 96px square. */}
            {preparingPhoto && (
              <div className="flex h-24 w-24 items-center justify-center rounded-bcc-md border border-[var(--bcc-border)] text-[var(--bcc-accent-text)]">
                <Spinner size={18} />
              </div>
            )}

            {hasPhoto && !preparingPhoto && previewUrl !== null && (
              <PhotoPicker
                previewUrl={previewUrl}
                altText={altText}
                onAltTextChange={setAltText}
                onRemove={clearAttachment}
                disabled={isPending}
              />
            )}

            {hasGif && selectedGif !== null && (
              <div className="relative inline-flex w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedGif.preview_url}
                  alt=""
                  decoding="async"
                  className="h-24 w-24 rounded-bcc-md border border-[var(--bcc-border)] object-cover"
                />
                <button
                  type="button"
                  onClick={clearGif}
                  aria-label="Remove GIF"
                  // In quotes, whole: solid-safety-foreground.test.ts reads it.
                  className={[REMOVE_AREA, "bcc-mono absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--bcc-border)] bg-[var(--bcc-surface-active)] text-[10px] leading-none text-[var(--bcc-text)] hover:bg-safety"].join(" ")}
                  title="Remove GIF"
                >
                  ×
                </button>
              </div>
            )}

            {gifPickerOpen && giphyConfig.data?.enabled === true && (
              <GifPicker
                config={giphyConfig.data}
                onSelect={handleGifSelect}
                onClose={closeGifPicker}
              />
            )}

            {error !== null && (
              <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
                {error}
              </p>
            )}

            {/* §4.7.6 — only a group-scoped composer has this choice; the
                global one has no group, so the field is never sent there. */}
            {groupId !== undefined && (
              <PostAudienceMenu
                options={audienceOptions(canUsePublicAll)}
                value={visibility}
                onChange={setVisibility}
                disabled={isPending}
              />
            )}

            <footer className="flex items-center justify-between gap-2 sm:gap-3">
              {/* The gap is what a 44px tap area needs beside a 24px (28px)
                  button: see ATTACH_AREA. */}
              <div className="flex min-w-0 flex-1 items-center gap-5 sm:gap-4">
                {!isTextOnly && (
                <>
                {/* Photo — leftmost in the footer per the "attachment
                    belongs closer to creation than publishing" product
                    call. Triggers the hidden file input. Disabled while a
                    write is in flight so a user can't swap files
                    mid-upload. */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isPending || preparingPhoto}
                  aria-label={hasPhoto ? "Replace photo" : "Attach a photo"}
                  title={hasPhoto ? "Replace photo" : "Attach a photo"}
                  className={
                    `${ATTACH_AREA} inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 sm:h-7 sm:w-7 ` +
                    (hasPhoto
                      ? "border-[var(--bcc-accent)] bg-[var(--bcc-accent-subtle)] text-[var(--bcc-accent-text)]"
                      : "border-[var(--bcc-border)] text-[var(--bcc-text-secondary)] hover:border-[var(--bcc-border-strong)] hover:text-[var(--bcc-text)]")
                  }
                >
                  <PhotoIcon size={14} />
                </button>
                {/* GIF button — only mounts when the integration is
                    enabled. Toggles the inline picker. Disabled while a
                    write is in flight, same as Photo. "GIF" stays as a
                    text badge — there's no widely-recognized glyph for it. */}
                {giphyEnabled && (
                  <button
                    ref={gifButtonRef}
                    type="button"
                    onClick={() => setGifPickerOpen((open) => !open)}
                    disabled={isPending}
                    aria-label={hasGif ? "Replace GIF" : "Attach a GIF"}
                    aria-expanded={gifPickerOpen}
                    title={hasGif ? "Replace GIF" : "Attach a GIF"}
                    className={
                      `${ATTACH_AREA} bcc-mono inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[9px] transition disabled:cursor-not-allowed disabled:opacity-50 sm:h-7 sm:w-7 ` +
                      (hasGif || gifPickerOpen
                        ? "border-[var(--bcc-accent)] bg-[var(--bcc-accent-subtle)] text-[var(--bcc-accent-text)]"
                        : "border-[var(--bcc-border)] text-[var(--bcc-text-secondary)] hover:border-[var(--bcc-border-strong)] hover:text-[var(--bcc-text)]")
                    }
                  >
                    GIF
                  </button>
                )}
                </>
                )}
                <span
                  className={
                    "bcc-mono min-w-0 truncate text-[11px] " +
                    counterToneClass(
                      length,
                      maxLength,
                      maxLength - 50,
                    )
                  }
                >
                  {length.toLocaleString("en-US")} / {maxLength.toLocaleString("en-US")}
                  {hasPhoto && (
                    <span className="ml-2 hidden text-[var(--bcc-text-secondary)] sm:inline">· 1 photo</span>
                  )}
                  {hasGif && (
                    <span className="ml-2 hidden text-[var(--bcc-text-secondary)] sm:inline">· 1 GIF</span>
                  )}
                  {mentionCount > 0 && !isFixed && (
                    <span
                      className={`ml-2 hidden sm:inline ${overMentionCap ? "text-bcc-text-error" : "text-[var(--bcc-text-secondary)]"}`}
                    >
                      · {mentionCount} / {MENTIONS_PER_POST_MAX} mentions
                    </span>
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                aria-disabled={!canSubmit}
                className={`${buttonRoleClass("primary", !canSubmit)} shrink-0`}
              >
                {isPosting ? "POSTING…" : "POST"}
                {!isPosting && (
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden>
                    <path
                      d="M14.5 1.5L7.5 8.5M14.5 1.5L10 14.5L7.5 8.5L1.5 6L14.5 1.5Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </footer>

            {isFixed ? (
              <p id={whoSeesId} className="bcc-mono text-[11px] text-[var(--bcc-text-secondary)]">
                {PROFILE_POSTS_COPY.whoSees}
              </p>
            ) : (
              <LongFormOffer
                length={length}
                groupId={groupId}
                move={toArticle}
                disabled={isPosting || preparingPhoto}
              />
            )}

            {/* Hidden native file input. The visible Photo button forwards
                clicks via the ref. `accept` is only a hint to the OS
                picker; `prepareImage` in handleFileSelect decides. */}
            {!isTextOnly && (
              <input
                ref={fileInputRef}
                type="file"
                accept={imageAccept("postPhoto")}
                onChange={handleFileSelect}
                className="hidden"
                aria-hidden="true"
                tabIndex={-1}
              />
            )}
          </div>
        </form>
        </div>
      </div>

      {/* F-258 M6: "Posted — View post" after a successful submit. Outside
          the card (whose click expands the composer) and outside its flex
          gap. Cleared when a new draft opens. */}
      <PostedNotice posted={posted} className="px-2" />
      {toArticle.messages}
      {askingDiscard && (
        <DiscardPostDialog
          onDiscard={() => {
            setAskingDiscard(false);
            discard();
          }}
          onKeep={() => setAskingDiscard(false)}
        />
      )}
    </section>
  );
}

// Sprint 2 — local ComposerAvatar + resolveAvatarInitial removed.
// The composer now consumes the shared <Avatar /> primitive
// (components/identity/Avatar.tsx); initials derivation lives in
// lib/format/initials.ts. This was the last inline-avatar leftover
// that Sprint 1's consolidation pass had to defer because the
// composer's expanded/collapsed sites required the rotation/ring
// work that arrived in Sprint 2.

// ─────────────────────────────────────────────────────────────────────
// Modal core: shared state + tab strip for status/review modes.
//
// The Blog mode was lifted out of this surface in v1.5 and now lives
// on the author's blog tab CREATE sub-tab (StatusForm offers the move
// there once a post is over the limit). The modal still hosts
// status (rare) + review (the primary modal entry from ReviewCallout).
// ─────────────────────────────────────────────────────────────────────

interface ModalCoreProps {
  initialMode: ComposerMode;
  reviewTargetId: number | undefined;
  reviewTargetUserId: number | undefined;
  reviewTargetName: string | undefined;
  cautionPermission: PointsPermissionEntry | null | undefined;
  reviewAvailable: boolean;
  onSubmitSuccess: (() => void) | undefined;
  onReviewPosted: (() => void) | undefined;
  /** Whether the active form holds a draft (see ModalComposerShell). */
  onDraftChange: (hasDraft: boolean) => void;
}

function ModalCore({
  initialMode,
  reviewTargetId,
  reviewTargetUserId,
  reviewTargetName,
  cautionPermission,
  reviewAvailable,
  onSubmitSuccess,
  onReviewPosted,
  onDraftChange,
}: ModalCoreProps) {
  const [mode, setMode] = useState<ComposerMode>(initialMode);

  // Switching tabs unmounts the current form, which silently dropped its
  // draft. Track the active form's draft here too (as well as reporting it
  // to the shell), and ask before a switch would discard one.
  const [hasDraft, setHasDraft] = useState(false);
  const [pendingMode, setPendingMode] = useState<ComposerMode | null>(null);
  const reportDraft = useCallback(
    (next: boolean) => {
      setHasDraft(next);
      onDraftChange(next);
    },
    [onDraftChange],
  );
  const requestMode = (next: ComposerMode) => {
    if (next === mode) return;
    if (hasDraft) {
      setPendingMode(next);
      return;
    }
    setMode(next);
  };

  // Resolve the discriminated review target — member takes precedence
  // (the two are mutually exclusive at the Composer boundary).
  const reviewTarget: ReviewTarget | null =
    reviewTargetUserId !== undefined
      ? { kind: "member", userId: reviewTargetUserId }
      : reviewTargetId !== undefined
        ? { kind: "entity", pageId: reviewTargetId }
        : null;

  // F-561 (testnet audit): opened from WRITE A REVIEW, the dialog showed an
  // UPDATE / REVIEW switcher, inviting a status post from a review button.
  // A composer opened FOR a review target is a review dialog: no switcher.
  // Every other modal composer keeps both tabs.
  const reviewOnly = initialMode === "review" && reviewTarget !== null;

  return (
    <>
      {!reviewOnly && (
        <ComposerTabs
          mode={mode}
          onChange={requestMode}
          reviewAvailable={reviewAvailable}
        />
      )}
      {mode === "status" && (
        <StatusForm onSubmitSuccess={onSubmitSuccess} onDraftChange={reportDraft} />
      )}
      {mode === "review" && reviewAvailable && reviewTarget !== null && (
        <ReviewForm
          target={reviewTarget}
          targetName={reviewTargetName ?? ""}
          cautionPermission={cautionPermission}
          onSubmitSuccess={() => {
            onReviewPosted?.();
            onSubmitSuccess?.();
          }}
          onDraftChange={reportDraft}
        />
      )}
      {pendingMode !== null && (
        <ConfirmDialog
          title="Discard this draft?"
          body="Switching tabs clears what you've written here."
          confirmLabel="DISCARD"
          cancelLabel="KEEP EDITING"
          pending={false}
          onConfirm={() => {
            setMode(pendingMode);
            setPendingMode(null);
          }}
          onCancel={() => setPendingMode(null)}
        />
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Tab strip — modal variant only (inline is single-mode).
// ─────────────────────────────────────────────────────────────────────

interface ComposerTabsProps {
  mode: ComposerMode;
  onChange: (next: ComposerMode) => void;
  reviewAvailable: boolean;
}

function ComposerTabs({ mode, onChange, reviewAvailable }: ComposerTabsProps) {
  const tabs = useMemo(() => {
    const list: Array<{ key: ComposerMode; label: string; blurb: string; available: boolean }> = [
      { key: "status", label: "Update", blurb: "Quick post — 500 chars.", available: true },
      { key: "review", label: "Review", blurb: "Grade + reasoning.",      available: reviewAvailable },
    ];
    return list;
  }, [reviewAvailable]);

  return (
    <div role="tablist" aria-label="Composer mode" className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        if (!tab.available) return null;
        const active = mode === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={
              "bcc-mono inline-flex flex-col items-start gap-0.5 border-2 px-3 py-1.5 text-[11px] tracking-[0.18em] transition " +
              (active
                ? "border-bcc-accent bg-bcc-accent text-bcc-on-accent"
                : "border-bcc-border bg-bcc-surface-hover text-bcc-text-secondary hover:border-bcc-border-strong hover:text-bcc-text")
            }
          >
            <span className="uppercase">{tab.label}</span>
            <span className="text-[9px] tracking-[0.12em] opacity-70 normal-case">
              {tab.blurb}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// StatusForm — used by the modal variant. The inline variant has its
// own collapsed/expanded shape (InlineStatusComposer) and does not
// reuse this form.
// ─────────────────────────────────────────────────────────────────────

/** Report a form's draft state to its host; clears it when the form unmounts (tab switch). */
function useReportDraft(hasDraft: boolean, onDraftChange: (hasDraft: boolean) => void): void {
  useEffect(() => {
    onDraftChange(hasDraft);
  }, [hasDraft, onDraftChange]);
  useEffect(() => () => onDraftChange(false), [onDraftChange]);
}

function StatusForm({
  onSubmitSuccess,
  onDraftChange,
}: {
  onSubmitSuccess: (() => void) | undefined;
  onDraftChange: (hasDraft: boolean) => void;
}) {
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  useReportDraft(content.trim() !== "", onDraftChange);

  const mutation = useCreatePostMutation({
    onSuccess: () => {
      setContent("");
      setError(null);
      onSubmitSuccess?.();
    },
    onError: (err) => setError(humanizeError(err)),
  });

  const trimmed = content.trim();
  const length = content.length;
  const overCap = length > STATUS_POST_MAX_LENGTH;
  const isEmpty = trimmed === "";
  const canSubmit = !isEmpty && !overCap && !mutation.isPending;
  const toArticle = useMoveToArticle({
    getText: () => content,
    onMoved: () => {
      setContent("");
      setError(null);
      onSubmitSuccess?.();
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setError(null);
    mutation.mutate({ content: trimmed });
  };

  const counterTone = counterToneClass(
    length,
    STATUS_POST_MAX_LENGTH,
    STATUS_POST_MAX_LENGTH - 50,
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3"
      aria-label="Compose a status post"
    >
      <label htmlFor="composer-modal-status-content" className="sr-only">
        What&apos;s happening on the floor?
      </label>
      <textarea
        id="composer-modal-status-content"
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          if (error !== null) setError(null);
        }}
        placeholder="What's happening on the floor?"
        rows={3}
        maxLength={STATUS_POST_MAX_LENGTH + 100}
        disabled={mutation.isPending}
        className={`${GROWS} bcc-mono max-h-[40dvh] min-h-[calc(3lh+18px)] w-full resize-y rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-bcc-text placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:outline-none focus:ring-1 focus:ring-bcc-accent disabled:opacity-60`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <p className={`bcc-mono text-[11px] ${counterTone}`}>
            {length} / {STATUS_POST_MAX_LENGTH}
            {overCap && (
              <span className="ml-2">(over the cap by {length - STATUS_POST_MAX_LENGTH})</span>
            )}
          </p>
          {/* The modal status form is never group-scoped. */}
          <LongFormOffer length={length} move={toArticle} disabled={mutation.isPending} />
          {toArticle.messages}
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          aria-disabled={!canSubmit}
          className={buttonRoleClass("primary", !canSubmit)}
        >
          {mutation.isPending ? "Posting…" : "POST TO THE FLOOR"}
        </button>
      </div>

      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
    </form>
  );
}

// ─────────────────────────────────────────────────────────────────────
// ReviewForm — locked target + grade picker + body. The review mode
// contract is enforced here: the form refuses to submit without a
// resolved target, and the target name renders unmistakably so the
// reviewer can never mis-target their post.
// ─────────────────────────────────────────────────────────────────────

/*
 * Each grade's hue colours its MARK (the dot and the selected bar), never
 * its label: the label stays in the theme text colour (doctrine §5.4,
 * "colour the mark, not the word"). Every mark clears 3:1 on the card in
 * both themes (UI audit B-03).
 */
export const REVIEW_GRADE_OPTIONS: ReadonlyArray<{
  key: ReviewGrade;
  label: string;
  description: string;
  mark: string;
}> = [
  { key: "trust",   label: "TRUST",   description: "I'd recommend them to others.", mark: "var(--verified)" },
  { key: "caution", label: "CAUTION", description: "Others should know what I've seen here.",  mark: "var(--bcc-text-safety)" },
];

/**
 * A review target is either an entity card (page id) or a member
 * (user id, Slice 2). The submit shape differs only in which field the
 * server resolves; the grade→vote mapping stays server-side.
 */
type ReviewTarget =
  | { kind: "entity"; pageId: number }
  | { kind: "member"; userId: number };

function ReviewForm({
  target,
  targetName,
  cautionPermission,
  onSubmitSuccess,
  onDraftChange,
}: {
  target: ReviewTarget;
  targetName: string;
  cautionPermission: PointsPermissionEntry | null | undefined;
  onSubmitSuccess: (() => void) | undefined;
  onDraftChange: (hasDraft: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [grade, setGrade] = useState<ReviewGrade | null>(null);
  const [content, setContent] = useState("");
  // A chosen grade counts: picking one is part of the review.
  useReportDraft(grade !== null || content.trim() !== "", onDraftChange);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = content.trim();
  const length = content.length;
  const overCap = length > REVIEW_BODY_MAX_LENGTH;
  const isEmpty = trimmed === "";
  const targetReady =
    target.kind === "entity" ? target.pageId > 0 : target.userId > 0;
  const canSubmit = grade !== null && !isEmpty && !overCap && !pending && targetReady;
  const caution = cautionChoice(cautionPermission);
  const cautionNoteId = useId();
  const isUnfinished = grade === null || isEmpty;
  const unfinishedId = useId();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || grade === null) return;

    setPending(true);
    setError(null);
    try {
      // Two explicit calls so each literal matches one union member
      // exactly (a ternary widens the target fields and trips excess-
      // property checking against the discriminated union).
      if (target.kind === "entity") {
        await createReview({ target_page_id: target.pageId, grade, content: trimmed });
      } else {
        await createReview({ target_kind: "user_profile", target_user_id: target.userId, grade, content: trimmed });
      }
      // `["feed"]` covers every Floor feed, the Hot one included.
      void queryClient.invalidateQueries({ queryKey: FEED_QUERY_KEY_ROOT });
      void queryClient.invalidateQueries({ queryKey: USER_ACTIVITY_QUERY_KEY_ROOT });
      void queryClient.invalidateQueries({ queryKey: HIGHLIGHTS_QUERY_KEY });
      // The target's received-reviews list (entity Reviews tab, or the
      // member-profile Reviews tab since the v1.48 split) reads
      // /entities/{kind}/{id}/reviews — refresh it so the new review
      // surfaces without a manual reload.
      void queryClient.invalidateQueries({ queryKey: CARD_REVIEWS_QUERY_KEY_ROOT });
      // The author's written list (/users/:handle/reviews → the
      // Written tab) includes entity- AND member-target reviews, so
      // refresh it unconditionally.
      void queryClient.invalidateQueries({ queryKey: USER_REVIEWS_QUERY_KEY_ROOT });
      onSubmitSuccess?.();
    } catch (err) {
      setError(humanizeReviewError(err));
      setPending(false);
    }
  };

  const counterTone = counterToneClass(
    length,
    REVIEW_BODY_MAX_LENGTH,
    REVIEW_BODY_MAX_LENGTH - 200,
  );

  return (
    <form
      onSubmit={(e) => { void handleSubmit(e); }}
      className="flex flex-col gap-5"
      aria-label={`Review of ${targetName}`}
    >
      <div>
        <p className="bcc-mono text-[10px] tracking-[0.24em] text-bcc-text-secondary">
          REVIEWING //
        </p>
        <h3 className="bcc-stencil mt-1 text-2xl text-bcc-text">{targetName}</h3>
        <p className="mt-2 font-serif text-bcc-text-secondary">
          Your read goes on the record — trust scores update, others see your reasoning. Be specific.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          YOUR READ
        </legend>
        <div className="grid gap-2 md:grid-cols-2">
          {REVIEW_GRADE_OPTIONS.map((opt) => {
            const active = grade === opt.key;
            const locked = opt.key === "caution" && caution.locked;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setGrade(opt.key)}
                aria-pressed={active}
                disabled={locked}
                aria-describedby={opt.key === "caution" && caution.note !== null ? cautionNoteId : undefined}
                className={
                  "rounded-bcc-md border px-3 py-3 text-left transition " +
                  (active
                    ? "border-[var(--bcc-accent-indicator)] bg-bcc-surface-hover"
                    : locked
                      ? "cursor-not-allowed border-dashed border-bcc-border-strong"
                      : "border-bcc-border bg-bcc-surface-hover hover:border-bcc-border-strong")
                }
                style={active ? { boxShadow: `inset 0 -3px 0 ${opt.mark}` } : {}}
              >
                <span
                  className={`bcc-stencil flex items-center gap-2 text-[12px] tracking-[0.2em] ${locked ? "text-bcc-text-secondary" : "text-bcc-text"}`}
                >
                  <span
                    aria-hidden
                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                    style={{ background: opt.mark }}
                  />
                  {opt.label}
                </span>
                <span className="mt-1 block font-serif text-[13px] text-bcc-text-secondary">
                  {opt.description}
                </span>
              </button>
            );
          })}
          {/* Under Caution: the last column on a wide screen, the last row on a phone. */}
          {caution.note !== null && (
            <div className="md:[grid-column-end:-1]">
              <DisabledReason id={cautionNoteId}>{caution.note}</DisabledReason>
            </div>
          )}
        </div>
      </fieldset>

      <div>
        <label
          htmlFor="composer-review-body"
          className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary"
        >
          YOUR REASONING
        </label>
        <textarea
          id="composer-review-body"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (error !== null) setError(null);
          }}
          placeholder="What you saw. Specific events. Why others should care."
          rows={6}
          maxLength={REVIEW_BODY_MAX_LENGTH + 200}
          disabled={pending}
          className={`${GROWS} bcc-mono mt-1.5 max-h-[40dvh] min-h-[calc(6lh+18px)] w-full resize-y sm:min-h-[140px] rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-bcc-text placeholder:text-bcc-text-placeholder focus:border-[var(--bcc-focus-ring)] focus:outline-none focus:ring-1 focus:ring-[var(--bcc-focus-ring)] disabled:opacity-60`}
        />
        <p className={`bcc-mono mt-1 text-[11px] ${counterTone}`}>
          {length} / {REVIEW_BODY_MAX_LENGTH}
          {overCap && <span className="ml-2">(over by {length - REVIEW_BODY_MAX_LENGTH})</span>}
        </p>
      </div>

      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}

      <div className="flex flex-col items-end text-right">
        <button
          type="submit"
          disabled={!canSubmit}
          aria-disabled={!canSubmit}
          aria-describedby={isUnfinished ? unfinishedId : undefined}
          className={buttonRoleClass("primary", !canSubmit)}
        >
          {pending ? "POSTING REVIEW…" : "POST REVIEW"}
        </button>
        {isUnfinished && (
          <DisabledReason id={unfinishedId}>
            Pick one of the choices above and write your reasoning.
          </DisabledReason>
        )}
      </div>
    </form>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────

function noop(): void {
  /* placeholder when modal variant is mounted without an onClose */
}

// §3.3.12 mention helpers, the mention listbox id, and humanizeError
// moved to useComposerState.ts / useComposerSubmit.ts in the Phase 3.3
// god-component split.
