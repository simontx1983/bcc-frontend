"use client";

/**
 * FeedPostBody — per-kind body renderers shared by `FeedItemCard` (the
 * feed row) and `PostDetail` (the permalink + modal view). Hoisted out
 * of FeedItemCard so both surfaces render an identical post body
 * without duplicating the review/blog/photo/gif markup.
 *
 * "use client" — PhotoBody/GifBody own the Lightbox's open/closed
 * state. The other exports here have no state of their own; Next
 * renders them fine as client components inside PostDetail's server
 * tree.
 */

import { useState, type ReactNode } from "react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

import { ArticleLabels } from "@/components/blog/ArticleLabels";
import { Lightbox } from "@/components/ui/Lightbox";
import { isWpMediaUrl } from "@/lib/media";
import { readString } from "@/components/feed/postBody";
import { reviewGradeTone } from "@/components/feed/review-grade-tones";
import { readBlogChainTags } from "@/lib/blog/article-body";
import { readMentions, renderTextWithMentions } from "@/lib/format/mentions";
import type { FeedItem } from "@/lib/api/types";

// ─────────────────────────────────────────────────────────────────────
// Review variant — grade chip + target page link + body text.
// Mirrors the review composer's grade tones (Trust/Caution); the
// tones live in review-grade-tones.ts, shared with the landing ledger.
// ─────────────────────────────────────────────────────────────────────

/** card_kind → entity-route prefix. Mirrors CardUrlMap on the server.
 *  `member` (v1.48) is a reviewed member — links to their /u profile. */
const REVIEW_KIND_PREFIX: Record<string, string> = {
  validator: "/v",
  project:   "/p",
  creator:   "/c",
  member:    "/u",
};

export function ReviewBody({ body }: { body: Record<string, unknown> }) {
  const grade      = readString(body, "grade") ?? "";
  const text       = readString(body, "text") ?? "";
  const pageHandle = readString(body, "page_handle") ?? "";
  const pageName   = readString(body, "page_name") ?? "";
  const pageKind   = readString(body, "page_kind") ?? "";

  const tone = reviewGradeTone(grade);
  // Server pre-resolves the entity kind so reviews of projects /
  // creators don't 404 by linking to /v/. Empty kind = unresolved
  // page; we suppress the link rather than guess.
  const prefix = REVIEW_KIND_PREFIX[pageKind];
  const targetHref =
    pageHandle !== "" && prefix !== undefined
      ? (`${prefix}/${pageHandle}` as Route)
      : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-2">
        {tone !== undefined && (
          <span
            className="bcc-mono rounded-full px-2 py-0.5 text-[10px] tracking-[0.18em]"
            style={{
              color:      tone.accent,
              background: "var(--bcc-surface-hover)",
              border:     `1px solid ${tone.accent}`,
            }}
          >
            {tone.label}
          </span>
        )}
        {pageName !== "" && targetHref !== null && (
          <Link
            href={targetHref}
            className="bcc-mono text-[11px] text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)] hover:underline"
          >
            on {pageName}
          </Link>
        )}
        {pageName !== "" && targetHref === null && (
          <span className="bcc-mono text-[11px] text-[var(--bcc-text-secondary)]">on {pageName}</span>
        )}
      </div>

      {text !== "" && <p className="font-serif text-[var(--bcc-text)] whitespace-pre-line break-words">{text}</p>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Blog excerpt variant — Floor context. Server hydrates body.excerpt
// only (full_text is empty on Floor). "Read article" opens the article's
// own page, without a prefetch: that would run the page's metadata read
// for every article in the feed.
// ─────────────────────────────────────────────────────────────────────

export function BlogExcerptBody({ item }: { item: Pick<FeedItem, "body" | "links"> }) {
  const { body, links } = item;

  return (
    <TitledExcerpt
      title={readString(body, "title") ?? ""}
      text={readString(body, "excerpt") ?? ""}
      href={links.self}
      linkText="READ ARTICLE →"
    >
      <ArticleLabels category={readString(body, "category")} chainTags={readBlogChainTags(body)} />
    </TitledExcerpt>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Announcement variant (contract §4.32.8) — title and summary; the text
// and the discussion are on the announcement's own page, never here.
// ─────────────────────────────────────────────────────────────────────

export function AnnouncementBody({ item }: { item: Pick<FeedItem, "body" | "links"> }) {
  const { body, links } = item;
  const title = readString(body, "title");
  if (title === null) return null;

  return (
    <TitledExcerpt
      title={title}
      text={readString(body, "summary") ?? ""}
      // A post link means that its validator page can't be opened: there is
      // no own page to read it on.
      href={links.self.startsWith("/post/") ? "" : links.self}
      linkText="READ ANNOUNCEMENT →"
    />
  );
}

/** A title over a short text, with a link to the page that has the rest. */
function TitledExcerpt({
  title,
  text,
  href,
  linkText,
  children,
}: {
  title: string;
  text: string;
  /** "" draws no link. */
  href: string;
  linkText: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 break-words">
      {children}
      {title !== "" && (
        <h3 className="bcc-stencil text-lg text-[var(--bcc-text)] leading-tight sm:text-xl">
          {title}
        </h3>
      )}
      {text !== "" && (
        <p className="font-serif text-[var(--bcc-text)] whitespace-pre-line break-words">{text}</p>
      )}
      {href !== "" && (
        <Link
          href={href as Route}
          prefetch={false}
          className="bcc-mono self-start text-[11px] tracking-[0.18em] text-[var(--bcc-text-secondary)] hover:text-[var(--bcc-text)] hover:underline"
        >
          {linkText}
        </Link>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Photo variant (v1.5) — caption (optional) above an inline image at
// the photo's natural aspect ratio. Click opens the native image in
// a new tab; lightbox / zoom is V2. The image is constrained by card
// width, capped at ~480px tall so a portrait photo doesn't stretch
// the feed row beyond reasonable scrollability.
//
// Per §A2 (no business logic on frontend), every visible field comes
// from the server view-model — `body.caption`, `body.photo_url`,
// `body.alt`. When `photo_url` is empty (S3-only deployment without
// fallback URL, or a race where save_images hasn't completed), the
// image is omitted gracefully and only the caption renders. The card
// stays a coherent post even in the degraded state.
// ─────────────────────────────────────────────────────────────────────

export function PhotoBody({ item }: { item: FeedItem }) {
  const body     = item.body;
  const caption  = readString(body, "caption") ?? "";
  const photoUrl = readString(body, "photo_url") ?? "";
  const mentions = readMentions(body);
  // Alt text is null in V1 per the contract (deferred a11y debt).
  // Fall back to "" so the <img> renders as decorative until alt
  // text collection ships.
  const alt = readString(body, "alt") ?? "";
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {caption !== "" && (
        <p className="font-serif text-[var(--bcc-text)] whitespace-pre-line break-words">
          {renderTextWithMentions(caption, mentions)}
        </p>
      )}
      {photoUrl !== "" && (
        <>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="block w-full"
            aria-label={alt !== "" ? alt : "Open photo"}
          >
            {isWpMediaUrl(photoUrl) ? (
              // width/height are a layout hint (feed column ≈ 600px);
              // h-auto w-full keeps the photo's real ratio like the old
              // <img> did, max-h + object-cover cap tall portraits.
              <Image
                src={photoUrl}
                alt={alt}
                width={800}
                height={480}
                sizes="(max-width: 640px) 100vw, 600px"
                className="h-auto max-h-[320px] w-full rounded-xl border border-[var(--bcc-border)] object-cover"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- non-WP host — outside the next/image allowlist; see lib/media.ts
              <img
                src={photoUrl}
                alt={alt}
                className="h-auto max-h-[320px] w-full rounded-xl border border-[var(--bcc-border)] object-cover"
                loading="lazy"
                decoding="async"
              />
            )}
          </button>
          {lightboxOpen && (
            <Lightbox item={item} src={photoUrl} alt={alt} onClose={() => setLightboxOpen(false)} />
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// GIF variant (v1.5) — caption (optional) above an inline GIF
// rendered directly from Giphy's CDN. Same layout shape as
// PhotoBody, different field name (`gif_url` vs `photo_url`) +
// no alt text concern (Giphy's image content is intentionally
// expressive, not informational; alt="" for decorative is correct
// per current a11y guidance for emoji-style media).
//
// Click opens the native GIF in a new tab. Lightbox / zoom is V2.
// Per Phase 1c product call, no per-card "via Giphy" attribution —
// attribution lives only inside the picker during selection.
// ─────────────────────────────────────────────────────────────────────

export function GifBody({ item }: { item: FeedItem }) {
  const body    = item.body;
  const caption = readString(body, "caption") ?? "";
  const gifUrl  = readString(body, "gif_url") ?? "";
  const mentions = readMentions(body);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      {caption !== "" && (
        <p className="font-serif text-[var(--bcc-text)] whitespace-pre-line break-words">
          {renderTextWithMentions(caption, mentions)}
        </p>
      )}
      {gifUrl !== "" && (
        <>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="block w-full"
            aria-label="Open GIF"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={gifUrl}
              alt=""
              className="h-auto max-h-[320px] w-full rounded-xl border border-[var(--bcc-border)] object-cover"
              loading="lazy"
              decoding="async"
            />
          </button>
          {lightboxOpen && (
            <Lightbox item={item} src={gifUrl} alt="" onClose={() => setLightboxOpen(false)} />
          )}
        </>
      )}
    </div>
  );
}

