/**
 * /communities/[slug]/about — community detail with the About tab
 * pre-activated.
 *
 * Same data + tabs as the parent route (./community-detail.tsx, shared by
 * all three routes, Halls included); only `initialTab` differs. Route
 * stays for SEO + external deeplinks (the standalone URL is the canonical
 * landing target for "what is this community" link-outs).
 */

import type { Metadata } from "next";

import { buildGroupMetadata } from "@/lib/og/group-metadata";

import { CommunityDetail } from "../community-detail";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * The same page as /communities/[slug] with another tab open, so the same
 * head and the parent's canonical (buildGroupMetadata builds it from the
 * route prefix and slug): the tab URLs are not duplicates of it (F-673).
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildGroupMetadata({ slug, pathPrefix: "/communities" });
}

export default async function CommunityAboutPage({ params }: PageProps) {
  const { slug } = await params;
  return <CommunityDetail slug={slug} initialTab="about" />;
}
