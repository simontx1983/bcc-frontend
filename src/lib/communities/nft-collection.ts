/**
 * How an NFT collection's community is shown: one card and one page per
 * collection, named after the collection (the owner, 2026-12-23).
 *
 * The server's record is the holders' group, and its stored words say so: a
 * name with "Holders: " in front, the kicker HOLDER GROUP, an address made
 * from both, and a generated description ending "Auto-managed.". These
 * functions put the collection's own words in their place, once, where a
 * card or a page receives the record, so nothing below has to know.
 *
 * They work with and without the "Holders: ", because the server drops it
 * from the stored names with a later release.
 *
 * A plain module (no "use client"): server and client components read it.
 */

import type { Card, CollectionStats, GroupDetailResponse } from "@/lib/api/types";
import { deriveInitials } from "@/lib/format/initials";

/** The kind word on the card and the page. */
export const NFT_COLLECTION_KIND = "NFT COLLECTION";

/** The collection's name, without the "Holders: " a stored group name may carry. */
export function nftCollectionName(name: string): string {
  const bare = name.replace(/^Holders:\s*/u, "").trim();
  return bare !== "" ? bare : name;
}

/** A description the server wrote itself, not a person. */
export function isGeneratedDescription(text: string): boolean {
  return /auto-managed\.?$/iu.test(text.trim());
}

/** "Own 1 NFT", "Own 2 NFTs" (server-formatted, §A2). */
export function ownNfts(stats: Pick<CollectionStats, "min_balance_display"> | null): string {
  const needed = stats?.min_balance_display ?? "";
  return `Own ${needed !== "" ? needed : "an NFT"}`;
}

/** An NFT collection's card in the collection's words; any other card unchanged. */
export function asNftCollectionCard(card: Card): Card {
  if (card.card_kind !== "community" || card.community_dossier?.type !== "nft") return card;
  const name = nftCollectionName(card.name);
  return {
    ...card,
    name,
    kicker: NFT_COLLECTION_KIND,
    // The address is made from the group's name: a URL, not a name.
    handle: "",
    bio: isGeneratedDescription(card.bio) ? "" : card.bio,
    crest: { ...card.crest, initials: deriveInitials(name, "") },
  };
}

/** An NFT collection's page in the collection's words; any other group unchanged. */
export function asNftCollectionGroup(group: GroupDetailResponse): GroupDetailResponse {
  if (group.type !== "nft") return group;
  const name = nftCollectionName(group.name);
  return {
    ...group,
    name,
    description:
      group.description !== null && isGeneratedDescription(group.description)
        ? `The community for people who own ${name}.`
        : group.description,
    card: asNftCollectionCard(group.card),
  };
}
