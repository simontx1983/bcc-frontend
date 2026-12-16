/**
 * One long public explainer page: the heading, the byline when it has one,
 * the text, the questions and the links on. Every word comes from the page's
 * data module; nothing here is a number or a rule. Server-rendered, no
 * hooks, no state: the text and the links are in the HTML.
 *
 * It sits in the site's normal frame and uses the same top strip, heading and
 * panels as the other pages, so a reader never seems to have left the site.
 * Its edges are Explore's edges; only the running text stops at a readable
 * line length on a very wide screen.
 * The questions are plain headings and paragraphs, with no FAQ structured
 * data.
 */

import Link from "next/link";
import type { Route } from "next";

import { GuideBreadcrumb } from "@/components/education/GuideBreadcrumb";
import { RouteRail } from "@/components/layout/RouteRail";
import { longText, type LongBlock, type LongInline, type LongPage } from "@/lib/long-page";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";
/** A link inside a sentence: no minimum height, so it sits on the line. */
const TEXT_LINK_CLASS = "font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";
const BODY_CLASS = "text-base leading-relaxed text-bcc-text-secondary";
const PANEL_CLASS = "bcc-panel mt-6 p-5 max-[359px]:p-4 sm:p-6";
/** Keeps a line of text readable when the panel is much wider than it. */
const MEASURE_CLASS = "max-w-3xl";
/** A linked-to heading stops below the fixed header, not under it. */
const ANCHOR_CLASS = "scroll-mt-[calc(var(--bcc-header-h)+1rem)]";
const HEADING_CLASS = `${ANCHOR_CLASS} bcc-stencil text-2xl text-bcc-text sm:text-3xl`;

function Inline({ parts }: { parts: readonly LongInline[] }) {
  return (
    <>
      {parts.map((part, i) => {
        if (typeof part === "string") return <span key={i}>{part}</span>;
        if ("strong" in part) {
          return (
            <strong key={i} className="font-semibold text-bcc-text">
              {part.strong}
            </strong>
          );
        }
        if ("em" in part) return <em key={i}>{part.em}</em>;
        return (
          <Link key={i} href={part.href as Route} className={TEXT_LINK_CLASS}>
            {part.label}
          </Link>
        );
      })}
    </>
  );
}

/** A heading's words, with a hyphenated one such as "21-day" kept on one line. The text is unchanged. */
function Unbroken({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\S+-\S+)/).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="whitespace-nowrap">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

function Block({ block }: { block: LongBlock }) {
  if (block.kind === "p") {
    return (
      <p className={`mt-4 ${MEASURE_CLASS} ${BODY_CLASS}`}>
        <Inline parts={block.text} />
      </p>
    );
  }
  if (block.kind === "link") {
    return (
      <p className="mt-2">
        <Link href={block.href as Route} className={LINK_CLASS}>
          {block.label}
        </Link>
      </p>
    );
  }
  if (block.kind === "table") {
    return (
      // Smaller on the narrowest phones, so three columns fit without sideways scrolling.
      <table className="mt-4 w-full max-w-3xl border-collapse text-left text-base leading-relaxed text-bcc-text-secondary max-[359px]:text-sm">
        <thead>
          <tr className="border-b border-bcc-border">
            {block.head.map((cell) => (
              <th key={cell} scope="col" className="py-2 pr-4 align-bottom font-semibold text-bcc-text last:pr-0 max-[359px]:pr-2">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map(([name, ...cells]) => (
            <tr
              key={longText(name)}
              className="border-b border-dashed border-bcc-border align-top"
            >
              <th scope="row" className="w-[30%] py-3 pr-4 font-semibold text-bcc-text max-[359px]:pr-2">
                {typeof name === "string" ? (
                  name
                ) : !("label" in name) ? (
                  <Inline parts={name} />
                ) : (
                  <Link
                    href={name.href as Route}
                    className="inline-block min-h-[44px] underline underline-offset-4 hover:text-bcc-text-safety"
                  >
                    {name.label}
                  </Link>
                )}
              </th>
              {cells.map((cell, i) => (
                <td key={block.head[i + 1]} className="py-3 pr-4 last:pr-0 max-[359px]:pr-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  const List = block.ordered ? "ol" : "ul";
  return (
    <List className={`mt-4 ${MEASURE_CLASS} ${block.ordered ? "list-decimal" : "list-disc"} space-y-3 pl-6 ${BODY_CLASS}`}>
      {block.items.map((item, i) => (
        <li key={i}>
          <Inline parts={item} />
        </li>
      ))}
    </List>
  );
}

export function LongPageView({ page }: { page: LongPage }) {
  return (
    <div className="bcc-page-wide pb-16">
      {/* No words on the right: a guide has no file index to name. */}
      <RouteRail kicker={"FLOOR \u00a0//\u00a0 EDUCATION"} label="" />
      <div className="mx-auto max-w-[1560px] break-words px-4 pt-2 sm:px-7">
        <GuideBreadcrumb guide={{ name: page.crumb, path: page.path }} />

        <article aria-labelledby="page-title">
          <h1
            id="page-title"
            className="bcc-stencil mt-2 leading-[0.95] text-bcc-text"
            style={{ fontSize: "clamp(2rem, 4.5vw, 3.25rem)" }}
          >
            <Unbroken text={page.heading} />
          </h1>
          {page.byline !== undefined && (
            <p className="mt-4 max-w-3xl font-serif text-sm italic leading-relaxed text-bcc-text-secondary">{page.byline}</p>
          )}
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-bcc-text-secondary">
            <Inline parts={page.intro} />
          </p>
          {page.introMore?.map((paragraph, i) => (
            <p key={i} className="mt-4 max-w-3xl text-lg leading-relaxed text-bcc-text-secondary">
              <Inline parts={paragraph} />
            </p>
          ))}

          {page.sections.map((section) => (
            <section key={section.heading} className={PANEL_CLASS} aria-labelledby={sectionId(section.heading)}>
              <h2 id={sectionId(section.heading)} className={HEADING_CLASS}>
                <Unbroken text={section.heading} />
              </h2>
              {section.blocks.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </section>
          ))}
        </article>

        <section className={PANEL_CLASS} aria-labelledby="page-questions">
          <h2 id="page-questions" className={HEADING_CLASS}>
            Questions
          </h2>
          <div className="mt-4">
            {page.questions.map((item, i) => (
              <div
                key={item.question}
                className="border-t border-dashed border-bcc-border py-5 first:border-t-0 first:pt-0 last:pb-0"
              >
                <h3 id={`page-q-${i}`} className={`${ANCHOR_CLASS} bcc-stencil text-xl text-bcc-text sm:text-2xl`}>
                  <Unbroken text={item.question} />
                </h3>
                <p className={`mt-2 ${MEASURE_CLASS} ${BODY_CLASS}`}>
                  {typeof item.answer === "string" ? item.answer : <Inline parts={item.answer} />}
                </p>
              </div>
            ))}
          </div>
        </section>

        <nav className={PANEL_CLASS} aria-labelledby="page-next">
          <h2 id="page-next" className={HEADING_CLASS}>
            Where to go next
          </h2>
          <ul className="mt-4 flex flex-col">
            {page.next.map((link) => (
              <li key={link.href}>
                <Link href={link.href as Route} className={LINK_CLASS}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

/** A stable id for a section's heading, from its text. */
function sectionId(heading: string): string {
  return `page-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}
