"use client";

/**
 * BodyEditor — split-view markdown editor for the blog composer.
 *
 * Layout modes:
 *   - `compose` — textarea only (mobile default)
 *   - `preview` — rendered markdown only (full visual check)
 *   - `both` — side-by-side textarea + preview (desktop default)
 *
 * Preview rendering is debounced at 150ms so the compose pane stays
 * responsive at native typing speed on long posts.
 *
 * Auto-save: the body string is persisted to localStorage every 5
 * seconds under the viewer-scoped `bcc.blog.draft::{viewer id}`. The
 * composer is the canonical reader of that key; this component just
 * writes it. On a successful submit the composer clears the key. No key
 * means the viewer is not known yet, and nothing is written — an
 * unpublished body must never land somewhere another viewer reads.
 *
 * Pictures: "Add picture" uploads one and puts it in at the cursor, as a
 * paragraph of its own (`BodyPictureUpload`). A writer who went on writing
 * meanwhile, here or in another field, isn't moved.
 *
 * Excerpt is a separate field on the composer, NOT in this editor.
 * The excerpt textarea is small + bounded; the body is the unbounded
 * markdown surface.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { counterToneClass } from "@/lib/counter-tone";
import { BLOG_FULL_TEXT_MAX_LENGTH } from "@/lib/api/types";
import { codeBlockEnd, insertBlock, pictureMarkup, placeWhileTyping, withoutPictures } from "@/lib/blog/body-pictures";

import { BodyPictureUpload } from "./BodyPictureUpload";
import { BlogMarkdownRenderer } from "./markdown/BlogMarkdownRenderer";

type EditorMode = "compose" | "preview" | "both";

export interface BodyEditorProps {
  value: string;
  onChange: (next: string) => void;
  /**
   * localStorage key for auto-save. The composer derives this from the
   * signed-in viewer's scope; the editor doesn't compute it. Omitted when
   * the viewer is unknown, which means "do not autosave".
   */
  autosaveKey?: string;
  /** True while a picked picture is neither added nor cancelled. */
  onPicturePendingChange?: (pending: boolean) => void;
  disabled?: boolean;
}

export function BodyEditor({
  value,
  onChange,
  autosaveKey,
  onPicturePendingChange,
  disabled = false,
}: BodyEditorProps) {
  const [mode, setMode] = useState<EditorMode>("both");
  const [previewSrc, setPreviewSrc] = useState(value);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // Debounce preview update.
  useEffect(() => {
    const id = window.setTimeout(() => setPreviewSrc(value), 150);
    return () => window.clearTimeout(id);
  }, [value]);

  // Auto-save body to localStorage every 5s when the key is provided.
  useEffect(() => {
    if (autosaveKey === undefined || autosaveKey === "") return;
    const id = window.setInterval(() => {
      try {
        window.localStorage.setItem(autosaveKey, value);
        setSavedAt(Date.now());
      } catch {
        // Quota / disabled storage — silent failure; the writer can
        // still publish, just no offline recovery.
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [autosaveKey, value]);

  // Where a picture goes: the cursor, or where it was when the writer left
  // the text (the textarea is gone in preview mode). Before the first visit
  // to the text that is null, and the picture goes at the end.
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastCursorRef = useRef<number | null>(null);
  // The text as it is NOW: a picture lands seconds after it was sent, and
  // the writer may have typed since.
  const valueRef = useRef(value);
  valueRef.current = value;

  const pictureAreaRef = useRef<HTMLDivElement>(null);
  // New text sends the field's cursor to its end; this is where it belongs.
  const selectionRef = useRef<{ start: number; end: number } | null>(null);
  useLayoutEffect(() => {
    const selection = selectionRef.current;
    selectionRef.current = null;
    if (selection === null || textareaRef.current === null) return;
    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(selection.start, selection.end);
  }, [value]);

  const insertPicture = ({ url, description }: { url: string; description: string }) => {
    const text = valueRef.current;
    const field = textareaRef.current;
    const focused = document.activeElement;
    const picture = pictureMarkup(url, description);

    if (field !== null && field === focused) {
      const { selectionStart: start, selectionEnd: end } = field;
      const place = placeWhileTyping(text, end);
      const next = insertBlock(text, place.at, picture);
      selectionRef.current = place.onEmptyLine ? { start: next.cursor, end: next.cursor } : { start, end };
      onChange(next.text);
      return;
    }

    const left = lastCursorRef.current ?? text.length;
    const next = insertBlock(text, codeBlockEnd(text, left) ?? left, picture);
    lastCursorRef.current = next.cursor;
    // Go on in the text, unless the writer is already in another field.
    if (focused === null || focused === document.body || pictureAreaRef.current?.contains(focused) === true) {
      selectionRef.current = { start: next.cursor, end: next.cursor };
    }
    onChange(next.text);
  };

  const len = value.length;
  const overCap = len > BLOG_FULL_TEXT_MAX_LENGTH;
  const tone = counterToneClass(len, BLOG_FULL_TEXT_MAX_LENGTH, BLOG_FULL_TEXT_MAX_LENGTH - 1000);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="bcc-mono text-[10px] tracking-[0.18em] text-bcc-text-secondary">
          BODY · MARKDOWN <span className="text-bcc-text-safety">*</span>
        </span>
        <div role="tablist" aria-label="Editor mode" className="flex items-center gap-1">
          {(["compose", "preview", "both"] as const).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(m)}
                className={
                  "bcc-mono shrink-0 border px-2 py-1 text-[10px] tracking-[0.18em] transition " +
                  (active
                    ? "border-safety text-bcc-text-safety"
                    : "border-transparent text-bcc-text-secondary hover:border-bcc-border hover:text-bcc-text")
                }
              >
                {m.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={pictureAreaRef}>
        <BodyPictureUpload onInsert={insertPicture} onPendingChange={onPicturePendingChange} disabled={disabled} />
      </div>

      <div
        className={
          "flex gap-3 " +
          (mode === "both" ? "flex-col lg:flex-row" : "flex-col")
        }
      >
        {(mode === "compose" || mode === "both") && (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={(e) => {
              lastCursorRef.current = e.currentTarget.selectionEnd;
            }}
            onKeyDown={(e) => {
              // Tab inserts two spaces instead of changing focus —
              // markdown lists / code blocks need it. Shift-Tab still
              // defocuses for keyboard nav.
              if (e.key === "Tab" && !e.shiftKey) {
                e.preventDefault();
                const t = e.currentTarget;
                const start = t.selectionStart;
                const end = t.selectionEnd;
                const next = value.slice(0, start) + "  " + value.slice(end);
                onChange(next);
                // Restore cursor after the inserted spaces on next tick.
                requestAnimationFrame(() => {
                  t.selectionStart = t.selectionEnd = start + 2;
                });
              }
            }}
            placeholder="Write your article in markdown. # Headings, **bold**, ```solidity code blocks```, @handles, $validator:akashvalop1…, ENS names, and 0x… tx hashes all render natively."
            rows={20}
            maxLength={BLOG_FULL_TEXT_MAX_LENGTH + 1000}
            disabled={disabled}
            className="bcc-mono w-full flex-1 resize-y rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-3 py-2 text-[13px] leading-relaxed text-bcc-text placeholder:text-bcc-text-placeholder focus:border-bcc-accent focus:ring-1 focus:ring-bcc-accent focus:outline-none disabled:opacity-60"
            style={{ minHeight: "320px" }}
          />
        )}

        {(mode === "preview" || mode === "both") && (
          <div
            className="flex-1 overflow-y-auto rounded-bcc-md border border-bcc-input-border bg-bcc-input-bg px-4 py-3"
            style={{ minHeight: "320px", maxHeight: mode === "preview" ? "70vh" : "auto" }}
          >
            {previewSrc.trim() === "" ? (
              <p className="bcc-mono text-[11px] text-bcc-text-secondary">
                Live preview renders here.
              </p>
            ) : (
              <BlogMarkdownRenderer body={previewSrc} memberArticle />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="bcc-mono text-[10px] text-bcc-text-secondary">
          {savedAt !== null ? `Auto-saved ${formatAgo(savedAt)}` : "Auto-save runs every 5s"}
        </span>
        <span className="bcc-mono text-[10px] text-bcc-text-secondary">
          {/*
            Read time + word count. Descriptive ("~4 min read · 920
            words"), never prescriptive — no "aim for", no "longer
            posts perform better." Per §2.7 cadence-pressure policy.
          */}
          {formatReadTime(value)} · {formatWordCount(value)}
        </span>
        <span className={`bcc-mono text-[10px] ${tone}`}>
          {len.toLocaleString()} / {BLOG_FULL_TEXT_MAX_LENGTH.toLocaleString()}
          {overCap && (
            <span className="ml-2">(over by {(len - BLOG_FULL_TEXT_MAX_LENGTH).toLocaleString()})</span>
          )}
        </span>
      </div>
    </div>
  );
}

// Words-per-minute for read-time calc. 200 is the industry-standard
// "average adult on screen" rate (Nielsen, Medium, Substack all use
// it within ±15). We render the result rounded UP to the next whole
// minute so a 199-word post reads as "1 min" rather than "0 min."
const READ_WORDS_PER_MINUTE = 200;

function countWords(text: string): number {
  const trimmed = withoutPictures(text).trim();
  if (trimmed === "") return 0;
  // Split on any run of whitespace. Markdown noise (asterisks,
  // brackets, backticks) doesn't get stripped — a "word" here is a
  // whitespace-bounded token, which over-counts slightly for code-
  // heavy posts but matches what most authors expect from a word
  // counter (it's what GitHub / Notion / Substack do).
  return trimmed.split(/\s+/).length;
}

function formatReadTime(text: string): string {
  const words = countWords(text);
  if (words === 0) return "0 min read";
  const minutes = Math.max(1, Math.ceil(words / READ_WORDS_PER_MINUTE));
  return `~${minutes} min read`;
}

function formatWordCount(text: string): string {
  const words = countWords(text);
  return `${words.toLocaleString()} ${words === 1 ? "word" : "words"}`;
}

function formatAgo(ms: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ago`;
}
