/**
 * /communities/[slug]/members — community detail with the Members tab
 * pre-activated.
 *
 * Same shape as the parent route + the /about sibling (all three render
 * ./community-detail.tsx, Halls included) — `initialTab="members"` is the
 * only difference. Route persists for SEO + external deeplinks (PeepSo's
 * native /members/ segment links here directly).
 *
 * Roster gating + member-visible privacy is handled inside
 * `GroupMembersStrip` (which the shell mounts in the Members tab slot)
 * — no per-page branching needed here.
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

export default async function CommunityMembersPage({ params }: PageProps) {
  const { slug } = await params;
  return <CommunityDetail slug={slug} initialTab="members" />;
}
