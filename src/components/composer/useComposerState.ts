"use client";

/**
 * useComposerState — the inline composer's form state machine:
 * expand/collapse + prompt rotation, body content + validation,
 * photo / GIF attachment slots, §3.3.12 mention detection, and the
 * submit dispatch (delegated to useInlineComposerSubmit). Extracted
 * from Composer.tsx (Phase 3.3 god-component split); logic unchanged.
 * The JSX in Composer.tsx destructures this hook's return verbatim.
 */

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type SyntheticEvent,
} from "react";

import {
  draftToProse,
  draftToWire,
  editDraft,
  EMPTY_DRAFT,
  insertMention,
  type DraftMention,
  type MentionDraft,
} from "@/components/composer/mention-draft";
import { usePostedEvent } from "@/components/composer/PostedNotice";
import { useGiphyIntegration } from "@/hooks/useGiphyIntegration";
import { readTouchOnly } from "@/hooks/useTouchOnly";
import {
  MENTIONS_PER_POST_MAX,
  STATUS_POST_MAX_LENGTH,
  type GiphySearchResult,
  type GroupPostVisibility,
  type HallFeedChannel,
  type MentionSearchCandidate,
  MENTION_TOKEN_RE,
} from "@/lib/api/types";

import { backToField } from "@/lib/dom/back-to-field";
import { focusWhatIsLeft } from "@/lib/dom/focus-after-removal";
import { prepareImage, UnusableImageError } from "@/lib/images/prepare-image";

import { PROFILE_POSTS_COPY } from "@/lib/copy/profile-posts";

import { useInlineComposerSubmit, type ProfilePostTarget } from "./useComposerSubmit";

// Rotating suffixes for the collapsed composer prompt. The static
// prefix "What's the" is rendered separately so only the suffix
// crossfades on each cycle (3.5s cadence, pauses on hover/focus).
// Reduced-motion users see the first entry only.
export const COMPOSER_PROMPTS: ReadonlyArray<string> = [
  "alpha?",
  "truth?",
  "proof?",
];

/**
 * DOM id for the mention listbox. Constant rather than `useId` so
 * the textarea's `aria-controls` and the listbox's `id` stay
 * lockstep without the parent threading the generated id through
 * yet another prop. Single composer per page in V1d (the inline
 * Floor composer mounts once); when a future surface mounts two
 * composers concurrently, switch to a useId-derived id.
 */
export const MENTION_LISTBOX_ID = "composer-mention-listbox";

interface UseComposerStateArgs {
  /**
   * §4.7.6 — when present, every submit (status / photo / GIF) carries
   * `group_id` so the post lands inside that group's wall. Membership
   * is enforced server-side; the parent (`GroupFeedSection`) is
   * responsible for not mounting this composer when the viewer isn't
   * a member.
   */
  groupId: number | undefined;
  /**
   * §21.3 — Hall feed channel for group-scoped submits. `"ranked"`
   * targets the Hall's second feed (server-gated); undefined/"main" is
   * today's behavior. Threaded, not stateful — the channel is owned by
   * the surface (URL param on the Hall page), not the composer.
   */
  hallFeed?: HallFeedChannel | undefined;
  /**
   * When present, the composer is posting to this validator page: the
   * prompt is pinned and a status submit carries `target_page_id`.
   */
  pageId?: number | undefined;
  /** See ComposerProps.profile. */
  profile?: ProfilePostTarget | undefined;
  /** Mount already expanded — used when the composer opens as an explicit action (e.g. inside a modal) rather than sitting idle in a feed. */
  initialExpanded?: boolean | undefined;
  /** See ComposerProps.hosted. */
  hosted?: boolean | undefined;
  /** Called after a discard or a successful submit. Modal call sites use this to close their wrapping Dialog; the homepage inline composer leaves it unset and just collapses back to the idle row. */
  onClose?: (() => void) | undefined;
  /**
   * Called with the new post's activity id (null when the server sent
   * no usable one) just before `onClose` on a successful submit. A host that closes the
   * composer on success (the New Post dialog) unmounts the composer's
   * own "Posted" line with it, so it uses this to show its own.
   */
  onPosted?: ((actId: number | null) => void) | undefined;
}

export function useComposerState({ groupId, hallFeed, pageId, profile, initialExpanded, hosted, onClose, onPosted }: UseComposerStateArgs) {
  // On a profile the field simply stands there: it doesn't open, close or
  // take the focus by itself. The text is plain, so "@" opens no list.
  const isFixed = profile !== undefined;
  const maxLength = profile?.maxLength ?? STATUS_POST_MAX_LENGTH;
  const [opened, setExpanded] = useState(initialExpanded ?? false);
  const expanded = opened || isFixed;
  // Sprint 2 — civic prompt rotation in the collapsed composer.
  // 18s cadence; halts on hover/focus (promptPaused). Group composer
  // pins the scope-pinned placeholder so this index is ignored there.
  const [promptIndex, setPromptIndex] = useState(0);
  const [promptPaused, setPromptPaused] = useState(false);
  useEffect(() => {
    if (expanded || promptPaused || groupId !== undefined || pageId !== undefined) return undefined;
    const id = window.setInterval(() => {
      setPromptIndex((i) => (i + 1) % COMPOSER_PROMPTS.length);
    }, 3_500);
    return () => window.clearInterval(id);
  }, [expanded, promptPaused, groupId, pageId]);
  const [draft, setDraft] = useState<MentionDraft>(EMPTY_DRAFT);
  const content = draft.text;
  const [error, setError] = useState<string | null>(null);
  // §4.7.6 group-post visibility. Only surfaced (and only sent) when the
  // composer is group-scoped; defaults to members_only, matching the
  // server-side default when the field is omitted.
  const [visibility, setVisibility] =
    useState<GroupPostVisibility>("members_only");
  // v1.5 photo state. `attachedFile` holds the selected File; `previewUrl`
  // is a transient `URL.createObjectURL()` for the thumbnail tile,
  // revoked on remove or unmount. Treat the pair as one logical state —
  // they're set + cleared together.
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // A picked photo is being made to fit. Counted so that a photo removed,
  // replaced or left behind meanwhile can't attach itself when it's ready.
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const photoPickRef = useRef(0);
  // v1.5 a11y (§3.3.9): per-photo alt text. Cleared together with the
  // photo state. Submitted via §4.18 PATCH /photos/:pho_id/alt right
  // after the photo upload returns its `photo_id` — the photo post
  // itself does not carry alt as a multipart field (see §4.14 spec).
  const [altText, setAltText] = useState("");
  // v1.5 GIF state. Single-attachment-per-post invariant: selecting a
  // GIF clears any attached file, and selecting a file clears the
  // GIF. The picker open/closed state is local; the picker only
  // mounts when the integration config says enabled.
  const [selectedGif, setSelectedGif] = useState<GiphySearchResult | null>(null);
  const [gifPickerOpen, setGifPickerOpen] = useState(false);
  // §3.3.12 mention-picker state.
  // `caretPos` mirrors the textarea's selectionEnd; updated on input
  // and selection-change events. Drives mention-trigger detection
  // (which is purely a function of (content, caretPos, ranges)).
  const [caretPos, setCaretPos] = useState<number>(0);
  // Active-option DOM id reported back from MentionPopover, mirrored
  // as `aria-activedescendant` on the textarea so screen-reader users
  // hear the focused row announced as they arrow through suggestions.
  const [mentionActiveOptionId, setMentionActiveOptionId] = useState<string | null>(null);
  // Where the caret belongs once a changed draft is on screen. Set only when
  // the box shows something else than the browser left there.
  const caretAfterRender = useRef<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef  = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gifButtonRef = useRef<HTMLButtonElement>(null);
  // The collapsed "What's the…" button: focus returns here when it closes.
  const triggerRef   = useRef<HTMLButtonElement>(null);

  // F-258 M6: a successful post used to just collapse the card. Nothing
  // said it worked (on a ranked feed the post may not even be at the top)
  // and focus fell to <body> with the unmounted textarea. `posted` feeds
  // the composer's status line and its "View post" link (PostedNotice);
  // each post is a fresh event, so a second post is announced as well.
  const { posted, record: recordPost, clear: clearPosted } = usePostedEvent();
  const focusTriggerAfterClose = useRef(false);

  // Giphy integration — fetched once per session, cached. Drives the
  // GIF button visibility (admin disabled → button hidden entirely
  // per the §4.16 contract).
  const giphyConfig = useGiphyIntegration({ enabled: expanded && pageId === undefined && !isFixed });
  const giphyEnabled = giphyConfig.data?.enabled === true;

  const clearAttachment = () => {
    photoPickRef.current += 1;
    setPreparingPhoto(false);
    setAttachedFile(null);
    setPreviewUrl((current) => {
      if (current !== null) {
        URL.revokeObjectURL(current);
      }
      return null;
    });
    setAltText("");
  };

  const clearGif = () => {
    setSelectedGif(null);
    setGifPickerOpen(false);
  };

  const clearAllAttachments = () => {
    clearAttachment();
    clearGif();
  };

  // Shared tail of every successful submit: reset the draft, collapse,
  // say it worked, and send focus back to the trigger once it is
  // focusable again (it is inert while the form is open).
  const finishPost = (actId: number | null) => {
    setDraft(EMPTY_DRAFT);
    setVisibility("members_only");
    setError(null);
    setExpanded(false);
    recordPost(actId);
    focusTriggerAfterClose.current = true;
    onPosted?.(actId);
    onClose?.();
  };

  const { isPending, submit } = useInlineComposerSubmit({
    groupId,
    visibility,
    hallFeed,
    pageId,
    profile,
    altText,
    onStatusSuccess: (actId) => {
      finishPost(actId);
    },
    onPhotoSuccess: (actId) => {
      clearAttachment();
      finishPost(actId);
    },
    onGifSuccess: (actId) => {
      clearGif();
      finishPost(actId);
    },
    onError: setError,
  });

  // After a post or a discard: the collapse has rendered and the trigger is no longer
  // inert, so focus lands on it instead of falling to <body>.
  useEffect(() => {
    if (expanded || !focusTriggerAfterClose.current) return;
    focusTriggerAfterClose.current = false;
    triggerRef.current?.focus();
  }, [expanded, posted]);

  // A new draft starts: the last post's status line has served its turn.
  useEffect(() => {
    if (expanded) clearPosted();
  }, [expanded, clearPosted]);

  // Measured as it is sent: the server's limit counts the mention tokens.
  const wire    = useMemo(() => draftToWire(draft), [draft]);
  const trimmed = wire.trim();
  const length  = wire.length;
  const overCap = length > maxLength;

  // §3.3.12 — derived mention state.
  //
  // `mentionCount` counts the tokens that will be sent, for the cap. That
  // includes one somebody pasted in as text.
  //
  // `mentionTrigger` is "are we currently typing an @-prefix that
  // should open the picker?" — derived from (content, caretPos,
  // mentions). Active when the caret is just after `@<word-chars>`
  // and `@` is at start-of-string OR preceded by whitespace/punctuation.
  // The "@" of a mention that is already there never opens it again.
  const mentionCount   = useMemo(() => wire.match(MENTION_TOKEN_RE)?.length ?? 0, [wire]);
  const mentionTrigger = useMemo(
    () => detectMentionTrigger(draft, caretPos),
    [draft, caretPos]
  );
  // H3: Esc dismisses the picker for THIS `@` (keyed by its position).
  // Typing on keeps it dismissed; a different `@` — or the same spot once
  // the trigger has gone inactive and come back — opens it again.
  const [dismissedMentionAnchor, setDismissedMentionAnchor] = useState<number | null>(null);
  const activeMentionAnchor = mentionTrigger.active ? mentionTrigger.anchor : null;
  useEffect(() => {
    if (activeMentionAnchor === null) setDismissedMentionAnchor(null);
  }, [activeMentionAnchor]);
  const mentionPickerOpen =
    expanded &&
    !isFixed &&
    mentionTrigger.active &&
    mentionTrigger.anchor !== dismissedMentionAnchor &&
    !isPending;
  const overMentionCap    = !isFixed && mentionCount > MENTIONS_PER_POST_MAX;
  // v1.5: photo-only / GIF-only posts are valid. `canSubmit` requires
  // SOMETHING — text OR photo OR GIF. Keeps casual posting frictionless
  // ("post this meme" doesn't need a caption).
  // §3.3.12 — pre-flight mention cap. Server still enforces; client
  // gate skips the round-trip + lets the cap message render inline.
  const canSubmit =
    (trimmed !== "" || attachedFile !== null || selectedGif !== null) &&
    !overCap &&
    !overMentionCap &&
    !preparingPhoto &&
    !isPending;

  // Click-outside-collapse — only when text AND both attachment slots
  // are empty, so a stray tap can't erase a draft OR a selected
  // photo OR a selected GIF. Same idiom GlobalSearch uses.
  useEffect(() => {
    if (!expanded || isFixed) return undefined;
    const isEmpty = () =>
      content.trim() === "" && attachedFile === null && !preparingPhoto && selectedGif === null;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (containerRef.current === null) return;
      if (!(event.target instanceof Node)) return;
      if (containerRef.current.contains(event.target)) return;
      if (isEmpty()) {
        setExpanded(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && isEmpty()) {
        setExpanded(false);
        textareaRef.current?.blur();
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded, isFixed, content, attachedFile, preparingPhoto, selectedGif]);

  // Autofocus textarea on expand. The state-driven render means the
  // textarea remounts each time, so the ref is fresh when this fires.
  // Not in a window that opens with it on a phone: the keyboard would come
  // up over the photo, GIF and POST buttons before a word is written.
  const opensInWindow = hosted === true && initialExpanded === true;
  useEffect(() => {
    if (!expanded || isFixed || (opensInWindow && readTouchOnly())) return;
    textareaRef.current?.focus();
  }, [expanded, isFixed, opensInWindow]);

  // A post from a field that stays: POST is off again and drops the focus.
  // To the form, not into the field, which would open a phone's keyboard.
  useEffect(() => {
    if (isFixed && posted !== null && !isPending) focusWhatIsLeft([], containerRef.current);
  }, [isFixed, posted, isPending]);

  // Cleanup any pending blob URL on unmount so the browser doesn't
  // leak object URLs for a composer that disappeared mid-flight.
  useEffect(() => {
    return () => {
      if (previewUrl !== null) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Leaving the composer also drops a photo still being prepared.
  useEffect(() => {
    return () => {
      photoPickRef.current += 1;
    };
  }, []);

  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    // Reset so picking the same photo again still fires a change event.
    event.target.value = "";
    if (file !== null) void attachPhoto(file);
  };

  const attachPhoto = async (file: File): Promise<void> => {
    photoPickRef.current += 1;
    const pick = photoPickRef.current;
    const isCurrent = () => photoPickRef.current === pick;
    setError(null);
    setPreparingPhoto(true);
    try {
      const photo = await prepareImage(file, "postPhoto");
      if (!isCurrent()) return;
      // Single-attachment-per-post invariant: picking a photo silently
      // replaces any selected GIF (and vice versa in handleGifSelect).
      clearGif();
      // Replace any prior attachment + revoke its preview URL.
      setPreviewUrl((current) => {
        if (current !== null) URL.revokeObjectURL(current);
        return URL.createObjectURL(photo);
      });
      setAttachedFile(photo);
    } catch (err) {
      if (!isCurrent()) return;
      setError(
        err instanceof UnusableImageError && err.reason === "too_large"
          ? "Photo is too large. 5 MB max."
          : "Photo must be JPEG, PNG, WebP, or GIF.",
      );
    } finally {
      if (isCurrent()) setPreparingPhoto(false);
    }
  };

  const handleGifSelect = (gif: GiphySearchResult) => {
    // Single-attachment-per-post invariant: picking a GIF silently
    // replaces any attached photo. Mirror of handleFileSelect.
    clearAttachment();
    setError(null);
    setSelectedGif(gif);
    closeGifPicker();
  };
  const closeGifPicker = () => {
    setGifPickerOpen(false);
    backToField(textareaRef.current, gifButtonRef.current);
  };

  // §3.3.12 — handle a candidate selection from the mention popover.
  //
  // Puts "@" and the member's name in place of the partial `@<prefix>` the
  // user had typed, with a single space after it so the caret lands ready
  // for the next word.
  const handleMentionSelect = (c: MentionSearchCandidate) => {
    if (!mentionTrigger.active) return;
    if (mentionCount >= MENTIONS_PER_POST_MAX) {
      // Pre-flight cap. Server enforces too, but blocking client-side
      // saves the round-trip + gives a clearer error.
      setError(
        `Up to ${MENTIONS_PER_POST_MAX} mentions per post — remove one before adding another.`
      );
      return;
    }
    setError(null);
    applyDraft(insertMention(draft, mentionTrigger.anchor, caretPos, c));
  };

  // Every change of the text goes through here, so the mentions move with it.
  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>): void => {
    const { value, selectionEnd } = e.target;
    const edited = editDraft(draft, value, selectionEnd);
    if (edited.draft.text === value) {
      setDraft(edited.draft);
      setCaretPos(selectionEnd);
    } else {
      applyDraft(edited);
    }
    if (error !== null) setError(null);
    if (isFixed) clearPosted();
  };

  // A draft the browser didn't make itself: put the caret where it belongs.
  const applyDraft = (next: { draft: MentionDraft; caret: number }): void => {
    caretAfterRender.current = next.caret;
    setDraft(next.draft);
    setCaretPos(next.caret);
  };
  useLayoutEffect(() => {
    const caret = caretAfterRender.current;
    if (caret === null) return;
    caretAfterRender.current = null;
    textareaRef.current?.focus();
    textareaRef.current?.setSelectionRange(caret, caret);
  }, [draft]);

  // Keep `caretPos` in sync with the textarea so mention-trigger
  // detection stays accurate. Three event paths cover the cases:
  //   - typing → handleTextChange
  //   - arrow keys / mouse drag-to-position → onSelect
  //   - blur/refocus → next onSelect on focus
  const syncCaretFromEvent = (
    e: SyntheticEvent<HTMLTextAreaElement>
  ): void => {
    const el = e.currentTarget;
    setCaretPos(el.selectionEnd);
  };

  const closeMentionPicker = (): void => {
    // H3: dismiss the picker for the `@` it is showing for; the textarea
    // is untouched. See `dismissedMentionAnchor`.
    if (mentionTrigger.active) setDismissedMentionAnchor(mentionTrigger.anchor);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setError(null);
    submit({ trimmed, attachedFile, selectedGif });
  };

  // The post as plain prose for the long-form handoff.
  const contentAsPlainText = (): string => draftToProse(draft);

  const dismiss = () => {
    setDraft(EMPTY_DRAFT);
    clearAllAttachments();
    setVisibility("members_only");
    setError(null);
    setExpanded(false);
    focusTriggerAfterClose.current = true;
    onClose?.();
  };

  const hasPhoto = attachedFile !== null;
  const hasGif   = selectedGif !== null;
  const hasAttachment = hasPhoto || preparingPhoto || hasGif;
  // Mirrors the collapsed row's copy so expanding doesn't jump-cut the
  // prompt: groupId pins "Post to this group…", otherwise the rotating
  // suffix carries over frozen at whatever it was showing pre-expand.
  const placeholder = profile !== undefined
    ? PROFILE_POSTS_COPY.field(profile.name)
    : hasAttachment
    ? "Add a caption (optional)…"
    : groupId !== undefined
      ? "Post to this group…"
      : pageId !== undefined
        ? "Post to this page…"
        : `What's the ${COMPOSER_PROMPTS[promptIndex] ?? COMPOSER_PROMPTS[0]}`;

  return {
    // expand/collapse + prompt rotation
    expanded,
    setExpanded,
    promptIndex,
    setPromptPaused,
    // F-258 M6: the last successful post + the trigger focus returns to
    posted,
    triggerRef,
    // body + validation
    content,
    handleTextChange,
    contentAsPlainText,
    error,
    trimmed,
    length,
    maxLength,
    overCap,
    canSubmit,
    isPending,
    // §4.7.6 visibility
    visibility,
    setVisibility,
    // photo slot
    attachedFile,
    preparingPhoto,
    previewUrl,
    altText,
    setAltText,
    clearAttachment,
    handleFileSelect,
    // GIF slot
    selectedGif,
    gifPickerOpen,
    setGifPickerOpen,
    closeGifPicker,
    clearGif,
    handleGifSelect,
    giphyConfig,
    giphyEnabled,
    // §3.3.12 mentions
    mentionCount,
    mentionTrigger,
    mentionPickerOpen,
    overMentionCap,
    mentionActiveOptionId,
    setMentionActiveOptionId,
    handleMentionSelect,
    syncCaretFromEvent,
    closeMentionPicker,
    // refs
    containerRef,
    textareaRef,
    fileInputRef,
    gifButtonRef,
    // submit + lifecycle
    handleSubmit,
    dismiss,
    // derived attachment flags
    hasPhoto,
    hasGif,
    hasAttachment,
    placeholder,
  };
}

// ─────────────────────────────────────────────────────────────────────
// §3.3.12 — mention helpers (Phase 1d)
// ─────────────────────────────────────────────────────────────────────

/**
 * Detect whether the caret is currently positioned at an active
 * mention trigger — i.e. "@<prefix>" where:
 *   - `@` is at start-of-text OR preceded by whitespace / punctuation
 *     (rejects email-like patterns: `foo@bar` should NOT trigger)
 *   - the prefix between `@` and caret contains no whitespace
 *   - that `@` is not a mention's own: at the end of "@Mara", or typing on
 *     after it, the picker stays closed
 *
 * Returns the prefix + its anchor offset on hit; otherwise inactive.
 */
type MentionTrigger =
  | { active: false }
  | { active: true; query: string; anchor: number };

const TRIGGER_BREAK_RE = /[\s.,;:!?(){}\[\]<>'"]/;

function detectMentionTrigger(
  { text, mentions }: MentionDraft,
  caretPos: number
): MentionTrigger {
  if (caretPos < 1 || caretPos > text.length) return { active: false };

  const inMention = (at: number) => mentions.some((m: DraftMention) => at >= m.start && at < m.end);

  // Walk back from caret looking for the `@`. Bail on whitespace
  // (mention prefix can't contain whitespace).
  let i = caretPos - 1;
  while (i >= 0) {
    const ch = text.charAt(i);
    if (inMention(i)) return { active: false };
    if (ch === "@") {
      // `@` must be at start-of-text or preceded by a break char.
      if (i === 0) {
        return {
          active: true,
          query: text.substring(i + 1, caretPos),
          anchor: i,
        };
      }
      const prev = text.charAt(i - 1);
      if (TRIGGER_BREAK_RE.test(prev)) {
        return {
          active: true,
          query: text.substring(i + 1, caretPos),
          anchor: i,
        };
      }
      return { active: false };
    }
    if (TRIGGER_BREAK_RE.test(ch)) return { active: false };
    i--;
  }
  return { active: false };
}
