import type { Route } from "next";

import { PageBreadcrumb } from "@/components/education/PageBreadcrumb";
import { CopyrightMark } from "@/components/layout/CopyrightMark";
import {
  ANCHOR_CLASS,
  BODY_CLASS,
  CONTAINER_CLASS,
  HEADING_CLASS,
  MEASURE_CLASS,
  PAGE_HEADING_CLASS,
  PAGE_HEADING_STYLE,
  PANEL_CLASS,
  PageFrame,
  TEXT_LINK_CLASS,
} from "@/components/long-page/frame";
import { SectionTabs, type SectionTab } from "@/components/ui/SectionTabs";
import { formatDayInWords } from "@/lib/format";
import { LEGAL, LEGAL_ROUTES } from "@/lib/legal/config";

/**
 * Shared chrome for the legal documents (Terms / Privacy / Cookies), in the
 * same frame as the rest of the site: breadcrumb, title, tabs between the
 * three, one panel per section and the contact line. Content is passed as
 * children (JSX) so each document keeps full control of its structure.
 */

type LegalKey = "terms" | "privacy" | "cookies";

const DOC_LABELS: Record<LegalKey, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  cookies: "Cookie Policy",
};

const TABS: readonly SectionTab[] = [
  { label: "Terms", href: LEGAL_ROUTES.terms as Route },
  { label: "Privacy", href: LEGAL_ROUTES.privacy as Route },
  { label: "Cookies", href: LEGAL_ROUTES.cookies as Route },
];

export function LegalDoc({
  docKey,
  title,
  intro,
  children,
}: {
  docKey: LegalKey;
  title: string;
  /** One-line summary under the title. */
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <PageFrame kicker={"FLOOR  //  LEGAL"}>
      <article>
        <header className={`${CONTAINER_CLASS} pt-2`}>
          <PageBreadcrumb current={{ name: DOC_LABELS[docKey], path: LEGAL_ROUTES[docKey] }} />
          <h1 className={PAGE_HEADING_CLASS} style={PAGE_HEADING_STYLE}>
            {title}
          </h1>
          <p className={`mt-4 ${MEASURE_CLASS} font-serif italic ${BODY_CLASS}`}>{intro}</p>
          <p
            className="bcc-mono mt-4 text-[var(--bcc-text-secondary)]"
            style={{ fontSize: "12px", letterSpacing: "0.14em" }}
          >
            Effective {formatDayInWords(LEGAL.effectiveDate[docKey])} · Operated by {LEGAL.entity}, doing business as {LEGAL.dba}.
          </p>
        </header>

        <SectionTabs label="Legal documents" tabs={TABS} />

        <div className={CONTAINER_CLASS}>
          {children}

          <div className={PANEL_CLASS}>
            <h2 className={HEADING_CLASS}>Questions</h2>
            <p className={`mt-3 ${MEASURE_CLASS} ${BODY_CLASS}`}>
              Contact us at{" "}
              <a href={`mailto:${LEGAL.legalEmail}`} className={TEXT_LINK_CLASS}>
                {LEGAL.legalEmail}
              </a>{" "}
              (legal) or{" "}
              <a href={`mailto:${LEGAL.privacyEmail}`} className={TEXT_LINK_CLASS}>
                {LEGAL.privacyEmail}
              </a>{" "}
              (privacy / data requests).
            </p>
          </div>

          <div className="mt-10 flex justify-center">
            <CopyrightMark size="lg" />
          </div>
        </div>
      </article>
    </PageFrame>
  );
}

/**
 * A numbered legal section: a panel with an anchored h2 and its body. Keep
 * paragraphs as LegalP and lists as LegalUL for consistent spacing.
 */
export function LegalSection({
  n,
  heading,
  children,
}: {
  n: number;
  heading: string;
  children: React.ReactNode;
}) {
  const id = `s${n}`;
  return (
    <section id={id} className={`${PANEL_CLASS} ${ANCHOR_CLASS}`}>
      <h2 className="bcc-stencil text-xl text-bcc-text sm:text-2xl">
        <span className="text-[var(--bcc-accent-text)]">{String(n).padStart(2, "0")}</span> · {heading.toUpperCase()}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function LegalP({ children }: { children: React.ReactNode }) {
  return <p className={`${MEASURE_CLASS} ${BODY_CLASS}`}>{children}</p>;
}

export function LegalUL({ children }: { children: React.ReactNode }) {
  return <ul className={`ml-5 list-disc space-y-2 ${MEASURE_CLASS} ${BODY_CLASS}`}>{children}</ul>;
}
