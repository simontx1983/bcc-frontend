/**
 * post-card-data — map a `FeedItem` into the shared `OgCardData` shape
 * consumed by `renderOgCard`. Sibling to `entity-card-data.ts`, but
 * for the feed permalink rather than an entity profile.
 *
 * `FeedAuthor` (unlike the §L5 `Card` view-model) ships no server-
 * resolved `monogram_color` — per §A2 the frontend must not invent a
 * tier→color mapping, so every post card uses the fixed brand safety-
 * orange accent rather than a tier-derived crest color.
 */

import { deriveInitials } from "@/lib/format/initials";
import { presentationTitle } from "@/lib/format";
import { POST_KIND_LABELS } from "@/components/feed/postBody";
import type { FeedItem } from "@/lib/api/types";
import type { OgCardData } from "@/lib/og/card-image";
import { readFeedIdentity } from "@/lib/validators/feed-identity";
import { readPostedBy } from "@/lib/validators/team-posts";

const POST_ACCENT = "#f98a1c";

export function postCardData(item: FeedItem): OgCardData {
  const identity = readFeedIdentity(item);
  if (identity.kind === "page") {
    const role = readPostedBy(item.posted_by)?.role;
    return {
      railLabel: POST_KIND_LABELS[item.post_kind] ?? item.post_kind.toUpperCase(),
      name: identity.shareName,
      handle: "",
      monogramColor: POST_ACCENT,
      initials: deriveInitials(identity.name, identity.handle ?? "") || "VT",
      chips: role ? [{ text: role, accent: false }] : [],
      tagline: "VALIDATOR TEAM · ON THE FLOOR",
      fileLine: null,
    };
  }
  const author = identity.author;
  const name = presentationTitle({
    display_name: author.display_name ?? "",
    handle: author.handle,
  });
  const showHandle = author.handle !== "" && !author.handle.includes("@");
  const initials = deriveInitials(author.display_name ?? "", author.handle) || "??";
  const kindLabel = POST_KIND_LABELS[item.post_kind] ?? item.post_kind.toUpperCase();

  const chips: OgCardData["chips"] = [];
  const tierLabel = (author.reputation_tier_label ?? "").trim();
  if (tierLabel !== "") chips.push({ text: tierLabel, accent: true });
  const rankLabel = author.rank_label;
  if (typeof rankLabel === "string" && rankLabel !== "") {
    chips.push({ text: rankLabel, accent: false });
  }

  return {
    railLabel: kindLabel,
    name,
    handle: showHandle ? author.handle : "",
    monogramColor: POST_ACCENT,
    initials,
    chips,
    tagline: `${kindLabel} · ON THE FLOOR`,
    // A post has no file of its own.
    fileLine: null,
  };
}
