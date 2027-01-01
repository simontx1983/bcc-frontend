/**
 * group-metadata — the `generateMetadata` builder for a community's
 * detail route. Every kind, Halls included, lives at /communities/[slug]
 * (Site Structure A), so the words (group-search-text.ts) come from the
 * group itself, not from the route.
 *
 * Mirrors the entity-metadata / /u[handle] pattern: NO og:image /
 * twitter:image entries here — the sibling `opengraph-image.tsx` /
 * `twitter-image.tsx` convention routes generate the branded card and Next
 * auto-emits the image tags pointing at them. URLs are emitted relative and
 * resolved to absolute by the root layout's `metadataBase` (OG requires
 * absolute).
 *
 * The words are the public crawler view's, exactly what the social preview
 * should reflect. A secret group is a 404 to guests, so its head stays the
 * minimal one, also for its members (`communityPage`). So does any transient
 * failure, rather than a throw (a throw here would 500 the <head> render
 * path). The page itself owns the privacy gate; this builder only governs
 * the shareable preview tags.
 *
 * The canonical is built from the route prefix the caller passes and the
 * group's own slug, not from `GroupDetailResponse.links.self`: the server
 * still emits /halls/… for Halls, which now forwards here.
 */

import type { Metadata } from "next";

import { getGroup } from "@/lib/api/groups-detail-endpoints";
import { pageRead } from "@/lib/api/page-read";
import type { GroupDetailResponse } from "@/lib/api/types";
import { groupSearchText } from "@/lib/og/group-search-text";

/**
 * A community's one read, for the page and its title. The server shows a
 * guest every group but a secret one, so only a group that says it is open or
 * closed may give a member's title its name.
 */
export const communityPage = pageRead<GroupDetailResponse>(getGroup, (group) =>
  group.privacy === "open" || group.privacy === "closed" ? group : null,
);

interface GroupMetadataInput {
  slug: string;
  /** Route prefix for the canonical URL, e.g. "/communities". The share +
   *  canonical surface the viewer is actually on. */
  pathPrefix: string;
}

export async function buildGroupMetadata({
  slug,
  pathPrefix,
}: GroupMetadataInput): Promise<Metadata> {
  let group;
  try {
    // What guests see. A secret group or any transient failure → safe
    // minimal head, never a throw.
    group = await communityPage.forTitle(slug);
  } catch {
    return { title: "Community not found" };
  }

  const { title, description } = groupSearchText(group);
  // The slug as the server stores it, whatever spelling was opened. It is
  // URL-safe as it is (see community-path.ts).
  const canonical = `${pathPrefix}/${group.slug}`;

  // No image entries — the opengraph-image.tsx / twitter-image.tsx
  // convention routes own them. The generated card is a wide 1200×630
  // PNG, so the twitter card type is summary_large_image.
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}
