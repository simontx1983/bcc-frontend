"use client";

/**
 * The operator's own words and links on their validator page, above the tabs.
 * Visitors see it only when there are any. The operator also gets a way to
 * the forms, and a prompt while there is nothing: the card does not say who operates a
 * page, so that comes from the member's own claims (the nav's query). Only an
 * owner row counts: a team helper does not operate the page.
 */

import Link from "next/link";
import type { Route } from "next";
import { useSession } from "next-auth/react";
import { useId, useState } from "react";

import { DETAIL_CONTAINER } from "@/components/detail/DetailLayout";
import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { ownerRows } from "@/components/operator/owner-rows";
import { useMyValidatorClaims } from "@/hooks/useValidatorTeamsEntry";
import type { Card } from "@/lib/api/types";
import {
  needsFolding,
  OPERATOR_DESCRIPTION_COPY as COPY,
  OPERATOR_DESCRIPTION_HREF,
  readOperatorText,
} from "@/lib/validators/operator-description";
import {
  OPERATOR_LINKS_COPY,
  OPERATOR_LINKS_HREF,
  shownOperatorLinks,
  type ShownOperatorLink,
} from "@/lib/validators/operator-links";

/** A 44px tap area around the line, not a 44px box, so the panel's padding stays even below it. */
const LINK_CLASS = `${HIT_AREA_44} inline-block text-[15px] text-bcc-text underline underline-offset-4`;

export function OperatorDescription({ card, viewerAuthed }: { card: Card; viewerAuthed: boolean }) {
  if (card.card_kind !== "validator" || card.is_claimed !== true) return null;
  const text = readOperatorText(card.operator_profile?.bio);
  const links = shownOperatorLinks(card.operator_profile);
  // Only a signed-in viewer can be the operator, so only they are asked about.
  return viewerAuthed ? (
    <ForMember pageId={card.id} text={text} links={links} />
  ) : (
    <Block text={text} links={links} operates={false} />
  );
}

interface Shown {
  text: string;
  links: ShownOperatorLink[];
}

function ForMember({ pageId, ...shown }: Shown & { pageId: number }) {
  const claims = useMyValidatorClaims(true);
  const operates = ownerRows(claims.data?.items ?? []).some((row) => row.page_id === pageId);
  return <Block {...shown} operates={operates} />;
}

/** For the operator only: which of their accounts this page belongs to. */
function RunBy() {
  const handle = useSession().data?.user?.handle;
  return (
    <p className="mt-3 break-words text-[15px] text-bcc-text-secondary">
      Your member account
      {handle !== undefined && (
        <>
          {" "}
          <strong className="font-semibold text-bcc-text">@{handle}</strong>
        </>
      )}{" "}
      runs this page.
    </p>
  );
}

function Links({ links }: { links: ShownOperatorLink[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5">
      {links.map((link) => (
        <li key={link.name} className="min-w-0">
          <a
            href={link.href}
            target="_blank"
            rel={link.rel}
            className="inline-flex min-h-[44px] max-w-full flex-wrap items-center gap-x-2 text-[15px] text-bcc-text"
          >
            <span className="underline underline-offset-4">{link.name}</span>{" "}
            {link.site !== null && (
              // Never cut off: the end of a long name is the part that says whose it is.
              <span className="min-w-0 break-all text-[13px] text-bcc-text-secondary">{link.site}</span>
            )}{" "}
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Block({ text, links, operates }: Shown & { operates: boolean }) {
  const [open, setOpen] = useState(false);
  const textId = useId();
  const headingId = useId();

  const empty = text === "" && links.length === 0;
  if (empty && !operates) return null;

  const folds = needsFolding(text);

  return (
    <div className={`${DETAIL_CONTAINER} mt-6`}>
      <section className="bcc-panel p-5 sm:p-6" aria-labelledby={headingId}>
        <h2 id={headingId} className="bcc-mono text-[11px] uppercase tracking-[0.16em] text-bcc-text-secondary">
          {COPY.heading}
        </h2>
        {empty && (
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-bcc-text-secondary">{COPY.emptyPrompt}</p>
        )}
        {text !== "" && (
          <>
            <p
              id={textId}
              className={`mt-3 max-w-3xl whitespace-pre-line break-words text-[15px] leading-relaxed text-bcc-text${
                folds && !open ? " line-clamp-6 sm:line-clamp-none" : ""
              }`}
            >
              {text}
            </p>
            {folds && (
              <button
                type="button"
                className={`${LINK_CLASS} mt-3 sm:hidden`}
                aria-expanded={open}
                aria-controls={textId}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? COPY.showLess : COPY.showAll}
              </button>
            )}
          </>
        )}
        {links.length > 0 && <Links links={links} />}
        {!empty && (
          <p className="mt-3 text-[13px] italic text-bcc-text-secondary">
            {links.length === 0
              ? COPY.note
              : text === ""
                ? OPERATOR_LINKS_COPY.noteLinksOnly
                : OPERATOR_LINKS_COPY.noteWithText}
          </p>
        )}
        {operates && (
          <>
            <RunBy />
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-5">
              <Link href={OPERATOR_DESCRIPTION_HREF as Route} className={LINK_CLASS}>
                {text === "" ? COPY.add : COPY.edit}
              </Link>
              <Link href={OPERATOR_LINKS_HREF as Route} className={LINK_CLASS}>
                {links.length === 0 ? OPERATOR_LINKS_COPY.add : OPERATOR_LINKS_COPY.edit}
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
