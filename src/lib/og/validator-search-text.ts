/**
 * What a search engine and a pasted link say about a validator: its title
 * and its description, written from the facts on its card (Phillip,
 * 2026-12-16: facts first).
 *
 * Every fact is optional, and one the server sends as null is left out, with
 * the sentence built around what is there.
 *
 * What is never written here:
 *   - Uptime: on Solana it is an estimate, not a measurement.
 *   - "Locked out" or "inactive". A search result can outlive the state it was
 *     read in by weeks, so a page that isn't active says what to check; the
 *     page itself shows the live status.
 *   - A commission we read while the status is unknown: it can be months old.
 *   - How many delegators it has (THORChain: bond providers). The stored
 *     counts can be out of date until the server's refresh fix is released;
 *     the clause can come back after that, in the page's own words.
 *   - A rank on NEAR or Solana, for now: the stored one can be wrong between
 *     the server's index runs until its fix is released (RANK_NOT_READY).
 *   - Stake amounts, prices, or any judgement of the operator.
 *
 * A validator with an approved introduction (lib/validators/introductions)
 * takes its title, and its description where that was approved for use with
 * the server's figures.
 *
 * Pure and presentation only (§A2): the figures arrive from the server and
 * are only formatted.
 */

import { cardChainLabel, cardChainSlug } from "@/components/cards/card-face-stats";
import { presentationName, shortenName } from "@/lib/format";
import { stoppedNetworkLine } from "@/components/entity/stopped-network-line";
import { META_DESCRIPTION_MAX, oneLine, OWN_WORDS_MIN } from "@/lib/seo/meta-description";
import { SITE_NAME } from "@/lib/seo/page-metadata";
import { validatorIntroduction } from "@/lib/validators/introductions";
import { hasLetters, operatorSearchName } from "@/lib/validators/operator-search-name";
import type { Card } from "@/lib/api/types";

/** The longest whole title, the site's name included. */
export const VALIDATOR_TITLE_MAX = 65;
/** Reviews are mentioned from this many on, so one removed review doesn't make a result wrong. */
export const REVIEWS_MENTIONED_FROM = 3;

/** Chains whose stored rank isn't reliable yet. Empty this once the server's rank fix is live in production. */
const RANK_NOT_READY: ReadonlySet<string> = new Set(["near", "solana"]);

const TITLE_NAME_MAX = 42;
const QUOTED_TITLE_NAME_MAX = 38;

export interface ValidatorSearchText {
  /** The page's subject: og:title and twitter:title. */
  title: string;
  /** The whole <title>: the subject, and the site's name when it fits. */
  tabTitle: string;
  description: string;
}

interface Facts {
  name: string;
  isNotice: boolean;
  chain: string | null;
  slug: string | null;
  status: string | null;
  rank: number | null;
  commission: number | null;
  reviews: number;
}

/** A description as its sentences: the first can stand alone after an owner's short bio. */
type Sentences = readonly string[];

export function validatorSearchText(card: Card): ValidatorSearchText {
  const facts = readFacts(card);
  const introduction = validatorIntroduction(card);
  const title = introduction?.title ?? validatorTitle(facts);
  const branded = `${title} · ${SITE_NAME}`;
  return {
    title,
    tabTitle: branded.length <= VALIDATOR_TITLE_MAX ? branded : title,
    // A stopped network's page says only that: nothing about staking with it.
    description:
      stoppedNetworkLine(card) ?? introduction?.description ?? validatorDescription(facts, oneLine(card.bio)),
  };
}

function readFacts(card: Card): Facts {
  const { name, isNotice } = operatorSearchName(
    presentationName({
      display_name: card.name,
      handle: card.handle,
      handle_is_machine_made: card.handle_is_machine_made === true,
    }),
  );
  const slug = cardChainSlug(card);
  const signals = card.onchain_signals ?? null;
  return {
    // A bare account id is written as every other address is.
    name: /^[0-9a-f]{32,64}$/u.test(name) ? `${name.slice(0, 6)}...${name.slice(-4)}` : name,
    isNotice,
    // The page's label is "NEAR Protocol"; in a sentence the chain is NEAR.
    chain: slug === "near" ? "NEAR" : cardChainLabel(card),
    slug,
    status: signals?.status ?? null,
    rank: slug !== null && RANK_NOT_READY.has(slug) ? null : (signals?.voting_power_rank ?? null),
    commission: signals?.commission_rate ?? null,
    reviews: card.stats.find((stat) => stat.key === "reviews")?.raw ?? 0,
  };
}

// ── Titles ───────────────────────────────────────────────────────────

function validatorTitle(facts: Facts): string {
  const options = titleOptions(facts);
  return options.find((title) => title.length <= VALIDATOR_TITLE_MAX) ?? options[options.length - 1] ?? facts.name;
}

/** The fullest title first; the last is the shortest. */
function titleOptions(facts: Facts): string[] {
  const { chain, slug } = facts;
  if (!hasLetters(facts.name)) return [chain === null ? "Unnamed validator" : `Unnamed ${chain} validator`];

  const name = facts.isNotice
    ? `“${shortenName(facts.name, QUOTED_TITLE_NAME_MAX)}”`
    : shortenName(facts.name, TITLE_NAME_MAX);
  if (chain === null) return [`${name}: validator`];

  const plain = `${name}: ${chain} validator`;
  if (facts.reviews >= REVIEWS_MENTIONED_FROM) return [`${name} reviews: ${chain} validator`, plain];
  if (facts.status !== "active") return [plain];
  if (slug === "thorchain") return [`${plain} node`, plain];
  // Where every validator takes about the same, or we have no commission,
  // the title names only what the page can show.
  if (slug === "polkadot") return [`${plain} commission`, plain];
  if (facts.commission === null) return [facts.rank === null ? plain : `${plain} rank`, plain];
  return [facts.rank === null ? `${plain} commission` : `${plain} commission and rank`, plain];
}

// ── Descriptions ─────────────────────────────────────────────────────

function validatorDescription(facts: Facts, bio: string): string {
  if (bio.length >= OWN_WORDS_MIN) return shortenName(bio, META_DESCRIPTION_MAX);

  const options = sentenceOptions(facts);
  const opening =
    bio !== ""
      ? /[.!?…]$/u.test(bio) ? bio : `${bio}.`
      : facts.reviews >= REVIEWS_MENTIONED_FROM
        ? `Read what members say about ${quoted(facts)}.`
        : "";

  const candidates =
    opening === ""
      ? options.map((sentences) => sentences.join(" "))
      : [
          ...options.map((sentences) => [opening, ...sentences].join(" ")),
          ...options.map((sentences) => `${opening} ${sentences[0] ?? ""}`),
          opening,
        ];
  return (
    candidates.find((text) => text.length <= META_DESCRIPTION_MAX) ??
    shortenName(candidates[candidates.length - 1] ?? facts.name, META_DESCRIPTION_MAX)
  );
}

const MAY_CHANGE = "Commission can change, so check it before you stake.";

/** Every way to say it, best first; validatorDescription takes the first that fits. */
function sentenceOptions(facts: Facts): Sentences[] {
  const { chain, slug, status, rank, commission } = facts;
  if (status === null) {
    return [[`${quoted(facts)} has a validator page on ${SITE_NAME}, but we have no chain record for it right now.`]];
  }
  if (status !== "active") return notActive(facts, chain);
  if (chain === null) {
    // A claimed page names no chain on its card yet. Its rank means little
    // without one, so only the commission is given.
    return [99, 45].map((room) => [
      commission === null
        ? `${whatItIs(facts, null, room)} with its own page on ${SITE_NAME}.`
        : `${whatItIs(facts, null, room)} that ${commissionWords(commission, false)}.`,
    ]);
  }
  if (slug === "thorchain") return [thorchainNode(facts)];
  if (slug === "near" && commission === null) {
    return [[`${rank === null ? whatItIs(facts, chain) : rankLine(facts, chain, rank)}.`, "NEAR staking pools set their own fee, so check it before you stake."]];
  }

  // Stake is spread almost evenly on Polkadot, so a rank there says nothing.
  const shownRank = slug === "polkadot" ? null : rank;
  const endings: Sentences[] = commission === 0 ? [[MAY_CHANGE], []] : [[]];
  const options: Sentences[] = [];

  if (isAddress(facts.name) || !hasLetters(facts.name)) {
    const who = whatItIs(facts, chain);
    for (const ending of endings) {
      for (const short of [false, true]) {
        const rest = [
          ...(shownRank === null ? [] : [unnamedRank(shownRank, chain)]),
          ...(commission === null ? [] : [commissionWords(commission, short)]),
        ].join(" and ");
        if (rest === "") options.push([`${who}.`]);
        else if (hasLetters(facts.name)) options.push([`${who}.`, `It ${rest}.`, ...ending]);
        else options.push([`${who} ${rest}.`, ...ending]);
      }
    }
    return options;
  }

  for (const room of [99, 45, 36]) {
    if (shownRank === null) {
      const who = whatItIs(facts, chain, room);
      for (const ending of endings) {
        for (const short of [false, true]) {
          options.push([commission === null ? `${who}.` : `${who} that ${commissionWords(commission, short)}.`, ...ending]);
        }
      }
      continue;
    }
    const lead = `${rankLine(facts, chain, shownRank, room)}.`;
    for (const ending of endings) {
      for (const short of [false, true]) {
        options.push(commission === null ? [lead] : [lead, `It ${commissionWords(commission, short)}.`, ...ending]);
      }
    }
  }
  return options;
}

/** It never says "not active": see the docblock. It says what to check, and why. */
function notActive(facts: Facts, chain: string | null): Sentences[] {
  const isNode = facts.slug === "thorchain";
  const kind = isNode ? "node" : "validator";
  const check = `Check it’s active before you ${isNode ? "bond" : "stake"}: only active ${kind}s earn rewards.`;
  const known = facts.status !== "unknown" && !isNode;
  const takes = known && facts.commission !== null ? commissionWords(facts.commission, true, false) : null;
  return [99, 45, 30].map((room) => {
    const who = whatItIs(facts, chain, room, kind);
    if (!hasLetters(facts.name)) return [`${who} ${takes ?? "has a page here"}.`, check];
    if (isAddress(facts.name) && !isNode) return [`${who}.`, ...(takes === null ? [] : [`It ${takes}.`]), check];
    return [takes === null ? `${who}.` : `${who} that ${takes}.`, check];
  });
}

/** THORChain's own words: a node and its bond. */
function thorchainNode({ name, rank }: Facts): Sentences {
  const place =
    rank === null
      ? "is a THORChain node"
      : rank === 1
        ? "is the biggest node on THORChain by bond"
        : rank <= 10
          ? `is the ${ordinal(rank)} biggest node on THORChain by bond`
          : `ranks ${ordinal(rank)} by bond among THORChain’s nodes`;
  return [`${name} ${place}.`, "THORChain nodes go by an address, not a name."];
}

// ── Words ────────────────────────────────────────────────────────────

/** The server's stand-in for a validator with no name: its address, shortened. */
function isAddress(name: string): boolean {
  return /^[0-9A-Za-z]{4,10}\.{3}[0-9A-Za-z]{4}$/u.test(name);
}

/** The name for a sentence: in quotation marks when it would not read as one. */
function quoted({ name, isNotice }: Facts, room = 99): string {
  const shown = shortenName(name, room);
  const needsQuotes = isNotice || shown !== name || name.length > TITLE_NAME_MAX || /[|!?]/u.test(name) || !hasLetters(name);
  return needsQuotes ? `“${shown}”` : shown;
}

function whatItIs(facts: Facts, chain: string | null, room = 99, kind = "validator"): string {
  const what = chain === null ? kind : `${chain} ${kind}`;
  if (!hasLetters(facts.name)) return `The ${what} whose on-chain name is just “${facts.name}”`;
  const article = /^[AEIOU]/iu.test(what) ? "an" : "a";
  const unnamed = isAddress(facts.name) && kind === "validator" ? " with no name on file" : "";
  return `${quoted(facts, room)} is ${article} ${what}${unnamed}`;
}

/** Where it stands by stake. A name that starts in lower case never starts the sentence. */
function rankLine(facts: Facts, chain: string, rank: number, room = 99): string {
  const name = quoted(facts, room);
  const place = rank === 1 ? "biggest" : `${ordinal(rank)} biggest`;
  if (/^\p{Ll}/u.test(name)) {
    const possessive = chain.endsWith("s") ? `${chain}’` : `${chain}’s`;
    return rank <= 10
      ? `${possessive} ${place} validator by stake is ${name}`
      : `${chain} validator ${name} ranks ${ordinal(rank)} by stake`;
  }
  if (rank <= 10) return `${name} is the ${place} validator on ${chain} by stake`;
  return facts.slug === "near"
    ? `NEAR validator ${name} ranks ${ordinal(rank)} by stake`
    : `${name} ranks ${ordinal(rank)} by stake on ${chain}`;
}

function unnamedRank(rank: number, chain: string): string {
  if (rank === 1) return `is the biggest on ${chain} by stake`;
  return rank <= 10 ? `is the ${ordinal(rank)} biggest on ${chain} by stake` : `ranks ${ordinal(rank)} by stake`;
}

/**
 * "takes 5% commission on staking rewards". From half upwards it says what
 * that leaves, as a plain fact (Phillip, 2026-12-16: no warning beside it).
 */
function commissionWords(rate: number, short: boolean, explain = true): string {
  if (rate === 0) return "takes no commission";
  const takes = `takes ${Number((rate * 100).toFixed(2))}% commission`;
  if (explain && rate >= 0.5) {
    const share = rate >= 1 ? "all the" : rate === 0.5 ? "half of the" : "most of the";
    return `${takes}, so it keeps ${share} staking rewards`;
  }
  return short ? takes : `${takes} on staking rewards`;
}

function ordinal(n: number): string {
  const ten = n % 100;
  const suffix = ten >= 11 && ten <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n.toLocaleString("en-US")}${suffix}`;
}
