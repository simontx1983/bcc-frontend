import Link from "next/link";

import { PageBreadcrumb } from "@/components/education/PageBreadcrumb";
import {
  ANCHOR_CLASS,
  BODY_CLASS,
  CONTAINER_CLASS,
  EYEBROW_CLASS,
  HEADING_CLASS,
  MEASURE_CLASS,
  PAGE_HEADING_CLASS,
  PAGE_HEADING_STYLE,
  PANEL_CLASS,
  PageFrame,
  SUBHEADING_CLASS,
  TEXT_LINK_CLASS,
} from "@/components/long-page/frame";
import { LEGAL, LEGAL_ROUTES } from "@/lib/legal/config";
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
        <Link className={TEXT_LINK_CLASS} href={LEGAL_ROUTES.terms}>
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
        <Link className={TEXT_LINK_CLASS} href="/for-validators">
          Validator operators
        </Link>{" "}
        and{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore/creators">
          NFT collection creators
        </Link>{" "}
        can claim eligible pages. Members can research those pages, browse{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore/projects">
          projects
        </Link>
        , and join{" "}
        <Link className={TEXT_LINK_CLASS} href="/communities">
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
        <Link className={TEXT_LINK_CLASS} href="/explore/validators">
          validators
        </Link>
        , then browse{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore/projects">
          crypto projects
        </Link>{" "}
        and{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore/creators">
          NFT collections
        </Link>
        . You can also find chain groups in{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore">
          Chain Halls
        </Link>{" "}
        and groups members started in{" "}
        <Link className={TEXT_LINK_CLASS} href="/communities">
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
        <Link className={TEXT_LINK_CLASS} href="/explore/validators">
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
        <Link className={TEXT_LINK_CLASS} href={LEGAL_ROUTES.privacy}>
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link className={TEXT_LINK_CLASS} href={LEGAL_ROUTES.cookies}>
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
        <Link className={TEXT_LINK_CLASS} href="/for-validators">
          validator guide
        </Link>{" "}
        or browse{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore/creators">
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
        <Link className={TEXT_LINK_CLASS} href={LEGAL_ROUTES.privacy}>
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
        Halls are open communities organized around a blockchain or a shared subject. Find them
        in Explore, under{" "}
        <Link className={TEXT_LINK_CLASS} href="/explore">
          Chain Halls
        </Link>
        .
      </p>
    ),
  },
] as const;

export default function WhoWeArePage() {
  return (
    <PageFrame kicker={"FLOOR \u00a0//\u00a0 WHO WE ARE"}>
      <div className={`${CONTAINER_CLASS} pt-2`}>
        <PageBreadcrumb current={{ name: TITLE, path: "/who-we-are" }} />

        <p className={`mt-2 ${EYEBROW_CLASS}`}>About Blue Collar Crypto</p>
        <h1 id="who-we-are-title" className={PAGE_HEADING_CLASS} style={PAGE_HEADING_STYLE}>
          {TITLE}
        </h1>
        <p className={`mt-4 ${MEASURE_CLASS} text-lg leading-relaxed text-bcc-text-secondary`}>
          Blue Collar Crypto is a community and reputation platform for the people who operate
          crypto infrastructure and the{" "}
          <Link className={TEXT_LINK_CLASS} href="/members">
            members
          </Link>{" "}
          who rely on them.
        </p>
        <p className={`mt-4 ${MEASURE_CLASS} ${BODY_CLASS}`}>
          We are building an operator intelligence network: a place to research public pages,
          understand community context, and connect around chains and subjects. It is built around
          the work, not the price.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="bcc-btn bcc-btn-primary min-h-[44px]" href="/explore/validators">
            Explore validators
          </Link>
          <Link className="bcc-btn bcc-btn-outline min-h-[44px] text-bcc-text" href="/communities">
            Explore communities
          </Link>
        </div>

        <section id="questions" className={`${PANEL_CLASS} ${ANCHOR_CLASS}`} aria-labelledby="questions-title">
          <p className={EYEBROW_CLASS}>Questions and answers</p>
          <h2 id="questions-title" className={`mt-2 ${HEADING_CLASS}`}>
            About the platform
          </h2>
          <div className="mt-4">
            {QUESTIONS.map((item) => (
              <article
                key={item.id}
                aria-labelledby={item.id}
                className="border-t border-dashed border-bcc-border py-5 first:border-t-0 first:pt-0 last:pb-0"
              >
                <h3 id={item.id} className={SUBHEADING_CLASS}>
                  {item.question}
                </h3>
                <div className={`mt-2 ${MEASURE_CLASS} ${BODY_CLASS}`}>{item.answer}</div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
