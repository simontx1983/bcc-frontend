/**
 * The one read behind /articles. The page and its metadata both need the
 * answer (an empty page stays out of search), so it is shared per request:
 * one backend read per page view, and none from the browser.
 */

import { getServerSession } from "next-auth";
import { cache } from "react";

import { getArticles } from "@/lib/api/blog-endpoints";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { tokenFromSession } from "@/lib/api/client";
import { humanizeCode } from "@/lib/api/errors";
import { BccApiError, type FeedItem } from "@/lib/api/types";
import { authOptions } from "@/lib/auth";

/** Articles per page; the server allows up to 20. */
const PAGE_SIZE = 20;

const FAILURE_DEFAULT = "Couldn't load articles. Try again in a moment.";
const FAILURE_COPY = {
  bcc_rate_limited: "Loading too fast — give it a moment and try again.",
  bcc_unavailable: "Articles are temporarily unavailable. Try again shortly.",
};

export type ArticlesLoad =
  | { kind: "ok"; items: readonly FeedItem[]; nextCursor: string | null }
  /** The address holds a cursor the server doesn't know (400). */
  | { kind: "bad_cursor" }
  | { kind: "failed"; message: string };

export const loadArticles = cache(async (cursor: string | null): Promise<ArticlesLoad> => {
  const token = tokenFromSession(await getServerSession(authOptions));
  try {
    const page = await getArticles({ cursor, limit: PAGE_SIZE }, token, ANON_SSR_REVALIDATE_SECONDS);
    if (!Array.isArray(page?.items) || page.pagination == null) return { kind: "failed", message: FAILURE_DEFAULT };
    const { has_more: hasMore, next_cursor: next } = page.pagination;
    return {
      kind: "ok",
      items: page.items,
      nextCursor: hasMore === true && typeof next === "string" && next !== "" ? next : null,
    };
  } catch (err) {
    if (cursor !== null && err instanceof BccApiError && err.status === 400) return { kind: "bad_cursor" };
    return { kind: "failed", message: humanizeCode(err, FAILURE_COPY, FAILURE_DEFAULT) };
  }
});

/** The `cursor` in the address; null for the newest articles. */
export function readArticlesCursor(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === undefined || value === "" ? null : value;
}
