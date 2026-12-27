/**
 * The shape of a long public explainer page (the "Staking on ..." pages and
 * the question pages, such as /what-is-a-validator). A page's data module fills it in; LongPageView lays
 * it out. Words only: no page computes anything from it.
 */

/**
 * Text, text set off in bold or italics, or a link inside a sentence: to a page on
 * this site, or to a full https:// address, which opens in a new tab.
 */
export type LongInline =
  | string
  | { readonly strong: string }
  | { readonly em: string }
  | { readonly label: string; readonly href: string };

export type LongBlock =
  | { readonly kind: "p"; readonly text: readonly LongInline[] }
  /** Bullets, or numbers when the items are steps to take in order. */
  | { readonly kind: "list"; readonly ordered?: true; readonly items: readonly (readonly LongInline[])[] }
  /** A table; the first cell of each row names the row, and may link on. */
  | {
      readonly kind: "table";
      readonly head: readonly string[];
      readonly rows: readonly (readonly [LongCell, ...string[]])[];
    }
  /** A link on its own line, inside a section. */
  | { readonly kind: "link"; readonly href: string; readonly label: string };

/** A row's name: on its own, as a link to a page on this site, or several names with some linked. */
export type LongCell = string | { readonly label: string; readonly href: string } | readonly LongInline[];

/** The words of one piece of a page, without its markup. */
export function longText(part: LongInline | LongCell): string {
  if (typeof part === "string") return part;
  if ("strong" in part) return part.strong;
  if ("em" in part) return part.em;
  if ("label" in part) return part.label;
  return part.map((inner) => longText(inner)).join("");
}

export interface LongSection {
  readonly heading: string;
  readonly blocks: readonly LongBlock[];
}

export interface LongQuestion {
  readonly question: string;
  readonly answer: string | readonly LongInline[];
}

/** A link in "Where to go next": a path on this site, and the words on it. */
export interface LongNextLink {
  readonly href: string;
  readonly label: string;
}

export interface LongPage {
  /** The page's own path, for its canonical and breadcrumb. */
  readonly path: string;
  /** The breadcrumb's last part. */
  readonly crumb: string;
  readonly heading: string;
  /** One line under the heading saying who wrote it and when, when a page has one. */
  readonly byline?: string;
  /** The opening paragraph, before the first heading. */
  readonly intro: readonly LongInline[];
  /** Further opening paragraphs, when there is more than one. */
  readonly introMore?: readonly (readonly LongInline[])[];
  readonly sections: readonly LongSection[];
  /** The heading over the questions; "Questions" when a page names none. */
  readonly questionsHeading?: string;
  readonly questions: readonly LongQuestion[];
  /** One line in italics under the questions, when a page has one. */
  readonly note?: string;
  /** "Where to go next"; left out when empty. */
  readonly next: readonly LongNextLink[];
  /** Where the facts come from, last on the page, when it says so. */
  readonly sources?: LongSection;
}
