/**
 * entity-metadata — shared `generateMetadata` builder for the three
 * entity routes (/v, /p, /c). One source so title/description/canonical/
 * card-type stay identical across kinds; only the kind label + 404
 * fallback copy differ.
 *
 * Mirrors the /u/[handle] pattern: NO og:image / twitter:image entries
 * here — the sibling `opengraph-image.tsx` / `twitter-image.tsx`
 * convention routes generate the branded card and Next auto-emits the
 * image tags pointing at them. URLs are emitted relative and resolved to
 * absolute by the root layout's `metadataBase` (OG requires absolute).
 *
 * Entity pages are PUBLIC, so the fetch uses a null token — the public
 * view-model is exactly what a social crawler sees. A 404 / transient
 * failure → minimal "not found" head rather than a throw (a throw here
 * would 500 the <head> render path).
 */

import type { Metadata } from "next";

import { getCardEntity } from "@/lib/api/card-endpoints";
import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";
import { cardChainLabel, handleIsMachineMade } from "@/components/cards/card-face-stats";
import { displayHandle, presentationTitle } from "@/lib/format";
import { metaDescription } from "@/lib/seo/meta-description";
import type { Card, CardKind } from "@/lib/api/types";

interface EntityMetadataInput {
  kind: Extract<CardKind, "validator" | "project" | "creator">;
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
    card = await getCardEntity(kind, slug, null, {
      revalidate: ANON_SSR_REVALIDATE_SECONDS,
    });
  } catch {
    // 404 or any transient failure → safe minimal head. Don't throw.
    return { title: `${kindLabel} not found` };
  }

  const name = presentationTitle({
    display_name: card.name,
    handle: card.handle,
    handle_is_machine_made: handleIsMachineMade(card),
  });
  // A handle the indexer generated is a URL, not a name (contract §3.2):
  // the title is the name alone, never "Red Lion (@red-lion-cosmos-yjsle0)".
  const handleSuffix =
    !handleIsMachineMade(card) && card.handle !== "" && !card.handle.includes("@")
      ? ` (@${displayHandle(card.handle)})`
      : "";
  // A validator's title also says what it is and where it runs: people
  // search for "Everstake Cosmos Hub validator", not for a bare name.
  const title =
    kind === "validator"
      ? `${name}${handleSuffix}: ${validatorTitleKind(card)}`
      : `${name}${handleSuffix}`;

  const bio = card.bio.trim();
  const description =
    bio !== ""
      ? metaDescription(bio)
      : kind === "validator"
        ? metaDescription(validatorDescription(name, card))
        : `${name} · ${kindLabel} on the Floor — trust, identity, and reputation for crypto operators.`;

  // Prefer the server-supplied entity route (`/v/:slug` etc.) read
  // verbatim per §A2; fall back to building from the route prefix + slug.
  const canonical =
    card.links.self !== ""
      ? card.links.self
      : `${pathPrefix}/${encodeURIComponent(slug)}`;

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
      type: "profile",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

/** "Cosmos Hub validator", or "validator" when the card names no chain. */
function validatorTitleKind(card: Card): string {
  const chain = cardChainLabel(card);
  return chain === null ? "validator" : `${chain} validator`;
}

/**
 * What the chain says about a validator, in one plain line, for a page with
 * no bio. Each fact is left out when the server sends null.
 *
 * Facts only for an ACTIVE validator. A search result can outlive the state
 * it was read in by weeks, so a passing "jailed" or "inactive" is never
 * written into one; the page itself shows the live status.
 *
 * ⛔ No uptime: on Solana it is an estimate, not a measurement.
 */
function validatorDescription(name: string, card: Card): string {
  const chain = cardChainLabel(card);
  const intro = `${name} is a validator${chain === null ? "" : ` on ${chain}`}.`;

  const facts: string[] = [];
  const signals = card.onchain_signals;
  if (signals != null && signals.status === "active") {
    if (signals.commission_rate !== null) {
      facts.push(`${Number((signals.commission_rate * 100).toFixed(2))}% commission`);
    }
    if (signals.voting_power_rank !== null) {
      facts.push(`rank #${signals.voting_power_rank}`);
    }
    if (signals.delegator_count !== null) {
      const count = signals.delegator_count;
      facts.push(`${count.toLocaleString("en-US")} ${count === 1 ? "delegator" : "delegators"}`);
    }
  }
  const record = facts.length === 0 ? "" : ` ${facts.join(", ")}.`;

  return `${intro}${record} Read member reviews and vouches.`;
}
