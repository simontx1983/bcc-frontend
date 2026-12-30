/**
 * The card face's rules for WHICH stats it shows and WHAT its header says,
 * as plain functions (no hooks, no JSX), so a server component can call
 * them: the detail page's header (GroupDetailShell → DetailHeader) shows
 * the same numbers and kind word as the card you met on the list. The card
 * itself (CardFrontFace, a client component) imports them from here.
 */

import type { Card, CardStat } from "@/lib/api/types";
import { communityChainLabel, shownChain } from "@/lib/communities/chain-catalog";
import { validatorPageChainLabel } from "@/lib/validators/chain-catalog";
import { UNNAMED_VALIDATOR, unnamedValidatorAddress } from "@/lib/validators/unnamed-validator";

/**
 * Whether nothing has ever moved the card's trust score: the server's
 * answer (`score_state`, contract §3.2), never worked out from
 * `trust_score === 50`. Only `"unscored"` counts. An absent key (a
 * community card, which has no trust score, or a build from before the
 * field) and `null` (the server could not tell) both count as "not unscored".
 *
 * Every kind shows the server's number and tier from the start, an
 * unscored page included (Phillip, 2026-12-15), so this answer no longer
 * changes what the score slot or the tier chip print. Its one use is the
 * GOOD STANDING / UNDER REVIEW verdict, which stays hidden until the score
 * moves: while nothing has moved it, the verdict would come from the
 * starting tier alone.
 */
export function scoreIsUnscored(card: { score_state?: Card["score_state"] | undefined }): boolean {
  return card.score_state === "unscored";
}

/**
 * Audience counts live in the nameplate, not the stats grid — an audience
 * measure is not a trust output. Filtering by key keeps the grid to real
 * trust signals (Trust / Reviews / Vouches).
 *
 * `members` is in here for community cards: a community has no trust axis
 * at all (see below), so its head-count is the closest thing it has to an
 * audience number and belongs in the same slot every other kind uses.
 */
const AUDIENCE_STAT_KEYS = new Set(["followers", "watchers", "watching", "members"]);

/**
 * A Hall card is the exception (Phillip, 2026-11-25): its stats row is
 * exactly Members · Posts 7d · Validators, side by side in that order
 * whatever order the server sends them in, and nothing goes under the
 * name. A community card also carries `active` and `access`; on a Hall
 * those stay off the face so the three counts Phillip named are the row.
 * A count the server leaves out (a topic Hall has no validators; an
 * unreadable posts count is omitted) is simply not shown: never a 0.
 */
const HALL_GRID_STAT_KEYS = ["members", "posts_7d", "validators"] as const;

/** An NFT collection's row: who is in and how much they write. Never "Access: Private": nobody approves anyone. */
const NFT_GRID_STAT_KEYS = ["members", "posts_7d"] as const;

/** A Hall card's row: the named counts it has, in HALL_GRID_STAT_KEYS order. */
function hallGrid(stats: readonly CardStat[]): CardStat[] {
  return pickStats(stats, HALL_GRID_STAT_KEYS);
}

function pickStats(stats: readonly CardStat[], keys: readonly string[]): CardStat[] {
  return keys.flatMap((key) => stats.filter((s) => s.key === key).slice(0, 1));
}

/**
 * Split the server's stats into "the one that goes under the handle" and
 * "the grid", and give member cards the Vouches column they were missing.
 *
 * The server ships member cards `trust · reviews_written · watchers` and
 * entity cards `trust · followers · reviews · endorsements`, so once the
 * audience count moves to the nameplate a member card was left with only
 * two columns while an entity had three. The vouch count IS on the wire
 * for members, just on a different block — `member_dossier.engagement.
 * endorsements_received` — so this reads it into the missing column
 * rather than inventing or recomputing anything.
 */
export function splitStats(card: Card): {
  audience: CardStat[];
  grid: CardStat[];
} {
  if (card.card_kind === "community" && card.community_dossier?.type === "hall") {
    return { audience: [], grid: hallGrid(card.stats) };
  }
  if (card.card_kind === "community" && card.community_dossier?.type === "nft") {
    return { audience: [], grid: pickStats(card.stats, NFT_GRID_STAT_KEYS) };
  }
  const audience = card.stats.filter((s) => AUDIENCE_STAT_KEYS.has(s.key));
  const grid = card.stats
    .filter((s) => !AUDIENCE_STAT_KEYS.has(s.key));

  const engagement = card.member_dossier?.engagement;
  if (
    card.card_kind === "member" &&
    engagement !== undefined &&
    !grid.some((s) => s.key === "endorsements")
  ) {
    grid.push({
      key: "endorsements",
      label: "Vouches",
      value: String(engagement.endorsements_received),
      raw: engagement.endorsements_received,
      format: "count",
    });
  }

  return { audience, grid };
}

/** The stats row holds at most this many columns. */
export const STATS_ROW_MAX = 3;

/**
 * The counts a card's face shows, listed the way a detail header lists
 * them: the stats row's, then the audience count the card puts under the
 * name. A detail page's header shows these,
 * so it carries the same numbers as the card you met on the list (Site
 * Structure A §12, option B) — a Hall's Members · Posts (7d) · Validators,
 * a member's Trust · Vouches · Reviews · Watchers.
 */
export function cardFaceStats(card: Card): CardStat[] {
  const { audience, grid } = splitStats(card);
  return [...grid.slice(0, STATS_ROW_MAX), ...audience];
}

/**
 * The word in the card's header slot.
 *
 * Card doctrine (Phillip, 2026-11-23, F-563): the four person/entity
 * families say their family word (VALIDATOR, PROJECT, CREATOR, MEMBER).
 * A COMMUNITY-family card says WHICH kind of community it is, from the
 * server's `kicker` (§3.2.4: CHAIN HALL, TOPIC HALL or HALL for a Hall
 * by its kind (bcc-trust #908), DELEGATOR GROUP, SYSTEM
 * COMMUNITY, COMMUNITY), still in the community colour,
 * so the family stays readable. A Hall card used to say "COMMUNITY" on a
 * page titled HALL. No kicker → "community". Server copy, rendered as is,
 * but for an NFT collection's HOLDER GROUP, which arrives here as NFT
 * COLLECTION (lib/communities/nft-collection.ts).
 */
export function cardHeaderWord(card: Card): string {
  if (card.card_kind !== "community") return card.card_kind;
  const kicker = card.kicker?.trim() ?? "";
  return kicker !== "" ? kicker : "community";
}

/**
 * Chain slug for the header pill, or null.
 *
 * Validators carry it on the crest; communities carry it on the dossier.
 * There is deliberately NO fallback: the old band printed a literal
 * "BCC" whenever the crest wasn't chain-keyed, which put a meaningless
 * word in the card's most prominent slot. Empty means empty.
 */
export function chainSlug(card: Card): string | null {
  if (card.card_kind === "community") {
    const dossier = card.community_dossier ?? null;
    return dossier === null ? null : shownChain(dossier);
  }
  if (card.crest.background_kind === "chain" && card.crest.background_value !== "") {
    return card.crest.background_value;
  }
  return null;
}

/**
 * What the header pill says for `chainSlug`. On a Hall's card that is the
 * chain's name, as on its back (CommunityDossier): the front read
 * "CRYPTOORGCHAIN" and the back "Cronos POS". Every other card keeps the
 * slug: beside a longer header word ("DELEGATOR COMMUNITY") a name like
 * "Dungeon Chain" doesn't fit one line on a phone.
 */
export function chainPillLabel(card: Card, slug: string): string {
  return card.community_dossier?.type === "hall" ? (communityChainLabel(slug) ?? slug) : slug;
}

/**
 * Whether the indexer generated the card's handle when it minted the page
 * (`handle_is_machine_made`, contract §3.2), rather than a person choosing
 * it. Only `true` counts: `false` and an absent key (member and community
 * cards, which never carry it, and builds from before the field) are a
 * chosen handle, shown as before.
 */
export function handleIsMachineMade(card: Pick<Card, "handle_is_machine_made">): boolean {
  return card.handle_is_machine_made === true;
}

/**
 * What a surface shows where a machine-made handle would have gone: the
 * page's chain ("Cosmos Hub"), or null. Contract §3.2: the `name` is the
 * identity and a machine-made handle is a URL, so it is never printed as
 * "@red-lion-cosmos-yjsle0"; links keep using it.
 *
 * Null for a chosen handle (the surface shows "@handle", as before), and
 * for a machine-made one when the card names no single chain: then the
 * line is simply left out, never filled with the slug.
 *
 * The chain comes from the card, never from the slug: see `cardChainSlug`.
 */
export function machineHandleChainLabel(card: Card): string | null {
  return handleIsMachineMade(card) ? cardChainLabel(card) : null;
}

/**
 * The name on a card and the line under its handle, for both faces. The
 * name has one line there, so a validator without a name shows its address
 * in it, the part that tells two of them apart, and the words go below,
 * before the chain: "Unnamed validator · Solana".
 */
export function cardNameLines(card: Card): { name: string; below: string | null } {
  const chain = machineHandleChainLabel(card);
  const address = unnamedValidatorAddress(card.name);
  if (address === null) return { name: card.name, below: chain };
  return { name: address, below: chain === null ? UNNAMED_VALIDATOR : `${UNNAMED_VALIDATOR} · ${chain}` };
}

/**
 * The one chain a page card names ("Cosmos Hub"), or null when it names
 * none (`cardChainSlug`). For a surface that states the chain whatever kind of handle the card has, such
 * as a page title.
 */
export function cardChainLabel(card: Card): string | null {
  const slug = cardChainSlug(card);
  if (slug === null) return null;
  return validatorPageChainLabel(slug) ?? slug.toUpperCase();
}

/**
 * The one chain a page card names, as a slug ("thorchain"), or null when it
 * names none: the crest's chain, else the unclaimed page's claim target, else
 * the chain of its on-chain figures, which a claimed page carries too. A page
 * on several chains (`chains`) is not named after the one its figures happen
 * to come from.
 */
export function cardChainSlug(card: Card): string | null {
  const figures = card.chains === null ? card.onchain_signals?.chain?.slug : undefined;
  const slug = chainSlug(card) ?? card.claim_target?.chain_slug ?? figures ?? "";
  return slug === "" ? null : slug;
}

/**
 * The chain a card's on-chain figures belong to, for the words that name them
 * (`onchain-count-labels`): the server's own answer, else the card's chain.
 */
export function figuresChainSlug(card: Card): string | null {
  const slug = card.onchain_signals?.chain?.slug ?? "";
  return slug === "" ? cardChainSlug(card) : slug;
}
