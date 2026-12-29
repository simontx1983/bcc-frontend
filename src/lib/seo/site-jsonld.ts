/**
 * site-jsonld.ts — the site-wide structured data (F-675): the Organization
 * and WebSite graph for the home page, BreadcrumbList for detail pages, and
 * BlogPosting for blog posts. The sibling of `person-jsonld.ts`, and held to
 * its rules: only fields the page can state honestly, absent fields OMITTED
 * (never "" or null), no custom BCC properties inside Schema.org objects.
 * Serialized with that file's `serializeJsonLd`, so every block goes through
 * the one script-safe encoder.
 *
 * The Organization's `sameAs` lists its own profiles only (Facebook and X);
 * see `social-accounts.ts` for why the other accounts are left out.
 *
 * Not here, on purpose: any rating or interaction count (see person-jsonld).
 */

import { postIsIndexable } from "@/lib/seo/indexing";
import { metaDescription } from "@/lib/seo/meta-description";
import { SITE_NAME } from "@/lib/seo/page-metadata";
import { SOCIAL_ACCOUNTS } from "@/lib/social-accounts";
import type { FeedItem } from "@/lib/api/types";

/** The site logo the headers and auth card already show (700×700 PNG). */
export const SITE_LOGO_PATH = "/images/Blue_Collar_Crypto_Logo.png";

/** The search page and its query parameter: `/search?q=…` (app/(main)/(app)/search). */
export const SEARCH_PATH = "/search";
export const SEARCH_QUERY_PARAM = "q";

/**
 * What BCC is, for search engines and AI assistants: the Organization's
 * description here and the opening of /llms.txt. Approved by the owner word
 * for word (2026-12-27); it is on no page.
 */
export const SITE_DESCRIPTION =
  "Blue Collar Crypto is a social platform with education first, for the people who run crypto networks (validators) and the members who rely on them. Members read free staking guides, look up validators and join communities. It's free to join, it has no token, and it doesn't buy or sell anything. Reputation here can't be bought.";

const CONTEXT = "https://schema.org";

/** `path` resolved against `origin`; an absolute URL passes through. */
function absolute(origin: string, path: string): string {
  return new URL(path, `${origin}/`).toString();
}

/** Organization + WebSite (with the search box's SearchAction), one graph. */
export function buildSiteGraph(origin: string): Record<string, unknown> {
  const home = absolute(origin, "/");
  const organizationId = `${home}#organization`;
  return {
    "@context": CONTEXT,
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        url: home,
        logo: absolute(origin, SITE_LOGO_PATH),
        sameAs: SOCIAL_ACCOUNTS.filter((account) => account.profile).map((account) => account.href),
      },
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        name: SITE_NAME,
        url: home,
        publisher: { "@id": organizationId },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${absolute(origin, SEARCH_PATH)}?${SEARCH_QUERY_PARAM}={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export interface BreadcrumbInput {
  /** Visible label. Blank entries are dropped. */
  name: string;
  /** App path (`/communities`) or absolute URL. */
  path: string;
}

/**
 * A trail from the home page to the current page. Blank names are dropped;
 * fewer than two crumbs left is no trail, so null (emit nothing).
 */
export function buildBreadcrumbList(
  origin: string,
  crumbs: readonly BreadcrumbInput[],
): Record<string, unknown> | null {
  const kept = crumbs
    .map((c) => ({ name: c.name.trim(), path: c.path }))
    .filter((c) => c.name !== "" && c.path !== "");
  if (kept.length < 2) return null;
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: kept.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absolute(origin, c.path),
    })),
  };
}

export interface BlogPostingInput {
  headline: string;
  /** ISO 8601. An unparseable value means no posting. */
  datePublished: string;
  /** ISO 8601. Left out unless it is after `datePublished`. */
  dateModified?: string | undefined;
  authorName: string;
  /** App path or absolute URL of the author's profile. */
  authorPath: string;
  /** App path or absolute URL of the post's canonical permalink. */
  canonicalPath: string;
  description?: string | undefined;
  imageUrl?: string | undefined;
}

/** A blog post. Null when the headline is blank or the date unreadable. */
export function buildBlogPosting(
  origin: string,
  input: BlogPostingInput,
): Record<string, unknown> | null {
  const headline = input.headline.trim();
  if (headline === "" || Number.isNaN(Date.parse(input.datePublished))) return null;

  const canonical = absolute(origin, input.canonicalPath);
  const authorUrl = absolute(origin, input.authorPath);
  const author: Record<string, unknown> = { "@type": "Person", "@id": `${authorUrl}#person`, url: authorUrl };
  const authorName = input.authorName.trim();
  if (authorName !== "") author["name"] = authorName;

  const posting: Record<string, unknown> = {
    "@context": CONTEXT,
    "@type": "BlogPosting",
    "@id": `${canonical}#article`,
    headline,
    datePublished: input.datePublished,
    author,
    mainEntityOfPage: canonical,
  };
  if (input.dateModified !== undefined && Date.parse(input.dateModified) > Date.parse(input.datePublished)) {
    posting["dateModified"] = input.dateModified;
  }
  // One line, cut where the page's own meta description is (F-673).
  const description = metaDescription(input.description ?? "");
  if (description !== "") posting["description"] = description;
  if (input.imageUrl !== undefined && input.imageUrl !== "") {
    posting["image"] = absolute(origin, input.imageUrl);
  }
  return posting;
}

function readString(body: Record<string, unknown>, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * The BlogPosting for a feed item already on the page, or null when it is
 * not a blog post (`post_kind` other than `blog_excerpt`), lacks a title, or
 * may not be indexed: it names the author, so it follows the robots tag.
 * `routePath` is the page's own path, used only when `links.self` is empty.
 */
export function blogPostingForFeedItem(
  origin: string,
  item: Pick<FeedItem, "post_kind" | "posted_at" | "author" | "body" | "links" | "indexable">,
  routePath: string,
): Record<string, unknown> | null {
  if (item.post_kind !== "blog_excerpt" || !postIsIndexable(item)) return null;
  const headline = readString(item.body, "title");
  if (headline === undefined) return null;
  return buildBlogPosting(origin, {
    headline,
    datePublished: item.posted_at,
    dateModified: readString(item.body, "updated_at"),
    authorName: item.author.display_name ?? item.author.handle,
    authorPath: `/u/${encodeURIComponent(item.author.handle)}`,
    canonicalPath: item.links.self !== "" ? item.links.self : routePath,
    description: readString(item.body, "excerpt"),
    imageUrl: readString(item.body, "cover_image_url"),
  });
}

/** Home, Articles, this article: under the same conditions as its BlogPosting. */
export function articleBreadcrumbs(
  origin: string,
  item: Pick<FeedItem, "post_kind" | "body" | "links" | "indexable">,
  routePath: string,
): Record<string, unknown> | null {
  if (item.post_kind !== "blog_excerpt" || !postIsIndexable(item)) return null;
  const title = readString(item.body, "title");
  if (title === undefined) return null;
  return buildBreadcrumbList(origin, [
    { name: "Home", path: "/" },
    { name: "Articles", path: "/articles" },
    { name: title, path: item.links.self !== "" ? item.links.self : routePath },
  ]);
}
