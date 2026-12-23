/**
 * "Home / … / this page" as a visitor reads it, with the same trail as
 * structured data, so the two can't drift apart. Server-rendered.
 */

import type { Route } from "next";
import Link from "next/link";
import { Fragment } from "react";

import { HIT_AREA_44 } from "@/components/feed/hitArea";
import { StructuredData } from "@/components/seo/StructuredData";
import { appOrigin } from "@/lib/app-origin";
import { buildBreadcrumbList } from "@/lib/seo/site-jsonld";

// HIT_AREA_44 widens the tap area of a short name without moving the trail.
const LINK_CLASS = `${HIT_AREA_44} inline-flex min-h-[44px] items-center text-bcc-text-secondary underline underline-offset-4 hover:text-bcc-text-safety`;

export interface Crumb {
  name: string;
  path: string;
}

/** `parents` sit between Home and this page; leave it out for a top page. */
export function PageBreadcrumb({ current, parents = [] }: { current: Crumb; parents?: readonly Crumb[] }) {
  const links: readonly Crumb[] = [{ name: "Home", path: "/" }, ...parents];

  return (
    <>
      <StructuredData graph={buildBreadcrumbList(appOrigin(), [...links, current])} />
      <nav aria-label="Breadcrumb" className="bcc-mono text-[11px] tracking-[0.16em]">
        <ol className="flex flex-wrap items-center gap-2 uppercase">
          {links.map((link) => (
            <Fragment key={link.path}>
              <li>
                <Link className={LINK_CLASS} href={link.path as Route}>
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
