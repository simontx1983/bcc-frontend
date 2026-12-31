/**
 * /u/[handle]/post/[shortcode] — canonical feed-post permalink.
 *
 * bcc-trust #82 rewrote every `links.self` to this shortcode scheme
 * (`CardUrlMap::postUrl(handle, code)`), so feed cards now soft-navigate
 * here. The 8-letter `shortcode` resolves server-side on the shared
 * `GET /feed/{id}` route (Phillip's sibling `[a-zA-Z]{8}` matcher), so we
 * pass it straight to `getFeedItemById` — same fetch the numeric
 * `/post/[id]` dev-fallback route uses. `handle` is canonical decoration
 * only; the shortcode alone identifies the post.
 *
 * Mirrors `/post/[id]/page.tsx`: server component + `generateMetadata`,
 * SSR fetch, 404 on `bcc_not_found`, in-page retry on 503 (F-275).
 */

import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { PostBackButton } from "@/components/feed/PostBackButton";
import { PostDetail } from "@/components/feed/PostDetail";
import { PostRailRegistrar } from "@/components/feed/PostRailRegistrar";
import { PostUnavailable } from "@/components/feed/PostUnavailable";
import { StructuredData } from "@/components/seo/StructuredData";
import { authOptions } from "@/lib/auth";
import { tokenFromSession } from "@/lib/api/client";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { isServiceUnavailable } from "@/lib/api/errors";
import { getFeedItemById } from "@/lib/api/feed-endpoints";
import { buildPostMetadata } from "@/lib/og/post-metadata";
import { startGuestRailSeed } from "@/lib/post/guest-rail-seed";
import { BccApiError } from "@/lib/api/types";
import { appOrigin } from "@/lib/app-origin";
import { articleBreadcrumbs, blogPostingForFeedItem } from "@/lib/seo/site-jsonld";

interface PageProps {
  params: Promise<{ handle: string; shortcode: string }>;
  searchParams: Promise<{ intent?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { shortcode } = await params;
  return buildPostMetadata(shortcode);
}

export default async function PostByShortcodePage({ params, searchParams }: PageProps) {
  const { handle, shortcode } = await params;
  const { intent } = await searchParams;
  const session = await getServerSession(authOptions);
  const token = tokenFromSession(session);

  let item;
  try {
    // Anon visitors share a 60s Data-Cache entry for the public
    // view-model; an authed read stays uncached because a cached entry
    // is SHARED and a personalized response must never go in one. Same
    // conditional the profile page uses.
    //
    // ⚠ Without this, the metadata read's own cache never helps an
    // ANONYMOUS viewer: both calls are token-less, Next memoizes them
    // into one fetch per render, and the memoized one is this uncached
    // call — so an anonymous viewer re-read the post on every load.
    item = await getFeedItemById(
      shortcode,
      token,
      token === null
        ? { revalidate: ANON_SSR_REVALIDATE_SECONDS }
        : undefined,
    );
  } catch (err) {
    if (err instanceof BccApiError && err.status === 404) {
      notFound();
    }
    // F-275: same as `/post/[id]`. A 503 means the post could not be
    // read, not that it is gone; answer in place, with a retry. A
    // host-level 503 with no BCC envelope counts too.
    if (isServiceUnavailable(err)) {
      return (
        <div className="mx-auto max-w-2xl px-2 py-4 sm:px-0">
          <PostBackButton />
          <PostUnavailable routeId={shortcode} focusComposer={intent === "comment"} />
        </div>
      );
    }
    throw err;
  }

  // A guest's right column comes from the shared copies. Started here and
  // not awaited: the page never waits for it. A member gets none.
  const guestSeed = startGuestRailSeed(session, await headers(), item);

  return (
    <div className="mx-auto max-w-2xl px-2 py-4 sm:px-0">
      <PostBackButton />
      <StructuredData graph={blogPostingForFeedItem(appOrigin(), item, `/u/${encodeURIComponent(handle)}/post/${encodeURIComponent(shortcode)}`)} />
      <StructuredData graph={articleBreadcrumbs(appOrigin(), item, `/u/${encodeURIComponent(handle)}/post/${encodeURIComponent(shortcode)}`)} />
      <PostRailRegistrar author={item.author} feedId={item.id} guestSeed={guestSeed} />
      <PostDetail item={item} focusComposer={intent === "comment"} />
    </div>
  );
}
