/**
 * "Home / Education / <guide>" as a visitor reads it, with the same trail as
 * structured data, so the two can't drift apart. Server-rendered.
 */

import Link from "next/link";
import { Fragment } from "react";

import { StructuredData } from "@/components/seo/StructuredData";
import { appOrigin } from "@/lib/app-origin";
import { EDUCATION_CRUMB, EDUCATION_PATH } from "@/lib/education/guides";
import { buildBreadcrumbList } from "@/lib/seo/site-jsonld";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center text-bcc-text-secondary underline underline-offset-4 hover:text-bcc-text-safety";

/** `guide` is the page under Education; leave it out on /education itself. */
export function GuideBreadcrumb({ guide }: { guide?: { name: string; path: string } }) {
  const home = { name: "Home", path: "/" } as const;
  const education = { name: EDUCATION_CRUMB, path: EDUCATION_PATH } as const;
  const links = guide === undefined ? [home] : [home, education];
  const current = guide ?? education;

  return (
    <>
      <StructuredData graph={buildBreadcrumbList(appOrigin(), [...links, current])} />
      <nav aria-label="Breadcrumb" className="bcc-mono text-[11px] tracking-[0.16em]">
        <ol className="flex flex-wrap items-center gap-2 uppercase">
          {links.map((link) => (
            <Fragment key={link.path}>
              <li>
                <Link className={LINK_CLASS} href={link.path}>
                  {link.name}
                </Link>
              </li>
              <li aria-hidden="true" className="text-bcc-text-secondary">/</li>
            </Fragment>
          ))}
          <li aria-current="page" className="inline-flex min-h-[44px] items-center text-bcc-text">
            {current.name}
          </li>
        </ol>
      </nav>
    </>
  );
}
