/**
 * ValidatorIntroduction — Blue Collar Crypto's own words about one
 * validator: the text, the questions, the links, and who wrote it.
 * Server-rendered, so it is in the page's HTML.
 *
 * It spans both columns of the page on a computer, above them; the box is
 * full width and the lines inside it are capped, so they stay readable.
 *
 * Which pages get one, and when, is decided in
 * `lib/validators/introductions.ts`. Anything else renders nothing.
 */

import type { Route } from "next";
import Link from "next/link";
import { Fragment } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { INTRODUCTION_BYLINE, validatorIntroduction, type IntroductionLinkRow } from "@/lib/validators/introductions";
import type { Card } from "@/lib/api/types";

export function ValidatorIntroduction({ card }: { card: Card }) {
  const view = validatorIntroduction(card);
  if (view === null) return null;

  return (
    <section aria-labelledby="validator-introduction" className="bcc-panel min-w-0 break-words p-5 sm:p-6 lg:col-span-2">
      <h2 id="validator-introduction" className="bcc-stencil text-2xl text-bcc-text">
        About {view.shortName}
      </h2>

      <div className="mt-3 flex max-w-3xl flex-col gap-3 font-serif text-base leading-relaxed text-bcc-text">
        {view.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {view.questions.map((item) => (
        <div key={item.question} className="mt-6 max-w-3xl">
          <h3 className="bcc-stencil text-lg text-bcc-text">{item.question}</h3>
          <p className="mt-2 font-serif text-base leading-relaxed text-bcc-text">{item.answer}</p>
        </div>
      ))}

      {view.links.length > 0 && (
        <ul className="mt-6 border-t border-dashed border-bcc-border pt-2 font-serif text-base text-bcc-text-secondary">
          {view.links.map((row) => (
            <li key={row.links.map((link) => link.href).join(" ")} className="py-2.5 leading-6">
              <LinkRow row={row} />
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 max-w-3xl font-serif text-sm italic leading-relaxed text-bcc-text-secondary">
        {INTRODUCTION_BYLINE}
      </p>
    </section>
  );
}

/** "lead, then links": "A", "A and B", "A, B and C". */
function LinkRow({ row }: { row: IntroductionLinkRow }) {
  return (
    <>
      {row.lead}
      {row.links.map((link, i) => (
        <Fragment key={link.href}>
          {i === 0 ? "" : i === row.links.length - 1 ? " and " : ", "}
          <Link
            href={link.href as Route}
            className={`${HIT_AREA_44} text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety`}
          >
            {link.text}
          </Link>
        </Fragment>
      ))}
    </>
  );
}
