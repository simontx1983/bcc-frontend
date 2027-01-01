"use client";

/**
 * The operator's own words and links, in the About tab of their validator
 * page (`PageTabs` decides who has that tab). The operator also gets a way
 * to the forms, and a prompt while there is nothing. Any other signed-in
 * member can report what stands here.
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import type { Route } from "next";
import { useSession } from "next-auth/react";
import { useId, useState } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import type { OperatorAbout } from "@/lib/validators/operator-about";
import {
  OPERATOR_DESCRIPTION_COPY as COPY,
  OPERATOR_DESCRIPTION_HREF,
} from "@/lib/validators/operator-description";
import {
  OPERATOR_LINKS_COPY,
  OPERATOR_LINKS_HREF,
  type ShownOperatorLink,
} from "@/lib/validators/operator-links";

// Code-split: the report window's chunk loads behind the "Report" press.
const ReportMemberModal = dynamic(
  () => import("@/components/profile/ReportMemberModal").then((m) => m.ReportMemberModal),
  { ssr: false },
);

/** A 44px tap area around the line, not a 44px box, so the panel's padding stays even below it. */
const LINK_CLASS = `${HIT_AREA_44} inline-block text-[15px] text-bcc-text underline underline-offset-4`;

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
      {links.map((link, place) => (
        // Two links of their own may have the same name.
        <li key={place} className="min-w-0">
          <a
            href={link.href}
            target="_blank"
            rel={link.rel}
            className="inline-flex min-h-[44px] max-w-full flex-wrap items-center gap-x-2 text-[15px] text-bcc-text"
          >
            <span className="min-w-0 break-words underline underline-offset-4">{link.name}</span>{" "}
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

function Report({ page }: { page: { id: number; name: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Report this page"
        onClick={() => setOpen(true)}
        className={`${HIT_AREA_44} text-[13px] text-bcc-text-secondary underline underline-offset-4`}
      >
        Report
      </button>
      {open && <ReportMemberModal page={page} onClose={() => setOpen(false)} />}
    </>
  );
}

export function OperatorDescription({
  about,
  operates,
  reports,
}: {
  about: OperatorAbout;
  operates: boolean;
  /** The page a visitor can report; null for whoever can't. */
  reports: { id: number; name: string } | null;
}) {
  const headingId = useId();
  const { text, links, empty } = about;

  return (
    <section className="bcc-panel p-5 sm:p-6" aria-labelledby={headingId}>
      <h2 id={headingId} className="bcc-mono text-[11px] uppercase tracking-[0.16em] text-bcc-text-secondary">
        {COPY.heading}
      </h2>
      {empty && (
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-bcc-text-secondary">{COPY.emptyPrompt}</p>
      )}
      {text !== "" && (
        <p className="mt-3 max-w-3xl whitespace-pre-line break-words text-[15px] leading-relaxed text-bcc-text">
          {text}
        </p>
      )}
      {links.length > 0 && <Links links={links} />}
      {!empty && (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-3">
          <p className="text-[13px] italic text-bcc-text-secondary">
            {links.length === 0
              ? COPY.note
              : text === ""
                ? OPERATOR_LINKS_COPY.noteLinksOnly
                : OPERATOR_LINKS_COPY.noteWithText}
          </p>
          {reports !== null && <Report page={reports} />}
        </div>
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
  );
}
