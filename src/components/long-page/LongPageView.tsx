/**
 * One long public explainer page: the heading, the byline when it has one,
 * the text, the questions and the links on. Every word comes from the page's
 * data module; nothing here is a number or a rule. Server-rendered, no
 * hooks, no state: the text and the links are in the HTML.
 *
 * The shell is who-we-are's (the same marketing layout, display heading and
 * question blocks): no new visual language. The questions are plain headings
 * and paragraphs, with no FAQ structured data.
 */

import Link from "next/link";
import type { Route } from "next";

import { StructuredData } from "@/components/seo/StructuredData";
import { appOrigin } from "@/lib/app-origin";
import { longText, type LongBlock, type LongInline, type LongPage } from "@/lib/long-page";
import { buildBreadcrumbList } from "@/lib/seo/site-jsonld";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";
/** A link inside a sentence: no minimum height, so it sits on the line. */
const TEXT_LINK_CLASS = "font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";
const BODY_CLASS = "max-w-3xl text-base leading-relaxed text-bcc-text-secondary";
/** Half of a section's own padding: the space above a dividing line and below it, equally. */
const DIVIDER_GAP = "clamp(28px, 4.5vw, 60px)";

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
      <p className={`mt-4 ${BODY_CLASS}`}>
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
      <table className="mt-4 w-full max-w-3xl border-collapse text-left text-base leading-relaxed text-bcc-text-secondary">
        <thead>
          <tr className="border-b border-bcc-border">
            {block.head.map((cell) => (
              <th key={cell} scope="col" className="py-2 pr-4 align-bottom font-semibold text-bcc-text last:pr-0">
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
              <th scope="row" className="w-[30%] py-3 pr-4 font-semibold text-bcc-text">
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
                <td key={block.head[i + 1]} className="py-3 pr-4 last:pr-0">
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
    <List className={`mt-4 ${block.ordered ? "list-decimal" : "list-disc"} space-y-3 pl-6 ${BODY_CLASS}`}>
      {block.items.map((item, i) => (
        <li key={i}>
          <Inline parts={item} />
        </li>
      ))}
    </List>
  );
}

export function LongPageView({ page }: { page: LongPage }) {
  const { crumb } = page;
  const breadcrumbs = buildBreadcrumbList(appOrigin(), [
    { name: "Home", path: "/" },
    { name: crumb, path: page.path },
  ]);

  return (
    <>
      <StructuredData graph={breadcrumbs} />
      <div className="bcc-ldg-root">
        <div className="bcc-ldg-field" aria-hidden="true">
          <div className="bcc-ldg-field-grid" />
          <div className="bcc-ldg-field-glow bcc-ldg-field-g1" />
          <div className="bcc-ldg-field-glow bcc-ldg-field-g2" />
        </div>

        <div className="bcc-ldg-wrap">
          <article className="bcc-ldg-section" style={{ paddingBottom: DIVIDER_GAP }} aria-labelledby="page-title">
            <nav aria-label="Breadcrumb" className="mb-8 bcc-mono text-[11px] tracking-[0.16em]">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link
                    className="inline-flex min-h-[44px] items-center text-bcc-text-secondary underline underline-offset-4 hover:text-bcc-text-safety"
                    href="/"
                  >
                    Home
                  </Link>
                </li>
                <li aria-hidden="true" className="text-bcc-text-secondary">/</li>
                <li aria-current="page" className="inline-flex min-h-[44px] items-center text-bcc-text">
                  {crumb.toUpperCase()}
                </li>
              </ol>
            </nav>

            <h1 id="page-title" className="bcc-ldg-disp text-4xl text-bcc-text sm:text-6xl">
              <Unbroken text={page.heading} />
            </h1>
            {page.byline !== undefined && (
              <p className="mt-6 max-w-3xl font-serif text-sm italic leading-relaxed text-bcc-text-secondary">
                {page.byline}
              </p>
            )}
            <p className="mt-6 max-w-3xl text-lg leading-relaxed text-bcc-text-secondary">
              <Inline parts={page.intro} />
            </p>
            {page.introMore?.map((paragraph, i) => (
              <p key={i} className="mt-4 max-w-3xl text-lg leading-relaxed text-bcc-text-secondary">
                <Inline parts={paragraph} />
              </p>
            ))}

            {page.sections.map((section) => (
              <section key={section.heading} className="mt-10" aria-labelledby={sectionId(section.heading)}>
                <h2
                  id={sectionId(section.heading)}
                  className="bcc-ldg-disp text-2xl text-bcc-text sm:text-3xl"
                >
                  <Unbroken text={section.heading} />
                </h2>
                {section.blocks.map((block, i) => (
                  <Block key={i} block={block} />
                ))}
              </section>
            ))}
          </article>

          <section
            className="bcc-ldg-section border-t border-dashed border-bcc-border"
            style={{ paddingTop: DIVIDER_GAP, paddingBottom: DIVIDER_GAP }}
            aria-labelledby="page-questions"
          >
            <h2 id="page-questions" className="bcc-ldg-disp text-3xl text-bcc-text sm:text-4xl">
              Questions
            </h2>
            <div className="mt-8 max-w-4xl">
              {page.questions.map((item, i) => (
                <div
                  key={item.question}
                  className="border-t border-dashed border-bcc-border py-6 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <h3 id={`page-q-${i}`} className="bcc-ldg-disp text-2xl text-bcc-text sm:text-3xl">
                    <Unbroken text={item.question} />
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-bcc-text-secondary">
                    {typeof item.answer === "string" ? item.answer : <Inline parts={item.answer} />}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <nav
            className="bcc-ldg-section border-t border-dashed border-bcc-border"
            style={{ paddingTop: DIVIDER_GAP }}
            aria-labelledby="page-next"
          >
            <h2 id="page-next" className="bcc-ldg-disp text-3xl text-bcc-text sm:text-4xl">
              Where to go next
            </h2>
            <ul className="mt-6 flex flex-col">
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
    </>
  );
}

/** A stable id for a section's heading, from its text. */
function sectionId(heading: string): string {
  return `page-${heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}
