/**
 * post-metadata — `generateMetadata` builder for the `/post/[id]` feed
 * permalink. Mirrors `buildEntityMetadata`'s shape (try/catch fetch,
 * minimal "not found" head on failure, no og:image entries — the
 * sibling `opengraph-image.tsx` / `twitter-image.tsx` convention
 * routes own those).
 *
 * Anonymous fetch (null token) — a pasted permalink and its OG crawler
 * both need this to resolve without auth, same posture as the entity
 * routes.
 */

import type { Metadata } from "next";

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { isServiceUnavailable } from "@/lib/api/errors";
import { getFeedItemById } from "@/lib/api/feed-endpoints";
import { deriveBodySummary } from "@/components/feed/postBody";
import { presentationTitle, shortenName } from "@/lib/format";
import { readMentions, textWithMentions } from "@/lib/format/stored-text";
import { postIsIndexable } from "@/lib/seo/indexing";
import { metaDescription, oneLine, OWN_WORDS_MIN } from "@/lib/seo/meta-description";
import { SITE_NAME } from "@/lib/seo/page-metadata";
import type { FeedItem } from "@/lib/api/types";

/** A web address says nothing quoted, and can fill a whole title. */
const WEB_ADDRESS_RE = /https?:\/\/\S+/giu;

/** A title quotes this much of a post. */
const POST_TITLE_WORDS_MAX = 50;

export async function buildPostMetadata(id: string): Promise<Metadata> {
  let item: FeedItem;
  try {
    // Always anon here — metadata has no session — so this is safe to put
    // in the SHARED Data Cache and serve to every crawler and viewer. Same
    // argument, same constant, as the profile page's metadata read.
    //
    // ⚠ Without the `revalidate` this fetch was never cached at all, and
    // both post-detail routes go through here. Measured against a
    // recording API stub, two loads of one post:
    //
    //   anonymous   2 loads -> 2 upstream reads (should be 1)
    //   authed      2 loads -> 4 upstream reads (1 anon + 1 authed each)
    //   viewer B    right after A read the same post -> 2 more
    //
    // The anon leg is byte-identical for everyone, so every one of those
    // repeats was avoidable. The authed leg stays uncached on purpose —
    // a personalized response must never be shared.
    item = await getFeedItemById(id, null, {
      revalidate: ANON_SSR_REVALIDATE_SECONDS,
    });
  } catch (err) {
    // F-275: a 503 says the read did not run, not that the post is gone,
    // so the tab must not say "not found" while the page offers a retry.
    // (A 503 is never written to the Data Cache: Next 15 only caches a
    // 200, so the next load asks again.)
    //
    // `noindex`: the page answers this state in place, so the document
    // streams as HTTP 200. Without it a crawler that hit the outage could
    // index "Post temporarily unavailable" as the post's page.
    if (isServiceUnavailable(err)) {
      return {
        title: "Post temporarily unavailable",
        robots: { index: false },
      };
    }
    // noindex like every failure head: nothing here says the author allows it.
    return { title: "Post not found", robots: { index: false, follow: false } };
  }

  const name = presentationTitle({
    display_name: item.author.display_name ?? "",
    handle: item.author.handle,
  });

  const blogTitle = item.post_kind === "blog_excerpt" ? oneLine(readString(item.body, "title") ?? "") || null : null;
  // The root layout's title template appends the site name.
  const words = blogTitle === null ? postWords(item) : "";
  const title =
    blogTitle !== null
      ? blogTitle
      : words !== ""
        ? `${name}: “${shortenName(words, POST_TITLE_WORDS_MAX)}”`
        : `Post by ${name}`;

  const description = derivePostDescription(item, name);

  // Prefer the server-supplied self link (now `/post/{id}` per the
  // permalink fix) read verbatim per §A2.
  const canonical = item.links.self !== "" ? item.links.self : `/post/${encodeURIComponent(id)}`;

  return {
    title,
    description,
    alternates: { canonical },
    // The server's own answer. Never `index: true`: the root layout keeps
    // non-production out, and this must not override it.
    ...(postIsIndexable(item) ? {} : { robots: { index: false, follow: false } }),
    openGraph: {
      title,
      description,
      url: canonical,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

/**
 * The words its author wrote, on one line, or "" when there are none. Never
 * our own line for an automatic post ("Started watching 2 cards."), which in
 * quotation marks would read as theirs. A mention reads as the page shows
 * it, "@" and the member's name, not as the token it is stored as. Hashtags
 * stay as written; web addresses are left out.
 */
function postWords(item: FeedItem): string {
  const { body } = item;
  return oneLine(textWithMentions(storedWords(item) ?? "", readMentions(body)).replace(WEB_ADDRESS_RE, ""));
}

/** The author's words as stored, markup and all: never for display. */
function storedWords({ post_kind, body }: FeedItem): string | null {
  return readString(body, "text") ?? readString(body, "caption") ?? (post_kind === "dispute_signed" ? readString(body, "reason") : null);
}

function derivePostDescription(item: FeedItem, authorName: string): string {
  const body = item.body;

  if (item.post_kind === "blog_excerpt") {
    const own = readString(body, "excerpt") ?? readString(body, "title");
    if (own !== null) return metaDescription(own);
  }

  // A post long enough to stand alone does; a short one says where it is.
  const words = postWords(item);
  if (words.length >= OWN_WORDS_MIN) return metaDescription(words);
  if (words !== "") return `${authorName} on ${SITE_NAME}: “${words}” Join to comment.`;

  const pageName = item.post_kind === "review" ? readString(body, "page_name") : null;
  if (pageName !== null) return metaDescription(`${authorName} reviewed ${pageName} on ${SITE_NAME}.`);
  // Our own line only: deriveBodySummary gives back the stored text when there is some.
  const ours = storedWords(item) === null ? deriveBodySummary(item) : "";
  return ours !== "" ? metaDescription(`${authorName} on ${SITE_NAME}: ${ours}`) : `A post by ${authorName} on ${SITE_NAME}.`;
}

function readString(body: Record<string, unknown>, key: string): string | null {
  const value = body[key];
  return typeof value === "string" && value !== "" ? value : null;
}
