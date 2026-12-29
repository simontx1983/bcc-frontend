/**
 * person-jsonld.ts — the ProfilePage → Person graph for /u/[handle].
 *
 * The app's first structured data. Kept deliberately small: a valid graph
 * with four honest fields beats an impressive-looking one that misrepresents
 * the product.
 *
 * ## What is deliberately NOT here
 *
 * No `aggregateRating`. BCC's trust score, vouches, backings and rank are not
 * product ratings — mapping them would tell Google this person has a 4.2-star
 * review average, which is false. `aggregateRating` on a Person is invalid
 * markup besides.
 *
 * No `interactionStatistic` either. Reviews written, vouches and backings have
 * no honest counterpart in Schema.org's InteractionCounter vocabulary, and an
 * approximate mapping is still a wrong one.
 *
 * No custom BCC properties inside the Schema.org objects. A vocabulary is only
 * useful if consumers can trust it means what it says.
 *
 * ## Stable @ids
 *
 * Both nodes are addressable off the canonical URL, so a consumer can
 * de-duplicate the Person across pages that reference it.
 */

import { toScriptSafeJson } from "@/lib/script-safe-json";

/** Minimal shape this builder needs. Structural, so it never drifts from types.ts. */
export interface PersonGraphInput {
  /** Public display name. */
  name: string;
  /** Public handle, emitted as alternateName. */
  handle: string;
  /** Plain-text public bio. Empty means "absent"; `null` is one the member keeps to themselves. Both are left out. */
  bio: string | null;
  /** Absolute canonical profile URL. */
  canonicalUrl: string;
  /** Absolute public avatar URL, when one exists. */
  imageUrl?: string | undefined;
}

/**
 * Build the graph. Absent fields are OMITTED — never emitted as "" or null,
 * which would be worse than saying nothing.
 */
export function buildPersonGraph(input: PersonGraphInput): Record<string, unknown> {
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${input.canonicalUrl}#person`,
    name: input.name,
    url: input.canonicalUrl,
  };

  const handle = input.handle.trim();
  if (handle !== "") {
    person["alternateName"] = handle;
  }

  const bio = (input.bio ?? "").trim();
  if (bio !== "") {
    person["description"] = bio;
  }

  if (input.imageUrl !== undefined && input.imageUrl !== "") {
    person["image"] = input.imageUrl;
  }

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${input.canonicalUrl}#profilepage`,
    url: input.canonicalUrl,
    mainEntity: person,
  };
}

/**
 * Serialize for embedding in a <script type="application/ld+json"> block,
 * with the shared script-safe JSON encoder (`lib/script-safe-json.ts`).
 */
export function serializeJsonLd(graph: Record<string, unknown>): string {
  return toScriptSafeJson(graph);
}
