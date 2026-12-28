/**
 * entity-metadata — shared `generateMetadata` builder for the three
 * entity routes (/v, /p, /c). One source, so canonical and card type stay
 * identical across kinds. The words differ by kind: a validator's come from
 * validator-search-text.ts, the others' from entitySearchText below.
 *
 * Mirrors the /u/[handle] pattern: NO og:image / twitter:image entries
 * here — the sibling `opengraph-image.tsx` / `twitter-image.tsx`
 * convention routes generate the branded card and Next auto-emits the
 * image tags pointing at them. URLs are emitted relative and resolved to
 * absolute by the root layout's `metadataBase` (OG requires absolute).
 *
 * The words are the public view-model's, exactly what a social crawler
 * sees: `entityPage` shares the page's own read, and falls back to a guest
 * read when a member's answer doesn't prove what guests see. A 404 /
 * transient failure → minimal "not found" head rather than a throw (a throw
 * here would 500 the <head> render path).
 */

import type { Metadata } from "next";

import { getCardEntity } from "@/lib/api/card-endpoints";
import { pageRead } from "@/lib/api/page-read";
import { handleIsMachineMade } from "@/components/cards/card-face-stats";
import { displayHandle, presentationTitle } from "@/lib/format";
import { validatorSearchText } from "@/lib/og/validator-search-text";
import { EMPTY_PAGE_ROBOTS } from "@/lib/seo/empty-pages";
import { isIndexableEnvironment } from "@/lib/seo/indexing";
import { metaDescription, oneLine, OWN_WORDS_MIN } from "@/lib/seo/meta-description";
import { SITE_NAME } from "@/lib/seo/page-metadata";
import type { Card, CardKind } from "@/lib/api/types";

type EntityKind = Extract<CardKind, "validator" | "project" | "creator">;

/**
 * Each kind's one read, for the page and its title. `indexable: true` is the
 * server saying the page is listed for everybody, so a guest sees the same
 * card. It is false for a page only its members may open as well as for a
 * quiet one: those titles take the guest read. A creator's card doesn't say
 * it, so a creator has no rule and always takes the guest read.
 */
const guestCard = (card: Card) => (card.indexable === true ? card : null);
export const entityPage = {
  validator: pageRead<Card>((...args) => getCardEntity("validator", ...args), guestCard),
  project: pageRead<Card>((...args) => getCardEntity("project", ...args), guestCard),
  creator: pageRead<Card>((...args) => getCardEntity("creator", ...args)),
} as const;

interface EntityMetadataInput {
  kind: EntityKind;
  slug: string;
  /** Title-case kind label for copy, e.g. "Validator", "Project", "Creator". */
  kindLabel: string;
  /** Route prefix for the canonical URL, e.g. "/v", "/p", "/c". */
  pathPrefix: string;
}

export async function buildEntityMetadata({
  kind,
  slug,
  kindLabel,
  pathPrefix,
}: EntityMetadataInput): Promise<Metadata> {
  let card;
  try {
    card = await entityPage[kind].forTitle(slug);
  } catch {
    // 404 or any transient failure → safe minimal head. Don't throw.
    return { title: `${kindLabel} not found` };
  }

  const { title, tabTitle, description } = entitySearchText(kind, kindLabel, card);

  // Prefer the server-supplied entity route (`/v/:slug` etc.) read
  // verbatim per §A2; fall back to building from the route prefix + slug.
  const canonical =
    card.links.self !== ""
      ? card.links.self
      : `${pathPrefix}/${encodeURIComponent(slug)}`;

  // A validator or project page the server keeps out of search (contract v1.294) says so
  // itself; leaving it off the sitemap is not enough. Only an exact `false`:
  // a wrong noindex on a good page is the worse mistake. Off the indexable
  // deployment the root layout's "noindex, nofollow" stands.
  const keptOut = kind !== "creator" && card.indexable === false && isIndexableEnvironment();

  // No image entries — the opengraph-image.tsx / twitter-image.tsx
  // convention routes own them. The generated card is a wide 1200×630
  // PNG, so the twitter card type is summary_large_image.
  return {
    ...(tabTitle === undefined ? { title } : { title: { absolute: tabTitle } }),
    description,
    ...(keptOut ? { robots: EMPTY_PAGE_ROBOTS } : {}),
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "profile",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

interface EntitySearchText {
  title: string;
  /** The whole <title>, when the page decides itself whether the site's name fits. */
  tabTitle?: string;
  description: string;
}

function entitySearchText(kind: EntityMetadataInput["kind"], kindLabel: string, card: Card): EntitySearchText {
  if (kind === "validator") return validatorSearchText(card);

  const name = presentationTitle({
    display_name: card.name,
    handle: card.handle,
    handle_is_machine_made: handleIsMachineMade(card),
  });
  const bio = oneLine(card.bio);

  if (kind === "project") {
    const intro = `${name} is a crypto project listed on ${SITE_NAME}.`;
    return {
      title: `${name}: crypto project`,
      description:
        bio.length >= OWN_WORDS_MIN
          ? metaDescription(bio)
          : bio !== ""
            ? metaDescription(`${intro} In its own words: “${bio}”`)
            : `${intro} Every page here starts at a Trust Score of 50 and moves from there.`,
    };
  }

  // A handle the indexer generated is a URL, not a name (contract §3.2):
  // the title is the name alone, never "Name (@name-cosmos-yjsle0)".
  const handleSuffix =
    !handleIsMachineMade(card) && card.handle !== "" && !card.handle.includes("@")
      ? ` (@${displayHandle(card.handle)})`
      : "";
  return {
    title: `${name}${handleSuffix}`,
    description:
      bio !== ""
        ? metaDescription(bio)
        : `${name} · ${kindLabel} on the Floor — trust, identity, and reputation for crypto operators.`,
  };
}
