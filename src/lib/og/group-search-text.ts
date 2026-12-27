/**
 * The title and description of a community's page, for a search result or a
 * pasted link (Phillip, 2026-12-16).
 *
 * The server writes the descriptions of Halls and gated groups itself and
 * ends them "Auto-managed.": those are replaced by what a visitor can do
 * there. A description a person wrote is kept, whole when it is long enough
 * to stand alone. An NFT collection or a Hall with our introduction on its
 * page has a title and description of its own (lib/communities/
 * nft-introductions and hall-introductions).
 *
 * Nothing here promises posts to read: many communities have none yet.
 */

import { isGeneratedDescription } from "@/lib/communities/generated-description";
import { hallIntroduction } from "@/lib/communities/hall-introductions";
import { hallChainName } from "@/lib/communities/hall-words";
import { nftCollectionName } from "@/lib/communities/nft-collection";
import { nftIntroduction } from "@/lib/communities/nft-introductions";
import { shortenName } from "@/lib/format";
import { metaDescription, oneLine, OWN_WORDS_MIN } from "@/lib/seo/meta-description";
import type { GroupDetailResponse } from "@/lib/api/types";

type Group = Pick<
  GroupDetailResponse,
  "id" | "name" | "type" | "privacy" | "description" | "chain_tag" | "collection_stats" | "card"
>;

export function groupSearchText(group: Group): { title: string; description: string } {
  const introduction = nftIntroduction(group) ?? hallIntroduction(group);
  if (introduction !== null) return { title: introduction.title, description: introduction.description };
  const own = oneLine(group.description ?? "");
  const ownWords = isGeneratedDescription(own) ? "" : own;
  const { title, description } = generatedText(group);
  if (ownWords.length >= OWN_WORDS_MIN) return { title, description: metaDescription(ownWords) };
  // A short line says less than what we can say about a Hall or a holder
  // group, so it is quoted only where there is nothing better.
  if (ownWords === "" || group.type === "hall" || group.type === "nft") {
    return { title, description: metaDescription(description) };
  }
  return {
    title,
    description: metaDescription(
      `${shortenName(group.name)} is a community on Blue Collar Crypto. In its own words: “${ownWords}”`,
    ),
  };
}

function generatedText(group: Group): { title: string; description: string } {
  const name = shortenName(group.type === "nft" ? nftCollectionName(group.name) : group.name, 48);

  if (group.type === "hall") {
    // A topic Hall has no chain.
    const chain = (group.chain_tag ?? "") === "" ? "" : hallChainName(group.name);
    const validators = group.card.stats.find((stat) => stat.key === "validators")?.raw ?? 0;
    const subject = chain === "" ? "" : ` for ${chain}`;
    const invite =
      validators > 1
        ? `Look up the chain’s ${validators.toLocaleString("en-US")} validators, ask a question or post your own update.`
        : "Ask a question or post your own update.";
    return {
      title: `${name}: open community${subject}`,
      description: `${name} is ${chain === "" ? "an" : "the"} open community${subject}. ${invite}${group.privacy === "open" ? " Anyone can join." : ""}`,
    };
  }

  if (group.type === "nft") {
    const needed = group.collection_stats?.min_balance ?? null;
    const own =
      needed === null || needed < 1
        ? "Prove with your wallet that you own one, then join."
        : `Own ${needed.toLocaleString("en-US")} ${needed === 1 ? "NFT" : "NFTs"} from the collection, prove it with your wallet and join.`;
    return {
      title: `${name} NFT community`,
      description: `A community for people who hold ${name}. ${own}`,
    };
  }

  if (group.type === "validator") {
    return { title: name, description: `${name} is a community for a validator’s delegators on Blue Collar Crypto.` };
  }
  return { title: name, description: `${name} is a community on Blue Collar Crypto.` };
}
