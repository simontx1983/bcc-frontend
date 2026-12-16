/**
 * /education: the guides, in groups, one line each. It points to them and
 * answers nothing itself, so it doesn't compete with them in search. The
 * words are approved copy; the list is lib/education/guides. Server-rendered:
 * every link is in the first HTML.
 */

import Link from "next/link";

import { GuideBreadcrumb } from "@/components/education/GuideBreadcrumb";
import { RouteRail } from "@/components/layout/RouteRail";
import { EDUCATION_PATH, GUIDE_GROUPS } from "@/lib/education/guides";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

const HEADING = "Crypto staking guides: start here, then pick your chain";

export const metadata = staticPageMetadata({
  title: HEADING,
  description:
    "Plain guides to crypto staking: what validators do, how you get your coins back, what you could lose, and what's different from one chain to the next.",
  path: EDUCATION_PATH,
  absoluteTitle: true,
});

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety";

export default function EducationPage() {
  return (
    <div className="bcc-page-wide pb-16">
      <RouteRail kicker={"FLOOR  //  EDUCATION"} label={"FILE INDEX  //  ALL GUIDES"} />
      <div className="mx-auto max-w-[1560px] px-4 pt-2 sm:px-7">
        <GuideBreadcrumb />
        <h1
          className="bcc-stencil mt-2 leading-[0.95] text-bcc-text"
          style={{ fontSize: "clamp(2rem, 4.5vw, 3.25rem)" }}
        >
          {HEADING}
        </h1>
        <p className="mt-4 max-w-3xl font-serif text-base leading-relaxed text-bcc-text-secondary">
          Staking means putting your coins behind an operator who helps run a blockchain, usually to earn
          rewards. These guides explain how it works, how you get your coins back and what can go wrong, so
          you know before you start.
        </p>

        {GUIDE_GROUPS.map((group, g) => (
          <section key={group.heading} className="bcc-panel mt-6 p-5 sm:p-6" aria-labelledby={`guides-${g}`}>
            <h2 id={`guides-${g}`} className="bcc-stencil text-2xl text-bcc-text">
              {group.heading}
            </h2>
            <ul className="mt-2 flex flex-col gap-3">
              {group.guides.map((guide) => (
                <li key={guide.href}>
                  <Link href={guide.href} className={LINK_CLASS}>
                    {guide.name}
                  </Link>
                  <p className="font-serif text-sm leading-relaxed text-bcc-text-secondary">{guide.line}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <p className="mt-8 font-serif text-base text-bcc-text-secondary">
          Ready to compare?{" "}
          <Link href="/explore" className={LINK_CLASS}>
            See all validators
          </Link>
        </p>
      </div>
    </div>
  );
}
