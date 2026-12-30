"use client";

/**
 * BlogComposer — V1 crypto-native article composer.
 *
 * Orchestrates: TitleInput · CategoryPicker · CoverImageUpload ·
 * BodyEditor · ChainTagsPicker · TagsInput · DisclosureBlock ·
 * StatusToggle.
 *
 * Submit:
 *   - new post → POST /bcc/v1/posts {kind: "blog", …}
 *   - existing post (editingPostId set) → PATCH /bcc/v1/posts/{id}
 *     The composer is presentation-only: it accepts `editingPostId` +
 *     `initialValues` from BlogPanel. BlogPanel owns the `?edit=<id>`
 *     URL contract — it hydrates from the useUserBlog cache (fast path)
 *     or `GET /posts/{id}` (cold load / draft) and passes the result
 *     down. Drafts are reachable only via the GET path.
 *
 * Auto-save: `useBodyDraft` writes the body of a NEW article to the
 * viewer-scoped `bcc.blog.draft::{viewer id}`. BlogComposer restores that
 * draft once the viewer is known, if one exists AND nothing has been typed
 * yet. Publishing clears it. Editing an existing article never reads,
 * writes or clears it: that key holds the article the member hasn't
 * published yet.
 *
 * Long-form handoff: a status post moved here from the status composer
 * arrives as that same draft (the body) plus a one-shot handoff record
 * (`lib/blog/long-form-handoff`) carrying the cover and a notice. It is
 * consumed once the viewer is known, in create mode only, and deleted on
 * read.
 *
 * Disclosure normalization: empty `{tickers: [], note: ''}` is sent
 * as `null` (server rejects empty struct as bcc_invalid_request).
 *
 * §A2 server-pinned copy: errors come back via the API envelope;
 * the composer humanizes via lib/api/errors.humanizeCode against a
 * code→copy map declared in this file (presentation copy owned at
 * call site, never derived from err.message).
 */

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import {
  BLOG_EXCERPT_MAX_LENGTH,
  BLOG_EXCERPT_MIN_LENGTH,
  type BlogCategory,
  type BlogDisclosure,
} from "@/lib/api/types";
import { counterToneClass } from "@/lib/counter-tone";
import { createBlog, updateBlog } from "@/lib/api/posts-endpoints";
import { humanizeCode } from "@/lib/api/errors";
import { useViewerScope } from "@/hooks/useViewerScope";
import { scopedKey } from "@/lib/auth/viewer-scope";
import {
  ARTICLE_HANDOFF_EVENT,
  BLOG_DRAFT_KEY_BASE,
  consumeLongFormHandoff,
  type LongFormHandoff,
} from "@/lib/blog/long-form-handoff";
import { FEED_ITEM_QUERY_KEY_ROOT } from "@/hooks/useFeed";
import { USER_BLOG_QUERY_KEY_ROOT } from "@/hooks/useUserBlog";

import { BodyEditor } from "./BodyEditor";
import { CategoryPicker } from "./CategoryPicker";
import { ChainTagsPicker } from "./ChainTagsPicker";
import { CoverImageUpload, type CoverImageValue } from "./CoverImageUpload";
import { DisclosureBlock } from "./DisclosureBlock";
import { SourcesField } from "./SourcesField";
import { StatusToggle, type BlogStatus } from "./StatusToggle";
import { TagsInput } from "./TagsInput";
import { TitleInput } from "./TitleInput";
import { useBodyDraft } from "./useBodyDraft";

export interface BlogComposerInitialValues {
  title?: string;
  excerpt?: string;
  content?: string;
  category?: BlogCategory;
  tags?: string[];
  chain_tags?: string[];
  disclosure?: BlogDisclosure | null;
  sources?: string[];
  cover_image?: CoverImageValue | null;
  status?: BlogStatus;
}

export interface BlogComposerProps {
  onSubmitSuccess?: () => void;
  /** When set, submit calls PATCH /posts/{id} instead of POST /posts. */
  editingPostId?: number;
  initialValues?: BlogComposerInitialValues;
}

/**
 * Factual, shown once after a post moves here: what became of its text, then
 * of its picture. Null when nothing came along. An article that has a cover
 * already isn't told to add one.
 */
function handoffCopy({ text, notice, cover }: LongFormHandoff, hasCover: boolean): string | null {
  const lines = [
    text === "moved" && "Your post text moved here.",
    text === "added" && "Your post text is at the end of your article.",
    text === "none" && cover !== null && "Your photo is the cover now.",
    notice === "photo_failed" &&
      `The photo couldn't be used as a cover${hasCover ? "." : "; you can add one below."}`,
    notice === "gif_dropped" &&
      `A GIF can't be used as a cover${hasCover ? "." : "; you can add an image below."}`,
  ];
  return lines.filter((line) => line !== false).join(" ") || null;
}

const COMPOSER_COPY: Record<string, string> = {
  bcc_unauthorized:   "Sign in to publish.",
  bcc_forbidden:      "You don't have permission to edit this article.",
  bcc_not_found:      "Article not found — it may have been deleted.",
  bcc_invalid_request: "One of the fields didn't validate. Check title, category, and disclosure.",
  bcc_rate_limited:   "Slow down — too many submissions in a short window.",
  bcc_unavailable:    "Publishing is temporarily unavailable. Try again shortly.",
};

export function BlogComposer({
  onSubmitSuccess,
  editingPostId,
  initialValues,
}: BlogComposerProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  // The draft body is scoped to the VIEWER, not to their handle. The old
  // `bcc.blog.draft.${handle ?? "anon"}` key had two defects: the fallback
  // meant two different people writing while their sessions resolved both
  // used `…draft.anon`, so one could have the other's body restored into
  // their composer; and a handle can be renamed and reclaimed, so it does
  // not durably name an owner. A null key means "we do not know who this
  // is yet" — nothing is read and nothing is written until we do.
  const scope = useViewerScope();
  const viewerDraftKey = scopedKey(BLOG_DRAFT_KEY_BASE, scope);
  const autosaveKey = editingPostId === undefined ? viewerDraftKey : null;

  const [title,     setTitle]     = useState(initialValues?.title ?? "");
  const [excerpt,   setExcerpt]   = useState(initialValues?.excerpt ?? "");
  const [body,      setBody]      = useState(initialValues?.content ?? "");
  const [category,  setCategory]  = useState<BlogCategory | null>(initialValues?.category ?? null);
  const [tags,      setTags]      = useState<string[]>(initialValues?.tags ?? []);
  const [chainTags, setChainTags] = useState<string[]>(initialValues?.chain_tags ?? []);
  const [disclosure, setDisclosure] = useState<BlogDisclosure | null>(initialValues?.disclosure ?? null);
  const [sources,   setSources]   = useState<string[]>(initialValues?.sources ?? []);
  const [cover,     setCover]     = useState<CoverImageValue | null>(initialValues?.cover_image ?? null);
  const [status,    setStatus]    = useState<BlogStatus>(initialValues?.status ?? "publish");

  const [submitting, setSubmitting] = useState(false);
  // A picked picture that isn't in the text yet would be lost on publish.
  const [picturePending, setPicturePending] = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const draft = useBodyDraft(autosaveKey, body);

  /**
   * Restore the auto-saved draft once, when no initialValues were supplied.
   *
   * Keyed on `autosaveKey` rather than on mount, because at mount the
   * session is often still loading and the key is null — a mount-only read
   * would find nothing and silently drop the writer's saved body. The latch
   * keeps it to one restore per composer, and the `body !== ""` check means
   * a restore arriving after someone has started typing never overwrites
   * what they are in the middle of writing.
   */
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    if (initialValues !== undefined || autosaveKey === null) return;
    restoredRef.current = true;
    if (body !== "") return;
    const saved = draft.restore();
    if (saved !== null) setBody(saved);
    // `initialValues` and `body` are read, not tracked: this is deliberately
    // one restore, decided by the key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosaveKey]);

  /**
   * Consume a long-form handoff once, in create mode, once the viewer is
   * known. The record is deleted on read, so a second mount finds nothing.
   * The body itself arrives through the draft restore above.
   *
   * A post can also move here while this editor is open: the New Post window
   * opens over any page. `arrivals` counts those. The body is read again only
   * when the post brought text; otherwise what is on screen is the newest.
   */
  const [arrivals, setArrivals] = useState(0);
  const isNewArticle = initialValues === undefined && editingPostId === undefined;
  useEffect(() => {
    if (!isNewArticle || scope === null) return;
    const onHandoff = (e: Event) => {
      e.preventDefault();
      setArrivals((n) => n + 1);
    };
    window.addEventListener(ARTICLE_HANDOFF_EVENT, onHandoff);
    return () => window.removeEventListener(ARTICLE_HANDOFF_EVENT, onHandoff);
  }, [isNewArticle, scope]);

  const consumedRef = useRef(-1);
  useEffect(() => {
    if (consumedRef.current === arrivals) return;
    if (initialValues !== undefined || scope === null) return;
    consumedRef.current = arrivals;
    const handoff = consumeLongFormHandoff(scope);
    if (handoff === null) return;
    if (arrivals > 0 && handoff.text !== "none") {
      const saved = draft.restore();
      if (saved !== null) setBody(saved);
    }
    // A cover that was chosen here stays; the sentence says so.
    const coverKept = handoff.cover !== null && cover !== null;
    if (handoff.cover !== null && !coverKept) setCover(handoff.cover);
    setHandoffNotice(
      handoffCopy(
        coverKept ? { ...handoff, cover: null, notice: "photo_failed" } : handoff,
        cover !== null,
      ),
    );
    // Whoever chose "Article" in the composer came for this form, not for the
    // top of their profile. The form, not a field: a field would open the
    // phone's keyboard over it. A frame later, because the window that closes
    // gives the focus back to the button that opened it.
    requestAnimationFrame(() => {
      formRef.current?.focus({ preventScroll: true });
      formRef.current?.scrollIntoView({ block: "start" });
    });
    // The rest is read, not tracked — same one-shot rule as the draft
    // restore.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, arrivals]);

  const lockReasonId = useId();
  const excerptTrimmed = excerpt.trim();
  const excerptUnderMin = excerptTrimmed.length > 0 && excerptTrimmed.length < BLOG_EXCERPT_MIN_LENGTH;

  const excerptFits =
    excerptTrimmed.length >= BLOG_EXCERPT_MIN_LENGTH &&
    excerptTrimmed.length <= BLOG_EXCERPT_MAX_LENGTH;
  // What the button waits for, in the order and the words of the form.
  const missing = [
    category === null && "a category",
    title.trim() === "" && "a title",
    !excerptFits && `an excerpt of ${BLOG_EXCERPT_MIN_LENGTH} to ${BLOG_EXCERPT_MAX_LENGTH} characters`,
    body.trim() === "" && "the body",
  ].filter((part) => part !== false);

  const locked = picturePending || missing.length > 0;
  const canSubmit = !submitting && !locked;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || category === null) return;
    setSubmitting(true);
    setError(null);

    // Disclosure normalization: empty struct → null. The server
    // rejects `{tickers: [], note: ''}` as bcc_invalid_request.
    const normalizedDisclosure =
      disclosure !== null && (disclosure.tickers.length > 0 || disclosure.note.trim() !== "")
        ? disclosure
        : null;

    // Sources normalization: drop empty entries before submit. The
    // server runs the same pass server-side (trim + drop empties +
    // dedupe + cap) but pre-trimming here keeps the wire payload
    // tight and avoids round-tripping garbage.
    const normalizedSources = sources
      .map((s) => s.trim())
      .filter((s) => s !== "");

    try {
      if (editingPostId !== undefined) {
        await updateBlog(editingPostId, {
          title:           title.trim(),
          excerpt:         excerptTrimmed,
          content:         body.trim(),
          category,
          tags,
          chain_tags:      chainTags,
          disclosure:      normalizedDisclosure,
          // Always send sources on edit: [] clears, non-empty replaces.
          // Omitting would mean "unchanged," which would surprise a
          // writer who explicitly emptied the list.
          sources:         normalizedSources,
          cover_image_id:  cover?.attachment_id ?? 0,
          status,
        });
      } else {
        await createBlog({
          title:           title.trim(),
          excerpt:         excerptTrimmed,
          content:         body.trim(),
          category,
          tags,
          chain_tags:      chainTags,
          ...(normalizedDisclosure !== null ? { disclosure: normalizedDisclosure } : {}),
          ...(normalizedSources.length > 0 ? { sources: normalizedSources } : {}),
          ...(cover !== null ? { cover_image_id: cover.attachment_id } : {}),
          status,
        });
      }

      draft.clear();

      // Invalidate the blog-tab list so VIEW reflects the create/edit
      // without a hard reload. `router.refresh()` re-runs server
      // components but doesn't reach React Query's client cache —
      // useUserBlog hangs onto its paginated cache otherwise.
      void queryClient.invalidateQueries({
        queryKey: USER_BLOG_QUERY_KEY_ROOT,
      });
      // An article somebody has just read is held with its old text. The
      // composer knows the article's number, not the held post's, so every
      // held post goes; each is read again when it is opened.
      if (editingPostId !== undefined) {
        queryClient.removeQueries({ queryKey: FEED_ITEM_QUERY_KEY_ROOT });
      }

      onSubmitSuccess?.();
      router.refresh();
    } catch (err) {
      setError(humanizeCode(err, COMPOSER_COPY, "Couldn't publish — try again in a moment."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      ref={formRef}
      tabIndex={-1}
      onSubmit={(e) => {
        void handleSubmit(e);
      }}
      // scroll-mt clears the fixed site header.
      className="flex scroll-mt-24 flex-col gap-5"
      aria-label="Compose an article"
    >
      {handoffNotice !== null && (
        <div className="flex items-start justify-between gap-3 rounded-bcc-lg border border-dashed border-bcc-border px-3 py-2">
          <p role="status" className="bcc-mono text-[11px] text-bcc-text-secondary">
            {handoffNotice}
          </p>
          <button
            type="button"
            onClick={() => setHandoffNotice(null)}
            aria-label="Dismiss notice"
            title="Dismiss"
            className="bcc-mono -my-2 -mr-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-[14px] leading-none text-bcc-text-secondary hover:text-bcc-text"
          >
            ×
          </button>
        </div>
      )}
      <CategoryPicker value={category} onChange={setCategory} disabled={submitting} />
      <TitleInput value={title} onChange={setTitle} disabled={submitting} />
      <CoverImageUpload value={cover} onChange={setCover} disabled={submitting} />

      <label className="flex flex-col gap-1">
        <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          EXCERPT <span className="text-bcc-text-safety">*</span> · Floor teaser ({BLOG_EXCERPT_MIN_LENGTH}–{BLOG_EXCERPT_MAX_LENGTH} chars)
        </span>
        <textarea
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="One sentence that pulls people into the full article."
          rows={2}
          maxLength={BLOG_EXCERPT_MAX_LENGTH + 100}
          disabled={submitting}
          className="bcc-mono w-full resize-y rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-[12px] text-bcc-text placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent focus:outline-none disabled:opacity-60"
        />
        <span
          className={
            "bcc-mono self-end text-[10px] " +
            // underMin is this caller's own error condition, layered over the
            // shared ladder rather than pushed into it.
            (excerptUnderMin
              ? "text-bcc-text-error"
              : counterToneClass(
                  excerpt.length,
                  BLOG_EXCERPT_MAX_LENGTH,
                  BLOG_EXCERPT_MAX_LENGTH - 50,
                ))
          }
        >
          {excerpt.length} / {BLOG_EXCERPT_MAX_LENGTH}
          {excerptUnderMin && (
            <span className="ml-2">(need ≥ {BLOG_EXCERPT_MIN_LENGTH})</span>
          )}
        </span>
      </label>

      <BodyEditor
        value={body}
        onChange={setBody}
        // Omitted entirely, not passed as undefined, when nothing is
        // auto-saved: an edit, or a viewer who isn't known yet.
        {...(autosaveKey !== null ? { savedAt: draft.savedAt } : {})}
        onPicturePendingChange={setPicturePending}
        disabled={submitting}
      />

      <ChainTagsPicker value={chainTags} onChange={setChainTags} disabled={submitting} />
      <TagsInput value={tags} onChange={setTags} disabled={submitting} />
      <DisclosureBlock value={disclosure} onChange={setDisclosure} disabled={submitting} />
      <SourcesField value={sources} onChange={setSources} disabled={submitting} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-bcc-border pt-4">
        <StatusToggle value={status} onChange={setStatus} disabled={submitting} />
        {/* Not `disabled`: a keyboard couldn't reach it then, and a screen
            reader wouldn't read why it is locked. `handleSubmit` is the
            guard. */}
        <button
          type="submit"
          aria-disabled={!canSubmit}
          aria-describedby={locked ? lockReasonId : undefined}
          className={
            "bcc-stencil rounded-bcc-md px-5 py-2 text-[12px] tracking-[0.2em] transition " +
            (canSubmit
              ? "bg-bcc-accent text-bcc-on-accent hover:bg-bcc-accent-light"
              : "cursor-not-allowed bg-bcc-surface-active text-bcc-text-muted")
          }
        >
          {submitting
            ? "PUBLISHING…"
            : status === "draft"
              ? "SAVE DRAFT"
              : editingPostId !== undefined
                ? "UPDATE ARTICLE"
                : "PUBLISH ARTICLE"}
        </button>
      </div>

      {locked && (
        <div id={lockReasonId} className="-mt-2 flex flex-col gap-1 text-[12px] text-bcc-text-secondary sm:text-right">
          {missing.length > 0 && <p>Still missing: {missing.join(", ")}.</p>}
          {picturePending && (
            <p>A picture is waiting above the text. Add it to the article or cancel it first.</p>
          )}
        </div>
      )}

      {error !== null && (
        <p role="alert" className="bcc-mono text-[11px] text-bcc-text-error">
          {error}
        </p>
      )}
    </form>
  );
}
