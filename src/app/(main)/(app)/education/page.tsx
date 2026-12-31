/**
 * /education: the guides, in groups, one line each. It points to them and
 * answers nothing itself, so it doesn't compete with them in search. The
 * words are approved copy; the list is lib/education/guides. Server-rendered:
 * every link is in the first HTML.
 */

import Link from "next/link";

import { GuideBreadcrumb } from "@/components/education/GuideBreadcrumb";
import {
  CONTAINER_CLASS,
  LINK_CLASS,
  PAGE_HEADING_CLASS,
  PAGE_HEADING_STYLE,
  PANEL_CLASS,
  PageFrame,
} from "@/components/long-page/frame";
import { EDUCATION_PATH, GUIDE_GROUPS } from "@/lib/education/guides";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

const HEADING = "Crypto guides: wallets and staking in plain English";

export const metadata = staticPageMetadata({
  title: HEADING,
  description:
    "Plain guides to crypto wallets and staking: how to keep your coins safe, what validators do, what you could lose, and what's different from chain to chain.",
  path: EDUCATION_PATH,
  absoluteTitle: true,
});

export default function EducationPage() {
  return (
    <PageFrame kicker={"FLOOR \u00a0//\u00a0 EDUCATION"} label={"FILE INDEX \u00a0//\u00a0 ALL GUIDES"}>
      <div className={`${CONTAINER_CLASS} pt-2`}>
        <GuideBreadcrumb />
        <h1
          className={PAGE_HEADING_CLASS}
          style={PAGE_HEADING_STYLE}
        >
          {HEADING}
        </h1>
        <p className="mt-4 max-w-3xl font-serif text-base leading-relaxed text-bcc-text-secondary">
          A wallet holds the keys to your coins. Staking means putting your coins behind an operator who helps
          run a blockchain, usually to earn rewards. These guides explain how both work, how you get your
          coins back and what can go wrong, so you know before you start.
        </p>

        {GUIDE_GROUPS.map((group, g) => (
          <section key={group.heading} className={PANEL_CLASS} aria-labelledby={`guides-${g}`}>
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
          <Link href="/explore/validators" className={LINK_CLASS}>
            See all validators
          </Link>
        </p>
      </div>
    </PageFrame>
  );
}
