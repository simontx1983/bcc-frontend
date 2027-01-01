/**
 * The sentence under a chain Hall's name: "The open community for everyone
 * on Akash." (the owner, 2026-12-26).
 *
 * The server writes a Hall's description itself ("The Akash union hall — an
 * open floor for everyone on Akash. Auto-managed."). These functions put the
 * plain sentence in its place, once, where a card or a page receives the
 * record, as `nft-collection.ts` does for an NFT collection.
 *
 * Three Halls keep the description they have:
 *   - one whose description a person wrote;
 *   - a topic Hall, which has no chain to name;
 *   - one whose chain is switched off: nobody is "on" it any more.
 *
 * A Hall the server sends no picture for gets its network's logo here too
 * (`hall-logos/`), so its card and its page show the same one. Order: the
 * server's picture, our file, the letters.
 *
 * A plain module (no "use client"): server and client components read it.
 */

import type { Card, GroupDetailResponse } from "@/lib/api/types";
import { isGeneratedDescription } from "@/lib/communities/generated-description";
import { hallLogo } from "@/lib/communities/hall-logos";
import { isSwitchedOffChain } from "@/lib/validators/chain-catalog";

/** "Cosmos Hub Hall" is the Hall of "Cosmos Hub". */
export function hallChainName(name: string): string {
  return name.replace(/\s+Hall$/u, "");
}

/** The sentence for this chain's Hall, or null when it has no chain or a switched-off one. */
export function hallSentence(name: string, chain: string | null): string | null {
  if (chain === null || chain === "" || isSwitchedOffChain(chain)) return null;
  return `The open community for everyone on ${hallChainName(name)}.`;
}

/** What to say instead of this description, or null to keep it. */
function insteadOf(description: string, name: string, chain: string | null): string | null {
  return isGeneratedDescription(description) ? hallSentence(name, chain) : null;
}

/** A Hall's card with our logo, when the server sent no picture and we have one. */
function withLogo(card: Card): Card {
  if (card.card_kind !== "community" || card.community_dossier?.type !== "hall") return card;
  if ((card.crest.image_url ?? "") !== "") return card;
  const logo = hallLogo(card.handle);
  return logo === null ? card : { ...card, crest: { ...card.crest, image_url: logo } };
}

/** A chain Hall's card with the plain sentence and the logo; any other card unchanged. */
export function asHallCard(card: Card): Card {
  if (card.card_kind !== "community" || card.community_dossier?.type !== "hall") return card;
  const bio = insteadOf(card.bio, card.name, card.community_dossier.chain_tag);
  return withLogo(bio === null ? card : { ...card, bio });
}

/** A chain Hall's page with the plain sentence and the logo; any other group unchanged. */
export function asHallGroup(group: GroupDetailResponse): GroupDetailResponse {
  if (group.type !== "hall") return group;
  const description = insteadOf(group.description ?? "", group.name, group.chain_tag);
  if (description !== null) return { ...group, description, card: asHallCard(group.card) };
  const card = withLogo(group.card);
  return card === group.card ? group : { ...group, card };
}
