/**
 * DetailLayout — the ONE detail-page layout (Site Structure A, design §12;
 * Phillip chose hero option B, the compact identity header, 2026-11-25).
 * Every detail page — community and Hall first (D1), then validator /
 * project / creator (D2) and the member profile (D3) — is:
 *
 *   rail (FileRail, the page's own)
 *   [owner banner — owner/team only, the page's own]
 *   DetailHeader — avatar · kind · name · @handle · chips, then one row of
 *                  buttons (Share first), their notes, an optional section
 *                  (a validator's announcements) and the counts
 *   tabs + DetailBody — the main column beside a 300px side column; on a
 *                       phone the side blocks follow the main column
 *
 * Only the information differs between pages. The trading card is NOT in
 * the header (option B): it stays on every list, where you meet it first.
 *
 * DetailPage opts out of the app shell's 680px reading cap
 * (`.bcc-page-wide`): a detail page owns its own 1440px width, as the
 * list pages do.
 */

import type { Route } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

import type { CardStat } from "@/lib/api/types";
import { displayHandle } from "@/lib/format";

/** The page-wide frame of a detail page. */
export function DetailPage({ children }: { children: ReactNode }) {
  return (
    <div className="bcc-page-wide pb-24" data-detail-page="">
      {children}
    </div>
  );
}

/** The 1440px container every detail section sits in. */
export const DETAIL_CONTAINER = "mx-auto w-full max-w-[1440px] px-4 sm:px-7";

/**
 * The header's one row of buttons: Share, then the page's own actions. Every
 * button in it is a 44px button role (`components/ui/button-roles`), centred
 * on one line. On a phone the row wraps between whole buttons, and each line's
 * buttons share its width, so both edges line up with the panels below. Share
 * alone (a signed-out community page) keeps its own width. A control that
 * brings its own small row (`data-control-row`, a Hall's) joins this one.
 *
 * A note never sits beside or under its own button, because there it pushed
 * that button out of line with its neighbours (Message against Watch, project
 * owner 2026-12-17). A control renders its note as a `<p>` right after its
 * button, tied to it by `aria-describedby`, and this row puts every such `<p>`
 * under the whole row: `::after` is a full-width break that starts a new line
 * after the last button, and the notes are ordered after it.
 */
const HEADER_ACTIONS =
  "mt-4 flex flex-wrap items-center gap-2 after:order-1 after:basis-full after:content-[''] " +
  "[&_p]:order-2 [&_p]:mt-0 [&_p]:max-w-full [&_p]:pr-3 " +
  "[&>[data-control-row]]:contents max-sm:[&>div:not(:only-child)]:grow max-sm:[&_.bcc-btn]:grow";

/**
 * Around Watch and the attestation cluster in that row. On a phone Watch and
 * Vouch share the first line and Back has the second (project owner,
 * 2026-12-26). The bases only place the buttons; the row lets them grow, so a
 * missing one leaves no hole.
 */
export const HEADER_PHONE_LINES =
  "contents max-sm:[&>button]:basis-[calc(50%-0.25rem)] max-sm:[&>section>button]:basis-[calc(50%-0.25rem)] " +
  "max-sm:[&>section>button:nth-of-type(2)]:basis-full";

/*
 * The header's counts strip, as static class strings so Tailwind generates
 * them. Every count is the same fixed width (8.75rem, 140px) and the box is
 * only as wide as its counts, so one number is a small box and four still read
 * as one strip. On a screen too narrow for that, the counts share what there
 * is. Up to three counts sit in one row at every width (a community's
 * Posts (7d) · Active · Members reads fine at 390px). Four or more go two
 * across below sm: four in one row clipped their labels at 375px ("FOLLOW…",
 * testnet UX audit S2, when the entity page drew them in its StatsStrip).
 */
const STATS_BASE_COLS = [
  "grid-cols-[repeat(1,minmax(0,8.75rem))]",
  "grid-cols-[repeat(2,minmax(0,8.75rem))]",
  "grid-cols-[repeat(3,minmax(0,8.75rem))]",
] as const;
const STATS_SM_COLS = [
  "sm:grid-cols-[repeat(1,minmax(0,8.75rem))]",
  "sm:grid-cols-[repeat(2,minmax(0,8.75rem))]",
  "sm:grid-cols-[repeat(3,minmax(0,8.75rem))]",
  "sm:grid-cols-[repeat(4,minmax(0,8.75rem))]",
  "sm:grid-cols-[repeat(5,minmax(0,8.75rem))]",
  "sm:grid-cols-[repeat(6,minmax(0,8.75rem))]",
] as const;

/**
 * One character's advance in the header name, in em. A Big Shoulders
 * Stencil capital is about 0.54em, plus `.bcc-stencil`'s 0.06em
 * letter-spacing (globals.css) = 0.60em; 0.66 leaves room for the wide
 * capitals (M, W, O, D).
 */
const STENCIL_CHAR_EM = 0.66;

/** What `nameAction` takes beside the name: its 44px and the gap before it. */
const NAME_ACTION_REM = 3.5;

/**
 * Scripts written without spaces between words (Chinese, Japanese, Thai,
 * Lao, Khmer, Myanmar). A word in one of these is NOT a no-wrap box: the
 * browser's own line breaking splits it where the script allows.
 */
const UNSPACED_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

function nameWords(name: string): string[] {
  return name.trim().split(/\s+/).filter((word) => word !== "");
}

/**
 * The header name's font size. As large as the header allows (52px), but
 * small enough that the name's LONGEST spaced word fits the identity
 * column (`100cqi`: the column is a size container), and no more than
 * 7.5vw, so a phone keeps the size it had. Floor 1.5rem: a word too long
 * even at that size ends in an ellipsis (HeaderName); it never splits
 * mid-word. Unspaced-script words wrap on their own, so they don't count.
 * The heading's class carries the old size as the fallback for a browser
 * without container units, which drops this declaration. `besideRem` is the
 * width a control beside the name takes from the column.
 */
export function headerNameFontSize(name: string, besideRem = 0): string {
  const spaced = nameWords(name).filter((word) => !UNSPACED_SCRIPT.test(word));
  const longest = Math.max(6, ...spaced.map((word) => Array.from(word).length));
  const column = besideRem > 0 ? `(100cqi - ${besideRem}rem)` : "100cqi";
  return `clamp(1.5rem, min(calc(${column} / ${(longest * STENCIL_CHAR_EM).toFixed(2)}), 7.5vw), 3.25rem)`;
}

/**
 * The name, each spaced word in a no-wrap box, so lines break only between
 * words. A single word wider than the column ends in an ellipsis instead
 * of breaking mid-word. `overflow-x: clip` leaves the vertical axis
 * visible, so tall capitals aren't cut by the tight leading. Unspaced-
 * script words stay plain text and wrap the way their script allows. The
 * heading's text, and so its accessible name, is the whole name.
 */
function HeaderName({ name }: { name: string }) {
  return (
    <>
      {nameWords(name).map((word, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          {UNSPACED_SCRIPT.test(word) ? (
            word
          ) : (
            <span className="inline-block max-w-full overflow-x-clip text-ellipsis whitespace-nowrap align-top">
              {word}
            </span>
          )}
        </Fragment>
      ))}
    </>
  );
}

export function headerStatsColumns(count: number): string {
  const n = Math.max(1, Math.min(count, 6));
  const base = n <= 3 ? STATS_BASE_COLS[n - 1] : STATS_BASE_COLS[1];
  return `${base} ${STATS_SM_COLS[n - 1]}`;
}

/**
 * Below sm, an odd count of four or more (5) would leave an empty cell
 * beside the last count in the two-across grid; the last one spans both
 * columns instead. From sm up it is one row, so no span.
 */
export function headerStatsCellSpan(count: number, index: number): string {
  const n = Math.min(count, 6);
  return n >= 4 && n % 2 === 1 && index === n - 1 ? "col-span-2 sm:col-span-1" : "";
}

export function DetailHeader({
  avatar,
  kind,
  kindColor,
  name,
  nameAction,
  handle,
  subline,
  note,
  chips,
  actions,
  share,
  aside,
  section,
  stats,
  backHref,
  backLabel,
}: {
  /** The subject's picture (shared Avatar, 64px). */
  avatar: ReactNode;
  /** The kind word, e.g. the card's header word ("CHAIN HALL", "VALIDATOR"). */
  kind: string;
  /** The kind's colour token, the same one the card family uses. */
  kindColor: string;
  name: string;
  /**
   * One 44px control beside the name, on its right: a menu of the page's
   * further actions (HeaderMoreMenu). At the line's right end on a phone,
   * directly after the name on a wider screen. A long name wraps or is
   * shortened beside it.
   */
  nameAction?: ReactNode;
  /** Shown under the name as "@handle"; empty leaves the line out. */
  handle: string;
  /**
   * A plain line in the handle's place, with no "@", when `handle` is empty:
   * an entity page whose handle the indexer generated shows its chain here
   * (`machineHandleChainLabel`, contract §3.2). Null or absent: no line.
   */
  subline?: string | null;
  /** A plain sentence about the subject, under the name; wraps in full. Null or absent: nothing. */
  note?: string | null;
  /** Badges and facts that read at a glance (privacy, chain, verification). */
  chips?: ReactNode;
  /**
   * The page's actions (Join / Watch / Message / Vouch …), as buttons in the
   * header's one row. Pass a fragment, not a wrapper: each button is an item
   * of the row, and each note a `<p>` (see HEADER_ACTIONS).
   */
  actions?: ReactNode;
  /** Share, when the route offers it: the first button in the row. */
  share?: ReactNode;
  /**
   * A whole panel beside the identity where there's room, under it where
   * there isn't: a community's "Your status here". It is a block, not a
   * button, so it doesn't go in the row.
   */
  aside?: ReactNode;
  /**
   * A section between the buttons and the counts (a validator's
   * announcements). It sets its own top margin, so one that renders nothing
   * leaves no gap.
   */
  section?: ReactNode;
  /**
   * The subject's counts, the ones its card face shows
   * (`cardFaceStats(card)`), values verbatim. A stat the server couldn't
   * count (value null or empty) is left out: no number rather than a
   * made-up 0. A text stat (e.g. a community's Access) is a fact, not a
   * count; it belongs in the chips or the Facts block, so it's left out too.
   * A count that is exactly 0 is left out as well: a row of zeros reads as
   * an empty page (UI audit A12). Scores (Trust) always show, 0 included.
   */
  stats?: readonly CardStat[];
  backHref?: Route;
  backLabel?: string;
}) {
  const besideName = nameAction !== undefined ? NAME_ACTION_REM : 0;
  const heading = (
    <h1
      className={`bcc-stencil text-[length:clamp(1.75rem,4.5vw,3.25rem)] text-bcc-text leading-[0.92]${nameAction !== undefined ? " min-w-0 max-sm:grow" : ""}`}
      style={{ fontSize: headerNameFontSize(name, besideName) }}
    >
      <HeaderName name={name} />
    </h1>
  );
  const shownStats = (stats ?? []).filter(
    (stat) =>
      stat.format !== "text" &&
      stat.value !== null &&
      stat.value !== "" &&
      !(stat.format === "count" && stat.raw === 0),
  );

  return (
    <header className={`${DETAIL_CONTAINER} mt-6`}>
      {backHref !== undefined && backLabel !== undefined && backLabel !== "" && (
        <Link
          href={backHref}
          className="bcc-mono inline-flex min-h-[44px] items-center text-bcc-text-secondary hover:text-bcc-text"
          style={{ fontSize: "10px", letterSpacing: "0.18em" }}
        >
          ← {backLabel.toUpperCase()}
        </Link>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-5">
        {/* From md up this column asks for the avatar, the gap and the name's
            26rem (31.25rem in all), so an aside drops to its own row rather
            than squeeze the name. */}
        <div className="min-w-0 flex-1 basis-full md:basis-[31.25rem]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
            <div className="shrink-0">{avatar}</div>

            {/* A size container: the name's size follows this column's width.
                With a menu beside the name it lies above the rows after it:
                a size container can be a stacking context of its own. */}
            <div className={`min-w-0 flex-1 basis-[14rem]${nameAction !== undefined ? " relative z-20" : ""}`} style={{ containerType: "inline-size" }}>
              <p
                className="bcc-mono mb-1.5 min-w-0"
                style={{ fontSize: "11px", letterSpacing: "0.24em", textTransform: "uppercase", color: kindColor }}
              >
                {kind}
              </p>
              {nameAction !== undefined ? (
                // The control is taller than a phone's name: its negative
                // margins keep the lines around it where they are.
                <div className="flex items-center gap-3 [&>:last-child]:-my-2">
                  {heading}
                  {nameAction}
                </div>
              ) : (
                heading
              )}
              {handle !== "" ? (
                <p className="bcc-mono mt-1 truncate text-bcc-text-secondary" style={{ fontSize: "12px" }}>
                  @{displayHandle(handle)}
                </p>
              ) : (
                (subline ?? "") !== "" && (
                  <p className="bcc-mono mt-1 truncate text-bcc-text-secondary" style={{ fontSize: "12px" }}>
                    {subline}
                  </p>
                )
              )}
              {(note ?? "") !== "" && <p className="mt-2 text-[15px] leading-relaxed text-bcc-text-secondary">{note}</p>}
              {chips !== undefined && <div className="mt-3 flex flex-wrap items-center gap-2">{chips}</div>}
            </div>
          </div>

          {(share !== undefined || actions !== undefined) && (
            <div className={HEADER_ACTIONS} data-header-actions="">
              {share}
              {actions}
            </div>
          )}
        </div>

        {aside !== undefined && <div className="w-full md:w-auto">{aside}</div>}
      </div>

      {section}

      {shownStats.length > 0 && (
        // The 1px gaps over a border-coloured ground draw the dividers, so
        // they stay right when four or more counts wrap to two rows.
        <dl
          className={`mt-5 grid w-fit max-w-full gap-px overflow-hidden rounded-bcc-lg border border-bcc-border bg-bcc-border ${headerStatsColumns(shownStats.length)}`}
        >
          {shownStats.map((stat, i) => (
            <div
              key={stat.key}
              className={`flex flex-col-reverse items-center bg-bcc-bg py-2 ${headerStatsCellSpan(shownStats.length, i)}`}
            >
              <dt className="bcc-mono text-bcc-text-secondary" style={{ fontSize: "10px", letterSpacing: "0.08em" }}>
                {stat.label}
              </dt>
              <dd className="bcc-stencil text-bcc-text" style={{ fontSize: "20px" }}>
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

/**
 * A fact chip for the header's `chips` row: mono, uppercase, a strong
 * border on no fill, secondary text, and no dot (a dot means trust).
 * Shared by the detail pages (entity, member) so their chips read alike.
 */
export function DetailChip({ children }: { children: ReactNode }) {
  return (
    <span
      className="bcc-mono rounded-full border px-2.5 py-1"
      style={{
        fontSize: "10px",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        borderColor: "var(--bcc-border-strong)",
        color: "var(--bcc-text-secondary)",
      }}
    >
      {children}
    </span>
  );
}

/**
 * The detail body: the main column (the tab strip and its panel) beside a
 * 300px side column of facts; on a phone the side blocks follow the main
 * column, so the tabs and first content come first.
 */
export function DetailBody({ lead, main, side }: { lead?: ReactNode; main: ReactNode; side?: ReactNode }) {
  return (
    <div className={`${DETAIL_CONTAINER} mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]`}>
      {/* Before both columns. It is a grid child itself, so it sets its own
          `lg:col-span-2`; one that renders nothing leaves no gap. */}
      {lead}
      <div className="min-w-0">{main}</div>
      {side !== undefined && <aside className="flex min-w-0 flex-col gap-4">{side}</aside>}
    </div>
  );
}

/** One block in the side column: a labelled panel. */
export function SideBlock({
  title,
  children,
  id,
}: {
  title: string;
  children: ReactNode;
  /** An in-page anchor, e.g. the header's warning chip jumps to `#standing` or `#facts`. */
  id?: string;
}) {
  return (
    // scroll-mt clears the fixed site header when a link jumps here.
    <section id={id} aria-label={title} className="bcc-panel scroll-mt-20 p-4">
      <h2 className="bcc-mono text-bcc-text-secondary" style={{ fontSize: "10px", letterSpacing: "0.2em" }}>
        {title.toUpperCase()}
      </h2>
      <div className="mt-2 font-serif text-bcc-text">{children}</div>
    </section>
  );
}
