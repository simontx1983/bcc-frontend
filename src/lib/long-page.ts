/**
 * The shape of a long public explainer page (the "Staking on ..." pages and
 * the question pages, such as /what-is-a-validator). A page's data module fills it in; LongPageView lays
 * it out. Words only: no page computes anything from it.
 */

/** Text, or text with a bold lead-in. */
export type LongInline = string | { readonly strong: string };

export type LongBlock =
  | { readonly kind: "p"; readonly text: readonly LongInline[] }
  | { readonly kind: "list"; readonly items: readonly (readonly LongInline[])[] }
  /** A table; the first cell of each row names the row, and may link on. */
  | {
      readonly kind: "table";
      readonly head: readonly string[];
      readonly rows: readonly (readonly [LongCell, ...string[]])[];
    }
  /** A link on its own line, inside a section. */
  | { readonly kind: "link"; readonly href: string; readonly label: string };

/** A row's name, on its own or as a link to a page on this site. */
export type LongCell = string | { readonly label: string; readonly href: string };

export interface LongSection {
  readonly heading: string;
  readonly blocks: readonly LongBlock[];
}

export interface LongQuestion {
  readonly question: string;
  readonly answer: string;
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
  readonly sections: readonly LongSection[];
  readonly questions: readonly LongQuestion[];
  readonly next: readonly LongNextLink[];
}
