import Link from "next/link";

import { StructuredData } from "@/components/seo/StructuredData";
import { appOrigin } from "@/lib/app-origin";
import { LEGAL, LEGAL_ROUTES } from "@/lib/legal/config";
import { buildBreadcrumbList } from "@/lib/seo/site-jsonld";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

const TITLE = "Who We Are";
const DESCRIPTION =
  "Learn who Blue Collar Crypto serves, what we're building, how reputation works, and where to explore validators, projects, NFT collections, and communities.";

export const metadata = staticPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/who-we-are",
});

const QUESTIONS = [
  {
    id: "who-runs-blue-collar-crypto",
    question: "Who runs Blue Collar Crypto?",
    answer: (
      <p>
        Blue Collar Crypto is operated by {LEGAL.entity}, doing business as {LEGAL.brand}. Our{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href={LEGAL_ROUTES.terms}>
          Terms
        </Link>{" "}
        explain who operates the service and how it works.
      </p>
    ),
  },
  {
    id: "who-is-blue-collar-crypto-for",
    question: "Who is Blue Collar Crypto for?",
    answer: (
      <p>
        It is for people who run crypto infrastructure and the members who rely on it.{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/for-validators">
          Validator operators
        </Link>{" "}
        and{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore/creators">
          NFT collection creators
        </Link>{" "}
        can claim eligible pages. Members can research those pages, browse{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore/projects">
          projects
        </Link>
        , and join{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/communities">
          communities
        </Link>
        .
      </p>
    ),
  },
  {
    id: "what-can-i-explore",
    question: "What can I explore on the platform?",
    answer: (
      <p>
        Start with{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore">
          validators
        </Link>
        , then browse{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore/projects">
          crypto projects
        </Link>{" "}
        and{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore/creators">
          NFT collections
        </Link>
        . You can also find chain and topic groups in{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/communities">
          Communities
        </Link>
        .
      </p>
    ),
  },
  {
    id: "how-reputation-works",
    question: "How does reputation work?",
    answer: (
      <p>
        The Trust Score is Blue Collar Crypto&apos;s single reputation measure. It reflects member-backed
        attestations and supported on-chain and contribution evidence; social reactions are separate
        from trust. A score is not an uptime rating or a guarantee. For example,{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore">
          validator pages
        </Link>{" "}
        show commission separately.
      </p>
    ),
  },
  {
    id: "prices-and-paid-placement",
    question: "Can I buy a higher score, or use BCC to track prices?",
    answer: (
      <p>
        No. Trust Scores, tiers, badges, and verification cannot be bought. The platform is not an
        exchange, price tracker, or portfolio tool; it does not display token prices or manage funds.
      </p>
    ),
  },
  {
    id: "sponsored-placements",
    question: "Can I pay for more exposure?",
    answer: (
      <p>
        We may offer clearly labeled sponsored placements that give advertisers more exposure.
        Payment cannot change a page&rsquo;s Trust Score, tier, badge, verification status, or
        organic ranking; those remain independent of payment. If future sponsored placements use
        targeting or tracking, we&rsquo;ll explain the data use and available controls in our{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href={LEGAL_ROUTES.privacy}>
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href={LEGAL_ROUTES.cookies}>
          Cookie Policy
        </Link>{" "}
        before they launch.
      </p>
    ),
  },
  {
    id: "claimable-pages",
    question: "Which pages can be claimed?",
    answer: (
      <p>
        Eligible validator pages can be claimed by their operators. Eligible NFT collection pages
        can be claimed when the connected wallet is verified as the collection owner or creator;
        holding an NFT alone does not qualify. Project pages are for research and are not claimable.
        The page itself shows whether claiming is available; see the{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/for-validators">
          validator guide
        </Link>{" "}
        or browse{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/explore/creators">
          NFT collections
        </Link>
        .
      </p>
    ),
  },
  {
    id: "wallet-privacy",
    question: "Are wallet addresses public?",
    answer: (
      <p>
        Yes. Wallet addresses and associated activity are public on their blockchains. When you link
        a wallet, Blue Collar Crypto may associate that public data with your profile. We do not
        custody your crypto assets, private keys, or seed phrase. Read our{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href={LEGAL_ROUTES.privacy}>
          Privacy Policy
        </Link>{" "}
        for details about linked wallet data.
      </p>
    ),
  },
  {
    id: "what-are-halls",
    question: "What are Halls?",
    answer: (
      <p>
        Halls are open communities organized around a blockchain or a shared subject. Find them,
        alongside member-created and other communities, in{" "}
        <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/communities">
          Communities
        </Link>
        .
      </p>
    ),
  },
] as const;

export default function WhoWeArePage() {
  const breadcrumbs = buildBreadcrumbList(appOrigin(), [
    { name: "Home", path: "/" },
    { name: TITLE, path: "/who-we-are" },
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
          <section className="bcc-ldg-section" aria-labelledby="who-we-are-title">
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
                <li aria-hidden="true" className="text-bcc-text-muted">/</li>
                <li aria-current="page" className="inline-flex min-h-[44px] items-center text-bcc-text">
                  WHO WE ARE
                </li>
              </ol>
            </nav>

            <p className="bcc-ldg-eyebrow">About Blue Collar Crypto</p>
            <h1 id="who-we-are-title" className="bcc-ldg-disp text-5xl text-bcc-text sm:text-7xl">
              Who We Are
            </h1>
            <p className="mt-6 max-w-3xl text-lg leading-relaxed text-bcc-text-secondary">
              Blue Collar Crypto is a community and reputation platform for the people who operate
              crypto infrastructure and the{" "}
              <Link className="font-semibold text-bcc-text underline underline-offset-4 hover:text-bcc-text-safety" href="/members">
                members
              </Link>{" "}
              who rely on them.
            </p>
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-bcc-text-secondary">
              We are building an operator intelligence network: a place to research public pages,
              understand community context, and connect around chains and subjects. It is built around
              the work, not the price.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="bcc-ldg-btn bcc-ldg-btn-primary" href="/explore">
                Explore validators
              </Link>
              <Link className="bcc-ldg-btn bcc-ldg-btn-ghost" href="/communities">
                Explore communities
              </Link>
            </div>
          </section>

          <section
            id="questions"
            className="bcc-ldg-section border-t border-dashed border-bcc-border"
            style={{ paddingTop: 0 }}
            aria-labelledby="questions-title"
          >
            <p className="bcc-ldg-eyebrow">Questions and answers</p>
            <h2 id="questions-title" className="bcc-ldg-disp text-4xl text-bcc-text sm:text-5xl">
              About the platform
            </h2>
            <div className="mt-8 max-w-4xl">
              {QUESTIONS.map((item) => (
                <article
                  key={item.id}
                  aria-labelledby={item.id}
                  className="border-t border-dashed border-bcc-border py-6 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <h3 id={item.id} className="bcc-ldg-disp text-2xl text-bcc-text sm:text-3xl">
                    {item.question}
                  </h3>
                  <div className="mt-3 text-base leading-relaxed text-bcc-text-secondary">
                    {item.answer}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
