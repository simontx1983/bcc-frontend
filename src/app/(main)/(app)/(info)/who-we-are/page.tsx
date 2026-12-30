import Link from "next/link";

import { HOW_CLAIMING_WORKS_ID } from "@/components/claim/LearnMoreAboutClaiming";
import { WhoRunsWhat } from "@/components/claim/WhoRunsWhat";
import { PageBreadcrumb } from "@/components/education/PageBreadcrumb";
import { FollowUs } from "@/components/layout/FollowUs";
import {
  ANCHOR_CLASS,
  BODY_CLASS,
  CONTAINER_CLASS,
  EYEBROW_CLASS,
  HEADING_CLASS,
  LINK_CLASS,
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
        can claim their pages. Members can research those pages, browse{" "}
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
        The Trust Score is Blue Collar Crypto&apos;s single reputation measure. It comes from what
        members say in reviews, vouches and backs, and from claimed pages and the on-chain history
        of linked wallets. A reaction to a post doesn&rsquo;t raise it by itself. A score is not an
        uptime rating or a guarantee. For example,{" "}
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
    id: "wallet-privacy",
    question: "Are wallet addresses public?",
    answer: (
      <p>
        On their blockchains, yes: anyone can see an address and its activity there. We do not show
        other members the wallet addresses you link, or their balances or holdings. The exception is
        claiming a validator page: it publicly ties your account to that validator, and so to the
        validator&rsquo;s public address and its own stake. Being in a community for NFT holders or
        delegators shows that you hold or stake at least its minimum. We do not custody
        your crypto assets, private keys, or seed phrase. Read our{" "}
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

const LEAD_CLASS = "font-semibold text-bcc-text";

/** A validator's page and a member's account are two separate things. */
function HowClaimingWorks() {
  const text = `mt-2 ${MEASURE_CLASS} ${BODY_CLASS}`;
  return (
    <section className={PANEL_CLASS} aria-labelledby={HOW_CLAIMING_WORKS_ID}>
      <h2 id={HOW_CLAIMING_WORKS_ID} className={HEADING_CLASS}>
        How claiming works
      </h2>
      <p className={`mt-3 ${MEASURE_CLASS} ${BODY_CLASS}`}>
        A member account is a person. A validator page is about a validator, and it can be here
        before anyone claims it. When you claim a page, your account runs it. The page and your
        account stay two separate things.
      </p>

      <WhoRunsWhat />

      <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>Validators</h3>
      <ul className={`${text} list-disc space-y-2 pl-6`}>
        <li>
          <strong className={LEAD_CLASS}>What you need first:</strong> a member account of your own.
          You can sign up with your validator&rsquo;s wallet. That creates your account, but it
          doesn&rsquo;t claim the page.
        </li>
        <li>
          <strong className={LEAD_CLASS}>Who can claim:</strong> the person who holds the
          validator&rsquo;s key. You prove it on the validator&rsquo;s page by signing one free
          message with that wallet. If you&rsquo;d rather not sign,{" "}
          <Link className={TEXT_LINK_CLASS} href="/for-validators#by-hand">
            our team can link the page by hand
          </Link>
          .
        </li>
        <li>
          <strong className={LEAD_CLASS}>What you get:</strong> you can describe the validator in
          your own words and post announcements. On some chains you can also open a private group for
          the people who stake with you.
        </li>
        <li>
          <strong className={LEAD_CLASS}>Several validators?</strong> You see all your pages in one
          place, under{" "}
          <Link className={TEXT_LINK_CLASS} href="/me/validator-pages">
            Your validator pages
          </Link>
          . Write your description once, and it shows on every page you run. Announcements are
          posted page by page.
        </li>
        <li>
          Proving it with a wallet doesn&rsquo;t work on every chain yet. On the others, our team can{" "}
          <Link className={TEXT_LINK_CLASS} href="/for-validators#by-hand">
            link the page by hand
          </Link>
          . The{" "}
          <Link className={TEXT_LINK_CLASS} href="/for-validators">
            validator guide
          </Link>{" "}
          shows each step.
        </li>
      </ul>

      <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>NFT collections</h3>
      <p className={text}>
        Owning an NFT lets you join that collection&rsquo;s community. That isn&rsquo;t a claim, and
        it doesn&rsquo;t make you the owner of a page. Claiming a collection&rsquo;s page is for its
        creator, and it isn&rsquo;t open yet.
      </p>

      <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>Projects</h3>
      <p className={text}>Project pages are for research. They can&rsquo;t be claimed.</p>
    </section>
  );
}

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

        <HowClaimingWorks />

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

        <p className="mt-6">
          <Link className={LINK_CLASS} href="/contact">
            Contact us
          </Link>
        </p>

        <FollowUs />
      </div>
    </PageFrame>
  );
}
