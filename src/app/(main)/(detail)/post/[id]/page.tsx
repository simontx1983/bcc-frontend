/**
 * /post/[id] — feed post permalink (full page). This is the single
 * detail surface: clicking a feed card soft-navigates here (Reddit/
 * Twitter style), and direct nav / refresh / shared links land here too.
 *
 * Same shell pattern as `/p/[slug]`: server component + `generateMetadata`,
 * SSR fetch via `getFeedItemById`, 404 on `bcc_not_found`, and an in-page
 * "temporarily unavailable" with a retry on any 503 (F-275).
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
  params: Promise<{ id: string }>;
  searchParams: Promise<{ intent?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return buildPostMetadata(id);
}

export default async function PostPage({ params, searchParams }: PageProps) {
  const { id } = await params;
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
      id,
      token,
      token === null
        ? { revalidate: ANON_SSR_REVALIDATE_SECONDS }
        : undefined,
    );
  } catch (err) {
    if (err instanceof BccApiError && err.status === 404) {
      notFound();
    }
    // F-275: the post could not be READ. That is not "not found", and
    // rethrowing it lands on global-error, outside the app shell with no
    // way back. Answer in place, with a retry. See PostUnavailable. A
    // host-level 503 with no BCC envelope counts too (isServiceUnavailable).
    if (isServiceUnavailable(err)) {
      return (
        <div className="mx-auto max-w-2xl px-2 py-4 sm:px-0">
          <PostBackButton />
          <PostUnavailable routeId={id} focusComposer={intent === "comment"} />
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
      <StructuredData graph={blogPostingForFeedItem(appOrigin(), item, `/post/${encodeURIComponent(id)}`)} />
      <StructuredData graph={articleBreadcrumbs(appOrigin(), item, `/post/${encodeURIComponent(id)}`)} />
      <PostRailRegistrar author={item.author} feedId={item.id} guestSeed={guestSeed} />
      <PostDetail item={item} focusComposer={intent === "comment"} />
    </div>
  );
}
