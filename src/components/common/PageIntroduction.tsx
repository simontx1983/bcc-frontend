/**
 * PageIntroduction — the box with Blue Collar Crypto's own words about one
 * page: a heading, the text, questions, links, and who wrote it and when.
 * It takes plain values and decides nothing; the caller picks the words
 * (`ValidatorIntroduction` does it for validators).
 *
 * A server component without hooks, so the text is in the page's HTML. The
 * text and who wrote it always show; the questions and links wait behind
 * "Read more" (`ReadMore`), in the HTML too. A problem is told in the text,
 * so nobody has to open anything to read it.
 *
 * It spans both columns of the page on a computer, above them; the box is
 * full width and the lines inside it are capped, so they stay readable.
 */

import type { Route } from "next";
import Link from "next/link";
import { Fragment } from "react";

import { ReadMore } from "@/components/common/ReadMore";
import { HIT_AREA_44 } from "@/components/feed/hitArea";

export interface IntroductionLink {
  /** A path on this site, or a full https:// address, which opens in a new tab. */
  readonly href: string;
  readonly text: string;
}

export interface IntroductionLinkRow {
  /** Words before the links. */
  readonly lead?: string;
  readonly links: readonly IntroductionLink[];
}

export interface PageIntroductionProps {
  /** The heading's id. It names the box, so each kind of page has its own. */
  readonly id: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly questions: readonly { readonly question: string; readonly answer: string }[];
  readonly links: readonly IntroductionLinkRow[];
  /** Who wrote it, and when. */
  readonly byline: string;
}

export function PageIntroduction({ id, heading, paragraphs, questions, links, byline }: PageIntroductionProps) {
  return (
    <section aria-labelledby={id} className="bcc-panel min-w-0 break-words p-5 sm:p-6 lg:col-span-2">
      <h2 id={id} className="bcc-stencil text-2xl text-bcc-text">
        {heading}
      </h2>

      <div className="mt-3 flex max-w-3xl flex-col gap-3 font-serif text-base leading-relaxed text-bcc-text">
        {paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {(questions.length > 0 || links.length > 0) && (
        <ReadMore>
          {questions.map((item) => (
            <div key={item.question} className="mt-6 max-w-3xl">
              <h3 className="bcc-stencil text-lg text-bcc-text">{item.question}</h3>
              <p className="mt-2 font-serif text-base leading-relaxed text-bcc-text">{item.answer}</p>
            </div>
          ))}

          {links.length > 0 && (
            <ul className="mt-6 border-t border-dashed border-bcc-border pt-2 font-serif text-base text-bcc-text-secondary">
              {links.map((row) => (
                <li key={row.links.map((link) => link.href).join(" ")} className="py-2.5 leading-6">
                  <LinkRow row={row} />
                </li>
              ))}
            </ul>
          )}
        </ReadMore>
      )}

      <p className="mt-4 max-w-3xl font-serif text-sm italic leading-relaxed text-bcc-text-secondary">{byline}</p>
    </section>
  );
}

const LINK_CLASS = `${HIT_AREA_44} text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety`;

/** "lead, then links": "A", "A and B", "A, B and C". */
function LinkRow({ row }: { row: IntroductionLinkRow }) {
  return (
    <>
      {row.lead}
      {row.links.map((link, i) => (
        <Fragment key={link.href}>
          {i === 0 ? "" : i === row.links.length - 1 ? " and " : ", "}
          {link.href.startsWith("https://") ? (
            <a href={link.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              {link.text} ↗
            </a>
          ) : (
            <Link href={link.href as Route} className={LINK_CLASS}>
              {link.text}
            </Link>
          )}
        </Fragment>
      ))}
    </>
  );
}
