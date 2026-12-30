/**
 * long-form-handoff — carries an over-limit status post into the blog
 * composer.
 *
 * Two viewer-scoped localStorage records, both written BEFORE the
 * composer navigates so BlogComposer can never mount ahead of them:
 *
 *   - the post text goes into the blog body draft
 *     (`bcc.blog.draft::<viewer>`), at the END of a draft that is already
 *     there: nothing here ever replaces one. BlogComposer already autosaves
 *     to that key and restores from it, so no second body channel exists;
 *   - the cover and the notice go into a one-shot handoff record
 *     (`bcc.blog.handoff::<viewer>`). BlogComposer reads it once, applies
 *     it, and deletes it. The family is registered in
 *     VIEWER_SCOPED_STORAGE_KEYS so sign-out clears it.
 *
 * Every storage access is wrapped: localStorage throws outright in some
 * private modes and when site data is blocked.
 */

import type { BlogCoverImageUploadResponse } from "@/lib/api/types";
import { scopedKey, type ViewerScope } from "@/lib/auth/viewer-scope";

/** Scoped per viewer at runtime: `bcc.blog.draft::<viewer id>`. */
export const BLOG_DRAFT_KEY_BASE = "bcc.blog.draft";

/** Scoped per viewer at runtime: `bcc.blog.handoff::<viewer id>`. */
export const LONG_FORM_HANDOFF_KEY_BASE = "bcc.blog.handoff";

/**
 * What happened to the post's attachment.
 *   - `none`         nothing was attached, or the photo became the cover
 *   - `photo_failed` the photo upload failed; no cover was set
 *   - `gif_dropped`  a GIF was attached; GIFs can't become a cover
 */
export type LongFormHandoffNotice = "none" | "photo_failed" | "gif_dropped";

/**
 * Where the post's text went.
 *   - `moved`  there was no draft; the text is the draft now
 *   - `added`  it is at the end of the draft that was there
 *   - `none`   the post had no text, only a photo or a GIF
 */
export type LongFormHandoffText = "moved" | "added" | "none";

export interface LongFormHandoff {
  cover: BlogCoverImageUploadResponse | null;
  notice: LongFormHandoffNotice;
  text: LongFormHandoffText;
}

/**
 * The post composer opens over any page, the article editor included. An
 * editor that is already open holds text it hasn't saved yet, and would write
 * its own text over an addition it doesn't know of. So it is asked to save
 * first, and told afterwards.
 */
export const SAVE_ARTICLE_DRAFT_EVENT = "bcc:save-article-draft";
export const ARTICLE_HANDOFF_EVENT = "bcc:article-handoff";

/** Whether an editor that is open right now takes the handoff in (it cancels the event). */
export function openEditorTakesHandoff(): boolean {
  return !window.dispatchEvent(new Event(ARTICLE_HANDOFF_EVENT, { cancelable: true }));
}

/** The draft as the writer sees it. Throws when storage can't be read. */
function readArticleDraft(key: string): string {
  window.dispatchEvent(new Event(SAVE_ARTICLE_DRAFT_EVENT));
  return window.localStorage.getItem(key) ?? "";
}

/** Whether `scope` has an article draft with text in it. */
export function hasArticleDraft(scope: ViewerScope): boolean {
  const key = scopedKey(BLOG_DRAFT_KEY_BASE, scope);
  if (key === null) return false;
  try {
    return readArticleDraft(key).trim() !== "";
  } catch {
    return false;
  }
}

/**
 * Write the body draft and the handoff record for `scope`. A post without
 * text (a photo only) leaves the draft alone.
 *
 * @returns `false` when the scope is unknown or storage threw — the
 *          caller must not clear the post or navigate, because nothing
 *          was carried.
 */
export function writeLongFormHandoff(
  scope: ViewerScope,
  body: string,
  handoff: Pick<LongFormHandoff, "cover" | "notice">,
): boolean {
  const draftKey = scopedKey(BLOG_DRAFT_KEY_BASE, scope);
  const handoffKey = scopedKey(LONG_FORM_HANDOFF_KEY_BASE, scope);
  if (draftKey === null || handoffKey === null) return false;
  try {
    let text: LongFormHandoffText = "none";
    if (body.trim() !== "") {
      const draft = readArticleDraft(draftKey);
      text = draft.trim() === "" ? "moved" : "added";
      window.localStorage.setItem(draftKey, text === "moved" ? body : `${draft.trimEnd()}\n\n${body}`);
    }
    window.localStorage.setItem(handoffKey, JSON.stringify({ ...handoff, text }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Read and delete the handoff record for `scope`. One-shot: a second call
 * returns `null`. A malformed record is deleted and ignored.
 */
export function consumeLongFormHandoff(scope: ViewerScope): LongFormHandoff | null {
  const key = scopedKey(LONG_FORM_HANDOFF_KEY_BASE, scope);
  if (key === null) return null;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    window.localStorage.removeItem(key);
  } catch {
    return null;
  }
  try {
    return parseHandoff(JSON.parse(raw));
  } catch {
    return null;
  }
}

function parseHandoff(value: unknown): LongFormHandoff | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const notice = record["notice"];
  if (notice !== "none" && notice !== "photo_failed" && notice !== "gif_dropped") {
    return null;
  }
  const text = record["text"];
  return {
    cover: parseCover(record["cover"]),
    notice,
    // A record from before this field always carried the text.
    text: text === "added" || text === "none" ? text : "moved",
  };
}

function parseCover(value: unknown): BlogCoverImageUploadResponse | null {
  if (typeof value !== "object" || value === null) return null;
  const c = value as Record<string, unknown>;
  const { attachment_id, url, width, height } = {
    attachment_id: c["attachment_id"],
    url: c["url"],
    width: c["width"],
    height: c["height"],
  };
  if (
    typeof attachment_id !== "number" ||
    attachment_id <= 0 ||
    typeof url !== "string" ||
    url === "" ||
    typeof width !== "number" ||
    typeof height !== "number"
  ) {
    return null;
  }
  return { attachment_id, url, width, height };
}
