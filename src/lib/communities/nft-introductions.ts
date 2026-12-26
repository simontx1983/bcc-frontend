/**
 * Introductions for the pages of NFT collections, written by Blue Collar
 * Crypto from public sources and approved by the project owner
 * (2026-12-25).
 *
 * A page gets its introduction when ALL of these hold:
 *   - it is an NFT collection's page, with the group number, chain, contract
 *     and name recorded here. The contract is read from the marketplace link
 *     the server sends. The number alone is not enough: another database (a
 *     test site) can give it to another collection.
 *   - nobody wrote a description for it. Someone's own words always win, and
 *     then nothing of ours shows.
 *
 * One function decides, for the page, its title and description in search
 * results, and its line in the sitemap, so the three never disagree.
 *
 * Don't reword a text here: the wording is approved as it stands. No text
 * names a price.
 */

import type { PageIntroductionProps } from "@/components/common/PageIntroduction";
import type { GroupDetailResponse } from "@/lib/api/types";
import { isGeneratedDescription, nftCollectionName } from "@/lib/communities/nft-collection";
import { oneLine } from "@/lib/seo/meta-description";

export interface NftIntroductionEntry {
  readonly groupId: number;
  /** The chain's slug, as the server's `chain_tag` has it. */
  readonly chain: string;
  readonly contract: string;
  /** The collection's name, without the "Holders: " a stored name may carry. */
  readonly name: string;
  /** The page's title and description in search results and pasted links. */
  readonly title: string;
  readonly description: string;
  readonly paragraphs: PageIntroductionProps["paragraphs"];
  readonly questions: PageIntroductionProps["questions"];
  readonly links: PageIntroductionProps["links"];
}

/** Shown under every introduction. */
export const NFT_INTRODUCTION_BYLINE =
  "Written by Blue Collar Crypto from public sources, 25 December 2026. The project didn't write or check it.";

export const NFT_INTRODUCTIONS: readonly NftIntroductionEntry[] = [
  {
    groupId: 6491,
    chain: "cosmos",
    contract: "cosmos12gsv9tmjhhg86wg9fnd9cnju28jx3fxva9cn8dh9meketkfxxajqmg3exz",
    name: "Bad Kids",
    title: "Bad Kids: 9,999 badly drawn NFTs on Cosmos Hub",
    description: "Bad Kids is a set of 9,999 scribbled portraits by an artist known as Cortlandt. See what the drawings are, how they began and where they live now.",
    paragraphs: [
      "Every Bad Kid looks as if the kid drew it. The collection calls itself \"9,999 bad drawings of bad kids\", with thick outlines, scribbled hair and very little else. The artist, known publicly as Cortlandt, released it in March 2022 as one of the first collections on Stargaze. Each portrait also has joke scores for age, brains, muscles and badness.",
    ],
    questions: [
      {
        question: "Did Bad Kids promise its holders anything?",
        answer: "No. Cortlandt has said Bad Kids made \"absolutely zero promises\" and had no roadmap.",
      },
      {
        question: "Is Bad Kids on Stargaze or Cosmos Hub?",
        answer: "Both names are right. Stargaze moved its collections from its own chain to Cosmos Hub in 2026, and says the pictures and details stayed exactly the same.",
      },
    ],
    links: [
      { lead: "Related: ", links: [{ href: "/communities/holders-bit-kids", text: "Bit Kids" }, { href: "/communities/holders-baaaad-kids", text: "Baaaad Kids" }] },
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://badkids.com/", text: "Bad Kids website" }] },
    ],
  },
  {
    groupId: 6494,
    chain: "cosmos",
    contract: "cosmos1f8tll6cgq2a0y0vxp8eurnvqv66ycwsvp8z6llky0yj06ah7vkpstrvkdk",
    name: "Bit Kids",
    title: "Bit Kids: the NFT set that mirrors Bad Kids",
    description: "Every Bit Kid we compared has the same traits as the Bad Kid with the same number. Read the idea behind this 2023 surprise and which one you need here.",
    paragraphs: [
      "Bit Kids starts with a birthday present that never came. The artist imagines a parallel universe where they got the computer they wanted at 11, and where this was the original version of Bad Kids. The set was handed out as a surprise in March 2023. Put a Bit Kid next to the Bad Kid with the same number and you'll see the link: the same hair, the same mouth, even the same joke scores.",
    ],
    questions: [
      {
        question: "Do I need a Bad Kid as well to join this community?",
        answer: "No. One Bit Kid is enough here. Bad Kids holders have a community of their own.",
      },
    ],
    links: [
      { lead: "The original set: ", links: [{ href: "/communities/holders-bad-kids", text: "Bad Kids" }] },
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
    ],
  },
  {
    groupId: 6497,
    chain: "cosmos",
    contract: "cosmos1l23wswrytqnfr4w2sgsmng09zgvcr5xpu75jr88u9cyaucwv7lxsx20x8n",
    name: "Baaaad Kids",
    title: "Baaaad Kids: 9,996 badly drawn baby goat NFTs",
    description: "Baaaad Kids is a collection of 9,996 badly drawn baby goats with scores for charm, energy and mischief. See how it echoes Bad Kids and who can join here.",
    paragraphs: [
      "A kid is also a baby goat, and Baaaad Kids is built on that joke. It has 9,996 of them, \"badly drawn\" by its own description and \"all up to no good\". Like the Bad Kids drawings, each goat has its own paper color and a set of joke scores. Here they are charm, energy and mischief. The goats first appeared in 2024.",
    ],
    questions: [
      {
        question: "Is Baaaad Kids made by the Bad Kids artist?",
        answer: "We found no public source that says so. The name and the paper look like a nod to Bad Kids, but that doesn't prove a shared artist.",
      },
    ],
    links: [
      { lead: "Related: ", links: [{ href: "/communities/holders-bad-kids", text: "Bad Kids" }] },
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
    ],
  },
  {
    groupId: 6492,
    chain: "cosmos",
    contract: "cosmos1da2fer8ag2zvpznr09sqmakqw8pc6tf9e7erm0jdt58j4zmk6v4q4jf304",
    name: "Celestine Sloth Society",
    title: "Celestine Sloth Society: the sloth NFTs of Celestia fans",
    description: "Celestine Sloth Society is a set of 2,500 sloths built from hand drawings by Steven Kimura. Learn why they are sloths and how they relate to Celestia.",
    paragraphs: [
      "This society likes to take its time. It calls itself a \"leisurely consortium of 2500 serene sloths\", put together from several hundred hand drawings by the artist Steven Kimura. The sloths came out on Stargaze in April 2024. People who staked TIA, the coin of the Celestia network, could get on the list.",
    ],
    questions: [
      {
        question: "Why sloths?",
        answer: "Celestia was first called LazyLedger. Community accounts trace the animal back to that name.",
      },
      {
        question: "Has LazyChain launched?",
        answer: "We found no confirmed launch. LazyChain is a network planned around the sloth community, and public sources disagree about how it would be built.",
      },
    ],
    links: [
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://www.celestineslothsociety.com/", text: "Celestine Sloth Society website" }, { href: "https://www.stevenkimura.com/projects/celestine-sloth-society/", text: "The sloths on the artist's site" }] },
    ],
  },
  {
    groupId: 6493,
    chain: "cosmos",
    contract: "cosmos1dhc08f4n6ulzqtncrsue0uk2g5fr2wxp7qc56vcfcdsy3jqzhdts4a0yuf",
    name: "Mad Scientists",
    title: "Mad Scientists: the first NFT collection on Osmosis",
    description: "Mad Scientists began on Osmosis, and this community is for the ones moved to Cosmos Hub. Read who made them and which chain your NFT needs to be on.",
    paragraphs: [
      "Check which chain your Mad Scientist is on before you try to join. The collection's home is Osmosis, where it was the first NFT collection to launch, in 2024. This community is for the ones that were moved to Cosmos Hub. BackBone Labs and the Rekt Gang made these pixel portraits under the motto \"Everything is an Experiment\".",
    ],
    questions: [
      {
        question: "Can I join with a Mad Scientist that is still on Osmosis?",
        answer: "No. This community only counts Mad Scientists held on Cosmos Hub.",
      },
    ],
    links: [
      { lead: "Also from the Rekt Gang: ", links: [{ href: "/communities/holders-rekt-bulls", text: "Rekt Bulls" }] },
      { links: [{ href: "/communities/osmosis-hall", text: "Osmosis Hall" }, { href: "/staking/osmosis", text: "Staking on Osmosis" }] },
      { links: [{ href: "https://docs.backbonelabs.io/products/gravedigger-nft-communities/mad-scientists", text: "The project's guide" }] },
    ],
  },
  {
    groupId: 6495,
    chain: "cosmos",
    contract: "cosmos1n77hz6pz9h9k5rtvadusvcqwgy0cv7ldeaua8rtqxtwu95960r2q2p7q47",
    name: "Rekt Bulls",
    title: "Rekt Bulls: the Rekt Gang's NFT collection",
    description: "Rekt Bulls is an NFT collection for people who were too bullish on crypto tech and paid for it. Read about the joke and the Rekt Gang behind it.",
    paragraphs: [
      "Rekt Bulls is for people who can laugh at their own mistakes. \"Rekt\" is crypto slang for wiped out, and the collection is aimed at anyone it happened to \"because you were too bullish on the 'tech'\". It belongs to the Rekt Gang, the group that also developed Mad Scientists together with BackBone Labs.",
    ],
    questions: [
      {
        question: "Do Rekt Bulls and Mad Scientists share one community here?",
        answer: "No. The same group is behind both, but each collection has its own community. You need a Rekt Bull for this one.",
      },
    ],
    links: [
      { lead: "From the same group: ", links: [{ href: "/communities/holders-mad-scientists", text: "Mad Scientists" }] },
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
    ],
  },
  {
    groupId: 6496,
    chain: "cosmos",
    contract: "cosmos144le62dr3u3tglwgjlphnet45w0hrxr2awlxxegpw66d0chzeh0q4qw4nv",
    name: "Sparkle Pets",
    title: "Sparkle Pets: 2,100 baby unicorn NFTs on Cosmos Hub",
    description: "Sparkle Pets is a set of 2,100 baby unicorns with their own hats, gear and stickers. See what sets one apart from another and what you need to join.",
    paragraphs: [
      "A baby unicorn is called a Sparkle, and a group of unicorns is a Blessing. That's how Sparkle Pets introduces itself. There are 2,100 of them, and they like to dress up. One wears a halo, another a hat called Froggo, and many are covered in stickers.",
    ],
    questions: [
      {
        question: "What makes one Sparkle Pet different from another?",
        answer: "Its unicorn type, background, hat, gear and stickers. For joining here it doesn't matter: any one Sparkle Pet counts.",
      },
    ],
    links: [
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
    ],
  },
  {
    groupId: 6498,
    chain: "cosmos",
    contract: "cosmos1fr49zzqpprzfxhzlh7wlud7gq9w07kkdqyhrn8gsrrk8dndkwnjqag2us3",
    name: "Geckies",
    title: "Geckies: 5,000 NFTs that began as a free mint",
    description: "Geckies is a set of 5,000 NFTs that began as a free mint with dYdX and is looked after by Atlas DAO. Read what is known about the project and its perks.",
    paragraphs: [
      "One Gecky has laser eyes, a squid toy and a T-shirt that says \"Buy High Sell Low\". There are 5,000 of them, and most come with an outfit. The collection began as a free mint together with dYdX, a trading platform with its own Cosmos chain. Atlas DAO looks after it today.",
    ],
    questions: [
      {
        question: "What is Atlas DAO?",
        answer: "It's the group behind Geckies. It also has a collection of its own, called Atlas.",
      },
      {
        question: "Which perks do Geckies holders get?",
        answer: "Atlas DAO's guide mentions exclusive perks but doesn't list them. Ask the project what applies today.",
      },
    ],
    links: [
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://docs.atlasdao.zone/atlas-dao/welcome/geckies-nft", text: "Geckies in Atlas DAO's guide" }] },
    ],
  },
  {
    groupId: 6499,
    chain: "cosmos",
    contract: "cosmos1xe4yh0lgfta454g0ecywt29n63t7ypqxc3ttnlxacnwgcyrqlpwsc7h7wa",
    name: "IBC Frens",
    title: "IBC Frens: alien and robot NFTs from Stargaze",
    description: "IBC Frens came out in 2022 in two waves: 5,000 aliens, then 5,000 space robots. Read what holders were promised and what we could confirm today.",
    paragraphs: [
      "First came the aliens, then the robots. IBC Frens planned two waves of 5,000 in 2022, one in March and one in April, and said both would carry the same benefits. The bigger idea was shared ownership. Holders were to become part-owners of IBCNFTs, a website about NFTs in the Cosmos network, and help decide what it builds.",
    ],
    questions: [
      {
        question: "Do IBC Frens holders own part of IBCNFTs?",
        answer: "The project's website says they do, through a members' group called the IBC Frens DAO. The site is dated 2022, and we couldn't confirm how it works today.",
      },
      {
        question: "Does it matter whether I have an alien or a robot?",
        answer: "Not for joining here. Either one counts.",
      },
    ],
    links: [
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://ibcnfts.com/stargaze-nfts/ibc-frens/", text: "IBC Frens on IBCNFTs" }] },
    ],
  },
  {
    groupId: 6501,
    chain: "cosmos",
    contract: "cosmos1vpqgq2yarym3c97j7pzfdvz9f7724vjqrujal00mvd9rumm48ydqnsag5j",
    name: "Shrimp Avatars",
    title: "Shrimp Avatars: shrimp profile picture NFTs",
    description: "Shrimp Avatars are shrimps made to be your profile picture, each with its own color, outfit and sometimes a hat. See how they differ from Shrimp Gang.",
    paragraphs: [
      "Shrimp Avatars were made to be your profile picture. The collection says so itself: \"Join the Shrimp Gang and jazz up your social media profile\". Each shrimp is put together from a body color, a background and something to wear. Some get a hat as well, such as a sand bucket.",
    ],
    questions: [
      {
        question: "Is a Shrimp Gang NFT the same as a Shrimp Avatar?",
        answer: "No. Shrimp Gang is also the name of a separate collection from the Kujira community. This community asks for a Shrimp Avatar.",
      },
    ],
    links: [
      { links: [{ href: "/communities/kujira-hall", text: "Kujira Hall" }, { href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
    ],
  },
  {
    groupId: 6794,
    chain: "cosmos",
    contract: "cosmos1x0dffhu8dducxkf6hjxh0rnwft55af4yalsvjrsga6j5p0sefugs7nvsp3",
    name: "Acre NFT",
    title: "Acre NFT: art that raised money for groundwater",
    description: "Acre NFT shows small cubes of prairie and raised money for Ogallala Life, a non-profit that helps rain refill the Ogallala Aquifer. Read how it worked.",
    paragraphs: [
      "An acre is 4,840 square yards, and Acre NFT has 4,840 pieces. Each shows a cube of prairie with the weather above it, an animal on top, another in the soil and the tiny life around the roots. The proceeds went to Ogallala Life, a non-profit that works to get rainwater back into the Ogallala Aquifer under the Great Plains. The collection came out in March 2022.",
    ],
    questions: [
      {
        question: "Does an Acre NFT give me land?",
        answer: "We found nothing that says it does. The project has described each piece as a picture of an acre.",
      },
      {
        question: "What was the money for?",
        answer: "The plans named small dams along stream beds and places where rain can soak deep into the ground, in the Texas Panhandle.",
      },
    ],
    links: [
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
      { links: [{ href: "https://ogallalalife.org/", text: "Ogallala Life website" }] },
    ],
  },
  {
    groupId: 6800,
    chain: "cosmos",
    contract: "cosmos18uprele6x5vcy9apczd9ks5drkqz32lexdvhsgryva23sghwqnaq4qvjxw",
    name: "Diseases of the Brain",
    title: "Diseases of the Brain: an educational NFT collection",
    description: "Diseases of the Brain is a set of 3,011 cartoon brains in jars, each with a condition such as a stroke. Read what the project set out to teach and how.",
    paragraphs: [
      "One brain has had a stroke, another has Alzheimer's disease, and both sit in a glass jar. Diseases of the Brain calls itself an educational collection of 3,011 diseased brains and wants to \"help change the World, one diseased organ at a time\". The condition is recorded with each piece, next to its jar, its eyes and its mouth. Some wear sunglasses.",
    ],
    questions: [
      {
        question: "Can I use this collection as medical information?",
        answer: "No. It's art about diseases. For anything about your own health, ask a doctor.",
      },
    ],
    links: [
      { links: [{ href: "/communities/cosmos-hub-hall", text: "Cosmos Hub Hall" }] },
    ],
  },
  {
    groupId: 7818,
    chain: "ethereum",
    contract: "0xbd3531da5cf5857e7cfaa92426877b022e612cf8",
    name: "PudgyPenguins",
    title: "Pudgy Penguins: from Ethereum NFTs to the toy aisle",
    description: "Pudgy Penguins is a set of 8,888 NFTs on Ethereum that became a toy brand. Read what owners can do with their penguin and how Lil Pudgys differ.",
    paragraphs: [
      "Pudgy Penguins went from NFTs on Ethereum to toys on shop shelves. The 8,888 penguins came out in July 2021. Luca Netz bought the brand in April 2022, and the first toys followed in May 2023. Owners can license their own penguin for products, so a toy in a shop may be based on one that somebody holds.",
    ],
    questions: [
      {
        question: "Is every penguin made into a toy?",
        answer: "No. A penguin has to be picked for a product, and its owner has to license it.",
      },
      {
        question: "Can I join with a Lil Pudgy?",
        answer: "No. Lil Pudgys is a separate collection of 22,222. This community asks for one of the original 8,888.",
      },
    ],
    links: [
      { links: [{ href: "/communities/ethereum-hall", text: "Ethereum Hall" }] },
      { links: [{ href: "https://pudgypenguins.com/", text: "Pudgy Penguins website" }] },
    ],
  },
  {
    groupId: 7827,
    chain: "ethereum",
    contract: "0x9e629d779be89783263d4c4a765c38eb3f18671c",
    name: "Baby Bears",
    title: "Baby Bears: the 570 bear NFTs behind Berachain",
    description: "Baby Bears is the fourth of six bear collections from the people behind Berachain. Read how the family grew and what moving a bear to Berachain means.",
    paragraphs: [
      "Baby Bears is the fourth of six bear collections, and the family is older than the network it's known for. It began with Bong Bears in 2021, made by the people who went on to start Berachain. Holders of the earlier bears were given each new set. The 570 Baby Bears followed in December 2021, on Ethereum.",
    ],
    questions: [
      {
        question: "What happens if I move my Baby Bear to Berachain?",
        answer: "This community counts Baby Bears on Ethereum, so a bear you move to Berachain no longer counts here. Before you move one, check Berachain's own bridge page on whether it can come back.",
      },
      {
        question: "Do other bears count for this community?",
        answer: "No. Bong, Bond, Boo, Band and Bit Bears are separate collections.",
      },
    ],
    links: [
      { links: [{ href: "/communities/ethereum-hall", text: "Ethereum Hall" }] },
      { links: [{ href: "https://nftbridge.berachain.com/FAQ/", text: "Berachain's bridge questions" }] },
    ],
  },
];

/** What the rule reads. A page's record has it, and so does a list's item, whose number is called `group_id`. */
export interface CollectionRecord extends Pick<GroupDetailResponse, "id" | "type" | "name" | "description" | "chain_tag"> {
  readonly collection_stats: { readonly marketplace: { readonly url: string } | null } | null;
}

/**
 * Whether the description is somebody's own: not empty, not the server's
 * generated one, and not the sentence `asNftCollectionGroup` puts in its
 * place before the page is drawn.
 */
function hasOwnWords(description: string | null, name: string): boolean {
  const words = oneLine(description ?? "");
  return words !== "" && !isGeneratedDescription(words) && words !== `The community for people who own ${name}.`;
}

/** Whether the contract is one whole part of the marketplace link's path. */
function linksToContract(url: string | undefined, contract: string): boolean {
  return url !== undefined && url.toLowerCase().split(/[/?#]/u).includes(contract.toLowerCase());
}

/** The introduction for this collection's page, or null: see the rules at the top. */
export function nftIntroduction(group: CollectionRecord): NftIntroductionEntry | null {
  if (group.type !== "nft") return null;
  const entry = NFT_INTRODUCTIONS.find((candidate) => candidate.groupId === group.id);
  if (
    entry === undefined ||
    entry.chain !== group.chain_tag ||
    entry.name !== nftCollectionName(group.name) ||
    !linksToContract(group.collection_stats?.marketplace?.url, entry.contract) ||
    hasOwnWords(group.description, entry.name)
  ) {
    return null;
  }
  return entry;
}
