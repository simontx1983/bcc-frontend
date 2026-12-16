"use client";

/**
 * CardFrontFace — the front face of the trading card, plus its chrome
 * sub-components (CardHeader, Portrait, Nameplate, StatsPanel, the
 * unclaimed ribbon).
 *
 * The card is one uniform, theme-aware surface. The KIND COLOUR appears
 * in exactly three places on the whole card: the 3px top rule, the short
 * wash falling from it (both in globals.css), and the kind word in this
 * header row. Nothing else is tinted by kind — notably the portrait,
 * which is card surface plus a halftone, never a coloured panel.
 *
 * Behaviour change worth knowing: the old band took the CHAIN colour
 * whenever the crest was chain-keyed. The top rule always takes the
 * KIND colour now. Chain is a qualifier in the header pill, not the
 * card's identity.
 *
 * Header word (Phillip, 2026-11-23): validator / project / creator /
 * member cards say their family word; a community card says its server
 * kicker (CHAIN HALL, HOLDER COMMUNITY, …) in the community colour, and
 * no longer repeats it in the standing row. See cardHeaderWord.
 */

import type { Route } from "next";
import Image from "next/image";
import { useState } from "react";
import Link from "next/link";

import { ActionBar, CommunityActionBar } from "@/components/cards/CardActionBar";
import {
  cardHeaderWord,
  chainSlug,
  handleIsMachineMade,
  machineHandleChainLabel,
  scoreIsStarting,
  scoreShowsWords,
  splitStats,
  STATS_ROW_MAX,
  TRUST_STAT_KEY,
} from "@/components/cards/card-face-stats";
import { OnchainSignalsStrip } from "@/components/cards/CardOnchainSignals";
import { CardStandingStrip } from "@/components/cards/CardStandingStrip";
import { showsZeroDash } from "@/components/cards/community-zero-stat";
import { Crest } from "@/components/cards/Crest";
import { RankChip } from "@/components/profile/RankChip";
import { FallbackImg } from "@/components/ui/FallbackImg";
import { ReliabilityStandingBadge } from "@/components/reliability/ReliabilityStandingBadge";
import { FOLLOW_COPY } from "@/lib/copy";
import type { Card, CardKind, CardStat } from "@/lib/api/types";
import { isWpMediaUrl } from "@/lib/media";
import { kindTextColor } from "@/components/cards/kind-text-color";
import { displayHandle } from "@/lib/format";

export function CardFrontFace({
  card,
  kindColor,
  flipped,
  onFlip,
  onPull,
  isPulled,
  onJoin,
  isJoined = false,
  joinPending = false,
  suppressBodyLink = false,
  messagePermissions,
}: {
  card: Card;
  /** Resolved `var(--kind-*)` for this card's kind. */
  kindColor: string;
  flipped: boolean;
  onFlip: () => void;
  onPull?: ((card: Card) => void) | undefined;
  isPulled: boolean;
  onJoin?: ((card: Card) => void) | undefined;
  isJoined?: boolean | undefined;
  joinPending?: boolean | undefined;
  /** See CardFactoryProps — omits the body nav overlay on self/wizard surfaces. */
  suppressBodyLink?: boolean | undefined;
  /** Forwarded to ActionBar. Set only by /u/[handle]. */
  messagePermissions?: unknown;
}) {
  const isCommunity =
    card.card_kind === "community" && card.community_dossier != null;

  const { audience: audienceStats, grid: gridStats } = splitStats(card);

  return (
    // `inert` while the back is showing (see CardBackFace).
    <div className="bcc-card-face" inert={flipped}>
      {/* The card's single navigation target, covering the whole face
          beneath the interactive rows. typedRoutes can't statically
          prove a server-supplied path, so the cast is required — the
          backend owns these URLs (§A4). Omitted when the host surface
          IS the card's own page (hero) or must not navigate away
          (onboarding wizard) — see suppressBodyLink. */}
      {!suppressBodyLink && (
        <Link
          href={card.links.self as Route}
          className="bcc-card-body-link"
          aria-label={`Open ${card.name}`}
        />
      )}

      <CardHeader card={card} />

      {/* The card's crest is never an editor: a page's image is edited from
          its detail header (EntityProfile), a member's avatar in settings. */}
      <Portrait card={card} />

      <Nameplate card={card} audienceStats={audienceStats} />

      {/* Structure A row 16: the card's own bio, under the counts. Phillip
          (2026-11-24) kept the 108px crest, so the bio is clamped to the
          room the portrait can give without clipping it — the on-chain
          strip takes that room on a validator card. The clamps live with
          the card's own size rules in globals.css (.bcc-card-bio). No bio
          → no line. The back (CardBackFace) shows this same `card.bio`
          under its own 3-line clamp: since contract v1.250 there is one
          server-bounded bio (25 words / 120 characters), not a longer one. */}
      {card.bio.trim() !== "" && (
        <p
          className="bcc-card-bio font-serif"
          data-room={card.onchain_signals != null ? "tight" : "open"}
          data-testid="card-front-bio"
        >
          {card.bio}
        </p>
      )}

      {/* On-chain validator signals — what the operator actually does on
          chain, shown claimed or unclaimed so the card communicates real
          data even before a human owns the page. Null for other kinds. */}
      {card.onchain_signals != null && (
        <OnchainSignalsStrip signals={card.onchain_signals} />
      )}
      {/* No community signals strip here. It said the gate and the
          verification, which is exactly what the standing strip's T2 and
          T4 rows now say — printing both put "Private" on the card twice.
          The strip is the duplicate, so it goes. */}

      <StatsPanel stats={gridStats} kind={card.card_kind} unscored={scoreShowsWords(card)} starting={scoreIsStarting(card)} />

      {isCommunity && card.community_dossier != null ? (
        <CommunityActionBar
          card={card}
          dossier={card.community_dossier}
          onJoin={onJoin}
          isJoined={isJoined}
          joinPending={joinPending}
        />
      ) : (
        <ActionBar
          card={card}
          onPull={onPull}
          isPulled={isPulled}
          messagePermissions={messagePermissions}
        />
      )}

      <CardStandingStrip
        card={card}
        kindColor={kindColor}
        flipped={flipped}
        onFlip={onFlip}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Front-face sub-components — kept inline; they share enough
// type-context that splitting into separate files would just add
// import noise. Promote later if any one grows past ~80 lines.
// ─────────────────────────────────────────────────────────────────────

/**
 * Header row — 46px. Kind word on the left, one optional element on the
 * right, resolved by kind:
 *
 *   member    → rank chip
 *   validator → chain pill, else nothing
 *   project   → nothing (projects have no chain and no rank)
 *   creator   → nothing
 *   community → chain pill if chain_tag, else nothing
 *
 * The kind word is a closed set of five, so it can never overflow.
 */

function CardHeader({ card }: { card: Card }) {
  const slug = chainSlug(card);
  const word = cardHeaderWord(card);
  const showChainPill =
    slug !== null && (card.card_kind === "validator" || card.card_kind === "community");
  const showRank = card.card_kind === "member" && card.rank_label !== null;

  return (
    // `relative` WITHOUT a z-index — see the .bcc-card-body-link z-order
    // comment in globals.css. A z-index here creates a stacking context
    // that traps every descendant beneath the z-5 nav overlay, which is
    // what silently killed the RankChip's hover tooltip. Positioned-but-
    // z-auto still paints above the face's ::before kind wash (tree
    // order), which is all the old z-[1] was buying.
    <div className="relative flex h-[46px] shrink-0 items-center justify-between px-4">
      <span
        className="bcc-stencil"
        style={{
          // The longest kicker ("DELEGATOR COMMUNITY") shares this row with
          // the chain pill; at 20px it would not fit a 375px card.
          fontSize: word.length > 12 ? 16 : 20,
          lineHeight: 1,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          // The word as text: the kind's readable value, not its frame colour.
          color: kindTextColor(card.card_kind),
        }}
      >
        {word}
      </span>

      {showRank ? (
        <RankChip
          reputationTier={card.reputation_tier}
          tierLabel={card.reputation_tier_label ?? ""}
          rankLabel={card.rank_label ?? ""}
          size="card"
          // The chip is a member's (showRank), and a member shows the tier
          // from the start (Phillip, 2026-12-15; the "No score yet" words
          // that hid it belong to the other kinds), so the dot always shows.
          // Above the z-5 nav overlay so the chip receives hover and its
          // title tooltip actually shows (interactive/hover affordances
          // live at 10+ per the globals.css z-order comment).
          className="relative z-[10]"
        />
      ) : showChainPill ? (
        <ChainPill slug={slug} />
      ) : null}
    </div>
  );
}

/**
 * Chain pill — a plain FACT about the page, so it carries no dot.
 *
 * The dot rule, product-wide: a dot means the chip is telling you
 * something about TRUST; no dot means it's stating a fact. Adding chain
 * dots would make users learn five trust dots plus an open-ended set of
 * chain dots.
 *
 * Weight 600 because mono at 10px with 0.17em tracking reads thin at
 * the default weight.
 */
function ChainPill({ slug }: { slug: string }) {
  const chain = `var(--chain-${slug})`;
  return (
    <span
      className="bcc-mono"
      style={{
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: "0.17em",
        textTransform: "uppercase",
        color: "var(--bcc-text-secondary)",
        background: `color-mix(in srgb, ${chain} 17%, transparent)`,
        border: `1px solid color-mix(in srgb, ${chain} 42%, transparent)`,
        borderRadius: 9999,
        padding: "2px 8px",
      }}
    >
      {slug}
    </span>
  );
}

/**
 * Portrait — the card's breathing room, and the flex: 1 child that
 * absorbs whatever height the standing strip gives back when it
 * collapses.
 *
 * Surface plus a halftone, nothing kind-coloured. With a
 * `cover_photo_url` (structure A row 17; absent on older backends, null
 * when there is none) the cover replaces the halftone, under a light shade
 * that keeps the crest's ring readable in both themes. No cover → the
 * halftone, never a made-up gradient. A cover that fails to load — on
 * either image path — falls back to the halftone (CardCover).
 */
function Portrait({ card }: { card: Card }) {
  const showRibbon = !card.is_claimed && card.claim_target !== null;
  const cover = coverUrl(card.cover_photo_url);

  return (
    // `relative` WITHOUT a z-index: a z-index here would create a stacking
    // context that traps anything interactive inside it beneath the z-5
    // .bcc-card-body-link nav overlay (see the z-order comment in
    // globals.css). The card's crest itself is not interactive.
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
      {/* Keyed on the URL so a new cover gets a fresh load (and error) state. */}
      {cover !== null ? <CardCover key={cover} url={cover} /> : <Halftone />}
      <Crest card={card} />
      {showRibbon && <UnclaimedRibbon />}
    </div>
  );
}

/** Halftone — theme-aware via --card-dot, purely decorative. */
function Halftone() {
  return (
    <span
      aria-hidden
      data-testid="card-halftone"
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          "radial-gradient(circle, var(--card-dot) 1px, transparent 1.5px)",
        backgroundSize: "6px 6px",
      }}
    />
  );
}

/**
 * An absolute https cover URL, or null (absent, null, blank, or anything
 * that isn't https — the site is https, so an http image would be blocked
 * as mixed content anyway).
 */
function coverUrl(url: string | null | undefined): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  return /^https:\/\//i.test(trimmed) ? trimmed : null;
}

/**
 * The cover photo, decorative (the card's name is the label). WP media
 * goes through next/image, any other host through FallbackImg — same split
 * as the Crest. Either way a failed load shows the halftone instead:
 * next/image through its onError here, FallbackImg through its placeholder.
 */
function CardCover({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Halftone />;
  return (
    <span aria-hidden data-testid="card-cover" className="pointer-events-none absolute inset-0">
      {isWpMediaUrl(url) ? (
        <Image src={url} alt="" fill sizes="316px" className="object-cover" onError={() => setFailed(true)} />
      ) : (
        <FallbackImg
          src={url}
          fallbackSrc={null}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          placeholder={<Halftone />}
        />
      )}
      {/* Light shade so the crest's ring reads over any photo. */}
      <span
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgb(var(--bcc-black-rgb) / 0.08), rgb(var(--bcc-black-rgb) / 0.38))",
        }}
      />
    </span>
  );
}

/**
 * UnclaimedRibbon — a true 45° corner ribbon, and a CHILD OF THE
 * PORTRAIT so the portrait's own `overflow: hidden` clips it. Both ends
 * bleed off-edge, so there's no raw terminal, and it can never reach the
 * header at any card height. That's a structural constraint replacing
 * what used to be a magic number.
 *
 * The colour is pinned `--bcc-primary`, NOT `--bcc-accent`: the accent
 * becomes orange when the viewer picks the secondary accent, which would
 * put an orange ribbon on the orange project kind.
 *
 * Decorative — the claim CTA + wallet flow lives on the entity page.
 */
function UnclaimedRibbon() {
  return (
    <span
      aria-hidden
      className="bcc-mono pointer-events-none absolute select-none text-center"
      style={{
        top: 20,
        right: -42,
        width: 170,
        transform: "rotate(45deg)",
        background: "var(--bcc-primary)",
        color: "var(--bcc-night)",
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.22em",
        padding: "5px 0",
      }}
    >
      UNCLAIMED
    </span>
  );
}

/**
 * Nameplate — name, handle and the audience count, read as ONE identity
 * block (hence the 1px gap on the counts row, not a section break).
 *
 * The audience LABEL is overridden client-side to FOLLOW_COPY.noun. The
 * server still says "Followers" on entity cards and "Watchers" on member
 * cards for what is the same PeepSo graph, and shipping both words on
 * adjacent cards reads as two different features. `value` is still used
 * verbatim per §A2 — only the word is normalised. The real fix is the
 * server emitting one label; this stops the split until it does.
 *
 * Community cards land here too, via their `members` count — they have
 * no audience stat on the wire, and no trust axis to fill a grid with.
 *
 * `watching` is deliberately NOT shown beside it: that count lives on
 * MemberProfile, not on `Card`, so there is no value to render. A zero
 * would be a fabrication, not an empty state.
 */
function Nameplate({
  card,
  audienceStats,
}: {
  card: Card;
  audienceStats: CardStat[];
}) {
  // §3.1 + /members convention — handles containing `@` are PeepSo-default
  // email-shaped (no real handle picked yet). Rendering "@user@domain.com"
  // reads as broken UI, so the kicker is suppressed until they pick one.
  // A handle the indexer generated is a URL, not a name (contract §3.2):
  // the page's chain stands in its place, or nothing does.
  const showHandle = !handleIsMachineMade(card) && !card.handle.includes("@");
  const chainLine = machineHandleChainLabel(card);

  // `watchers` is normalised to the floor's word (the server still says
  // "Followers" on entity cards for the same PeepSo graph). `members` and
  // `watching` keep their own labels — a community head-count isn't a
  // watcher count, and "Watching" is already the right word.
  const labelFor = (stat: CardStat): string =>
    stat.key === "followers" || stat.key === "watchers"
      ? FOLLOW_COPY.noun
      : stat.label;

  return (
    <div className="relative z-[1] flex shrink-0 flex-col items-center px-3 pb-1 pt-3 text-center">
      <h3
        className="bcc-stencil w-full truncate"
        style={{ fontSize: 17, lineHeight: 1.15, color: "var(--bcc-text)" }}
      >
        {card.name}
      </h3>

      {showHandle && (
        <p
          className="bcc-mono w-full truncate"
          style={{ fontSize: 10, color: "var(--bcc-text-secondary)" }}
        >
          @{displayHandle(card.handle)}
        </p>
      )}

      {chainLine !== null && (
        <p
          className="bcc-mono w-full truncate"
          style={{ fontSize: 10, color: "var(--bcc-text-secondary)" }}
        >
          {chainLine}
        </p>
      )}

      {audienceStats.length > 0 && (
        <p
          className="flex items-baseline justify-center gap-1.5"
          style={{ marginTop: 1, fontVariantNumeric: "tabular-nums" }}
        >
          {audienceStats.map((stat, i) => (
            <span key={stat.key} className="flex items-baseline gap-1.5">
              {/* Separator is a filled dot at ~60%, not a rule — the
                  counts have to keep reading as one identity block. */}
              {i > 0 && (
                <span
                  aria-hidden
                  style={{
                    width: 4,
                    height: 4,
                    borderRadius: 9999,
                    alignSelf: "center",
                    opacity: 0.6,
                    background: "var(--bcc-text-muted)",
                  }}
                />
              )}
              <span
                className="bcc-stencil"
                style={{ fontSize: 12.5, color: "var(--bcc-text)" }}
              >
                {stat.value}
              </span>
              <span
                className="bcc-mono"
                style={{ fontSize: 10, letterSpacing: "0.12em", color: "var(--bcc-text-secondary)" }}
              >
                {labelFor(stat)}
              </span>
            </span>
          ))}
        </p>
      )}

      {/* §J.3.2 reliability standing — positive-only public badge,
          server-resolved. Absent means the entity hasn't earned one:
          render nothing (asymmetric-display rule — losing the badge is
          never a stigma marker). */}
      {card.reliability_standing != null && (
        <span className="mt-1">
          <ReliabilityStandingBadge standing={card.reliability_standing} />
        </span>
      )}
      {/* §21.4 (v1.62) — MENTOR chip. Emitted per-row by the server
          ONLY for actively listed mentors; strict === true so absent
          (every pre-Phase-7 backend, every non-mentor row) renders
          nothing. Positive-only signal, same posture as reliability. */}
      {card.is_mentor === true && (
        <span
          className="bcc-mono mt-1.5 inline-flex items-center rounded-sm px-1.5 py-[2px]"
          style={{
            fontSize: "10px",
            letterSpacing: "0.2em",
            color: "var(--verified)",
            border: "1px solid rgb(var(--verified-rgb) / 0.32)",
          }}
        >
          MENTOR
        </span>
      )}
    </div>
  );
}

/**
 * Column-count map for the stats grid. Cards shipping fewer than three
 * stats (community ships two: Members + Posts 7d; member cards ship
 * Trust + Reviews once the watcher count moves to the nameplate) would
 * otherwise render into a hard-coded 3-col grid and leave a dangling
 * empty column. Literal class strings so Tailwind's static extractor
 * sees them.
 */
const STATS_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

/**
 * A stat's value: the server's, verbatim (§A2), except a community card's
 * count of exactly 0, which shows as "—" (community-zero-stat.ts). The dash
 * is hidden from screen readers, which hear "none" after the label
 * ("Posts (7d) none") as one run: a role="img" name made each one "graphic"
 * and repeated the label. The slot and its size stay the same.
 */
function StatValue({ stat, kind }: { stat: CardStat; kind: CardKind }) {
  if (!showsZeroDash(kind, stat)) return <>{stat.value}</>;
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">none</span>
    </>
  );
}

/**
 * The trust slot while nothing has moved the score (`score_state:
 * "unscored"`): the words splitStats put in `value`, in mono, so they fit
 * a third of the card where the 20px stencil number would wrap. The box
 * keeps the number's 22px line, so every card's stats row is the same
 * height.
 */
function NoScoreYetValue({ text }: { text: string }) {
  return (
    <span
      className="bcc-mono block whitespace-nowrap"
      style={{ fontSize: 11, lineHeight: "22px", letterSpacing: "0.04em", color: "var(--bcc-text)" }}
    >
      {text}
    </span>
  );
}

function StatsPanel({
  stats,
  kind,
  unscored,
  starting,
}: {
  stats: CardStat[];
  kind: CardKind;
  unscored: boolean;
  /** A new member: the Trust column is labelled "Starting score" over the server's number. */
  starting: boolean;
}) {
  // The server may return more than three; we slice for layout and
  // never re-derive the values (§A2 — `value` is used verbatim). The one
  // exception is Trust while nothing has moved it: splitStats swaps in the
  // words, and they're set smaller here.
  const visible = stats.slice(0, STATS_ROW_MAX);
  if (visible.length === 0) return null;
  const cols = STATS_COLS[visible.length] ?? "grid-cols-3";
  // Three equal columns, except under a "Starting score" label: below 380px
  // the card is at most 296px wide and a column is 82-88px, narrower than
  // the label (84px with no tracking). That cell has 2px of padding each
  // side, and its column is as wide as the label plus that needs
  // (`max-content`) and no narrower than an equal share: wherever the label
  // fits the columns stay equal and line up with the neighbouring cards, and
  // on a narrow phone the label keeps 2px clear of each hairline. The other
  // columns share what is left.
  const isStartingCell = (key: string) => starting && key === TRUST_STAT_KEY;
  const startingTemplate = starting
    ? visible.map((s) => (s.key === TRUST_STAT_KEY ? "minmax(max-content, 1fr)" : "1fr")).join(" ")
    : undefined;

  return (
    <div
      className={`relative z-[1] grid shrink-0 ${cols} border-t px-4 py-2.5`}
      style={{ borderColor: "var(--bcc-glass-border)", gridTemplateColumns: startingTemplate }}
    >
      {visible.map((stat, i) => (
        <div
          key={stat.key}
          className="flex flex-col items-center text-center"
          style={{
            fontVariantNumeric: "tabular-nums",
            // Hairline gutters BETWEEN columns only.
            borderLeft: i > 0 ? "1px solid var(--bcc-glass-border)" : undefined,
            paddingInline: isStartingCell(stat.key) ? 2 : undefined,
          }}
        >
          <span
            className="bcc-mono"
            style={{
              fontSize: 10,
              // "Starting score" is 14 characters. A column is 94px on a
              // wide card but 82-88px on a phone narrower than 380px. At the
              // usual 0.12em tracking the label is about 101px and would
              // wrap, making this card's row taller than its neighbours';
              // with no tracking it is 84px, and the grid gives its column
              // that much (plus the cell's padding) on a narrow phone (see
              // startingTemplate).
              letterSpacing: isStartingCell(stat.key) ? "normal" : "0.12em",
              whiteSpace: isStartingCell(stat.key) ? "nowrap" : undefined,
              color: "var(--bcc-text-secondary)",
            }}
          >
            {stat.label}
          </span>
          {unscored && stat.key === TRUST_STAT_KEY ? (
            <NoScoreYetValue text={stat.value} />
          ) : (
            <span
              className="bcc-stencil"
              style={{ fontSize: 20, lineHeight: 1.1, color: "var(--bcc-text)" }}
            >
              <StatValue stat={stat} kind={kind} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
