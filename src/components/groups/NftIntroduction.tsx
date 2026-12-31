/**
 * NftIntroduction — Blue Collar Crypto's own words about one NFT
 * collection, drawn by the shared `PageIntroduction`.
 *
 * Which pages get one is decided in `lib/communities/nft-introductions.ts`.
 * Any other page renders nothing.
 */

import { PageIntroduction } from "@/components/common/PageIntroduction";
import { nftIntroduction, nftIntroductionByline, type CollectionRecord } from "@/lib/communities/nft-introductions";

export function NftIntroduction({ group }: { group: CollectionRecord }) {
  const entry = nftIntroduction(group);
  if (entry === null) return null;

  return (
    <PageIntroduction
      id="nft-introduction"
      heading={`About ${entry.name}`}
      paragraphs={entry.paragraphs}
      questions={entry.questions}
      links={entry.links}
      byline={nftIntroductionByline(entry)}
    />
  );
}
