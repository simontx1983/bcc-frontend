/**
 * ForValidators — the page we send to validator operators we contact cold.
 *
 * ⚠ The reader's reasonable first assumption is that this is phishing, so
 * the structure is the safeguard and "simplifying" it undoes the point:
 *
 *   - NO wallet connection or signing on this page. It links to search and
 *     nothing else. The signature happens later, on the operator's own
 *     validator page, after they've chosen to go there.
 *   - No urgency, counts or "people are waiting". Followers read 0 on an
 *     unclaimed page and nothing surfaces a waiting-message count, so the
 *     copy says what CAN happen, never what has.
 *   - Operator benefits are listed only once they've been seen working. A
 *     promise the product can't keep is what would make this read as a scam,
 *     so add a benefit here in the same change that proves it.
 *   - The exact wallet prompt is printed so it can be compared. It must stay
 *     word for word with `WalletChallenge::PREFIX` in bcc-core.
 *   - No trust score weights (see ReputationSummaryPanel) and nothing about
 *     price (BCC is never about price).
 *
 * F-552: no chain list. Whether a validator can be claimed is the
 * server's answer per page (claim_target.claimable), and support is
 * growing (Solana self-claim, F-550), so a hand-kept list here would go
 * stale. The page says where to look instead.
 */

import Image from "next/image";
import Link from "next/link";

import { LearnMoreAboutClaiming } from "@/components/claim/LearnMoreAboutClaiming";
import { PageBreadcrumb } from "@/components/education/PageBreadcrumb";
import {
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
import { EDUCATION_CRUMB, EDUCATION_PATH } from "@/lib/education/guides";
import { LEGAL } from "@/lib/legal/config";

/** Displayed location. Deliberately not the street address in legal config. */
const LOCATION = "Fort Worth, Texas";

interface Person {
  name: string;
  /** Under /public. Must be stripped of EXIF: phone photos can carry GPS. */
  photo: string;
  /** Public profile an operator can check independently (X, GitHub…). */
  profileUrl?: string;
}

/**
 * A named person is the strongest signal this page has, so every entry must be
 * real. Never add placeholder or invented details.
 */
const PEOPLE: ReadonlyArray<Person> = [
  { name: "Phillip S", photo: "/images/team/phillip-s.jpg" },
];

const SAFETY_POINTS: ReadonlyArray<string> = [
  "We will never ask for your seed phrase or private key. Anyone who does is not us.",
  "Claiming never sends a transaction and never asks for gas or funds. It is one free signature.",
  "The only address is bluecollarcrypto.io. If you're unsure about a link, type the address yourself.",
  "Claiming publicly links your Blue Collar Crypto account to your validator.",
];

const CLAIM_STEPS: ReadonlyArray<{ title: string; body: React.ReactNode }> = [
  { title: "Find your page", body: "Search by your validator's name and open its page." },
  {
    title: "Create your own member account",
    body: "It's free and it's for you as a person. Your validator's page stays separate. Already have an account? Sign in.",
  },
  {
    title: "Connect your wallet",
    body: (
      <>
        Use the account behind your validator: the operator key on Cosmos
        chains, the stash account on Polkadot, the withdraw authority of your
        vote account on Solana. Many operators keep this key offline, so take
        the time you need. If you&rsquo;d rather not use it,{" "}
        <a href="#by-hand" className={TEXT_LINK_CLASS}>our team can link the page by hand</a>.
      </>
    ),
  },
  { title: "Sign the message", body: "We match the signature against your on-chain address. If they match, your account runs the page." },
];

/** The big number over a step. */
const STEP_NUMBER_CLASS = "bcc-stencil text-3xl text-[var(--bcc-accent-text)]";

const BY_HAND_STEPS: ReadonlyArray<React.ReactNode> = [
  "Create a free account with your email address, and confirm the email.",
  <>
    <Link href="/contact" className={TEXT_LINK_CLASS}>Contact us</Link> with your
    handle, a link to your validator&rsquo;s page, and something public that
    shows you run it. The best proof is a short note with your handle on your
    validator&rsquo;s website or Keybase.
  </>,
  "A person on our team checks it. If it’s clear you run the validator, we link the page to your account.",
];

const TIERS = "Risky, Caution, Neutral, Trusted and Elite";

const FAQ: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: "Why do I have a page I didn't ask for?",
    a: "We build a page for validators from public chain data, so people have one place to look them up. Nothing on it comes from you until you claim it.",
  },
  {
    q: "Is my validator's page the same as my account?",
    a: "No. The page is about your validator, and it's there whether you join or not. Your account is you. When you claim, your account runs the page, and the two stay separate.",
  },
  {
    q: "Can I sign up with my validator's wallet?",
    a: "Yes. That creates your member account. It doesn't claim the page: open your validator's page and claim it there.",
  },
  {
    q: "Do I have to claim it?",
    a: "No. Nothing is required of you, and the page stays up, marked unclaimed.",
  },
  {
    q: "Is there a token? Does this cost anything?",
    a: "There is no Blue Collar Crypto token, and claiming and using the page are free. We don't handle funds and we never initiate transactions.",
  },
  {
    q: "How do I know this is really you?",
    a: `Don't take a link's word for it. Type bluecollarcrypto.io yourself, read our terms to see the company behind the site, and email ${LEGAL.legalEmail} if anything looks off. The wallet prompt should match the text on this page exactly.`,
  },
];

export function ForValidators() {
  const lead = `mt-3 ${MEASURE_CLASS} ${BODY_CLASS}`;
  const list = `mt-4 ${MEASURE_CLASS} list-disc space-y-3 pl-6 ${BODY_CLASS}`;
  return (
    <PageFrame kicker={"FLOOR \u00a0//\u00a0 EDUCATION"}>
      <div className={`${CONTAINER_CLASS} pt-2`}>
        <PageBreadcrumb
          current={{ name: "For validators", path: "/for-validators" }}
          parents={[{ name: EDUCATION_CRUMB, path: EDUCATION_PATH }]}
        />

        {/* ── Hero ─────────────────────────────────────────────────── */}
        <h1 className={PAGE_HEADING_CLASS} style={PAGE_HEADING_STYLE}>
          Your validator probably already has a page here.
        </h1>
        <p className={`mt-4 ${MEASURE_CLASS} text-lg leading-relaxed text-bcc-text-secondary`}>
          We build these from public chain data. You don&rsquo;t need to do
          anything. If you want to run yours, claiming is free and takes one
          signature.
        </p>

        {/* Stacked on a phone: side by side, the box was too narrow to read a name in. */}
        <form method="GET" action="/explore/validators" className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row">
          <label htmlFor="for-validators-q" className="sr-only">
            Your validator&rsquo;s name
          </label>
          <input
            id="for-validators-q"
            name="q"
            type="search"
            required
            placeholder="Your validator's name"
            className="min-h-[44px] w-full min-w-0 rounded-bcc-md border border-bcc-border bg-bcc-surface px-4 py-3 text-bcc-text focus:outline-none focus:ring-2 focus:ring-bcc-accent sm:flex-1"
          />
          <button type="submit" className="bcc-btn bcc-btn-primary min-h-[44px]">
            Find your validator
          </button>
        </form>

        {/* ── Safety — deliberately before any pitch ───────────────── */}
        <section className={PANEL_CLASS}>
          <p className={EYEBROW_CLASS}>Before you do anything</p>
          <h2 className={`mt-2 ${HEADING_CLASS}`}>You&rsquo;re right to be careful.</h2>
          <ul className={list}>
            {SAFETY_POINTS.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <div className={`mt-6 ${MEASURE_CLASS} rounded-bcc-lg border border-bcc-border p-4`}>
            <p className="text-bcc-text">This is exactly what your wallet will show:</p>
            <p className="bcc-mono mt-3 break-words text-sm text-bcc-text-secondary">
              Sign this message to verify your wallet on Blue Collar Crypto.
              Nonce: &lt;a random code&gt; [&lt;your chain&gt;]
            </p>
            <p className="mt-3 text-bcc-text-secondary">
              If your wallet asks you to approve anything else, stop and{" "}
              <a href={`mailto:${LEGAL.legalEmail}`} className={TEXT_LINK_CLASS}>tell us</a>.
            </p>
          </div>
        </section>

        {/* ── Who we are ───────────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <h2 className={HEADING_CLASS}>Who we are</h2>
          <p className={lead}>
            Blue Collar Crypto is run by {LEGAL.entity}, based in {LOCATION}. You
            can reach us at{" "}
            <a href={`mailto:${LEGAL.legalEmail}`} className={TEXT_LINK_CLASS}>{LEGAL.legalEmail}</a>.
          </p>
          <div className="mt-6 flex flex-wrap gap-6">
            {PEOPLE.map((person) => (
              <div key={person.name} className="w-[220px] max-w-full">
                <Image
                  src={person.photo}
                  alt={person.name}
                  width={320}
                  height={400}
                  className="h-auto w-full rounded-bcc-md"
                />
                <h3 className={`mt-3 ${SUBHEADING_CLASS}`}>{person.name}</h3>
                <p className={BODY_CLASS}>{LOCATION}</p>
                {person.profileUrl !== undefined && (
                  <a href={person.profileUrl} rel="noopener noreferrer" className={`inline-flex min-h-[44px] items-center ${TEXT_LINK_CLASS}`}>
                    Public profile
                  </a>
                )}
              </div>
            ))}
            <div className="w-[220px] max-w-full">
              <Image
                src="/images/team/bcc-logo.png"
                alt="Blue Collar Crypto logo"
                width={220}
                height={220}
                className="h-auto w-full rounded-bcc-md"
              />
              <h3 className={`mt-3 ${SUBHEADING_CLASS}`}>{LEGAL.brand}</h3>
              <p className={BODY_CLASS}>{LEGAL.entity}</p>
            </div>
          </div>
        </section>

        {/* ── What we do ───────────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <h2 className={HEADING_CLASS}>What we do</h2>
          <p className={lead}>
            We&rsquo;re a place to look up crypto operators and build a public
            track record around the work. It&rsquo;s never about price. We don&rsquo;t show one, and there&rsquo;s nothing here to buy.
          </p>
        </section>

        {/* ── Trust score ──────────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <p className={EYEBROW_CLASS}>What the Trust Score means</p>
          <h2 className={`mt-2 ${HEADING_CLASS}`}>Every page starts at 50.</h2>
          <ul className={list}>
            <li>Scores run from 0 to 100. A 50 isn&rsquo;t an average or a bad rating. Usually it means nobody has weighed in yet. It can also mean that good and bad reviews cancel out.</li>
            <li>It moves with what people on the platform say about you and with on-chain signals, and it can go down as well as up. The tiers are {TIERS}.</li>
            <li>It isn&rsquo;t an uptime rating. Commission appears separately on your page.</li>
            <li>It can&rsquo;t be bought. There&rsquo;s no way to pay for a score, a tier or a badge.</li>
          </ul>
        </section>

        {/* ── How to claim ─────────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <h2 className={HEADING_CLASS}>How to claim your page</h2>
          <ol className="mt-4 grid gap-5 sm:grid-cols-2">
            {CLAIM_STEPS.map((step, i) => (
              <li key={step.title}>
                <p aria-hidden="true" className={STEP_NUMBER_CLASS}>{i + 1}</p>
                <h3 className={SUBHEADING_CLASS}>{step.title}</h3>
                <p className={`mt-1 ${BODY_CLASS}`}>{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-3">
            <LearnMoreAboutClaiming />
          </div>
        </section>

        {/* ── Linked by our team instead. Don't promise a wallet proof later. ── */}
        <section className={PANEL_CLASS}>
          <h2 id="by-hand" className={HEADING_CLASS}>Rather not sign?</h2>
          <p className={lead}>
            Signing a message with your wallet can feel scary, even when
            it&rsquo;s free. You don&rsquo;t know us yet, and trust has to be
            earned. So our team can link the page to your account by hand. No
            wallet connection, no signature, no transaction, no cost.
          </p>

          <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>How it works</h3>
          <ol className="mt-4 grid gap-5 sm:grid-cols-2">
            {BY_HAND_STEPS.map((step, i) => (
              <li key={i}>
                <p aria-hidden="true" className={STEP_NUMBER_CLASS}>{i + 1}</p>
                <p className={`mt-1 ${BODY_CLASS}`}>{step}</p>
              </li>
            ))}
          </ol>

          <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>What you get</h3>
          <ul className={list}>
            <li>Describe your validator in your own words</li>
            <li>Post announcements on your page</li>
            <li>Your page shows &ldquo;Verified by BCC&rdquo;, so people know we checked</li>
          </ul>

          <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>Good to know</h3>
          <ul className={list}>
            <li>This also works if your chain isn&rsquo;t ready for wallet claims yet.</li>
            <li>This is for validator pages. Linking a personal wallet to your profile still takes a signature.</li>
            <li>You don&rsquo;t have to do anything. Your page stays up either way.</li>
          </ul>

          <h3 className={`mt-6 ${SUBHEADING_CLASS}`}>Stay safe</h3>
          <p className={lead}>
            We may say hello, but we will never ask you to sign, pay or share a
            recovery phrase or private key in a DM.
          </p>
        </section>

        {/* ── After you claim ──────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <h2 className={HEADING_CLASS}>After you claim</h2>
          <p className={lead}>
            Your page is marked as claimed, and you can publish announcements on
            it. We only list what works today, and we&rsquo;ll add more here as
            it&rsquo;s ready.
          </p>
        </section>

        {/* ── Chains ───────────────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <h2 className={HEADING_CLASS}>Can my page be claimed?</h2>
          <p className={lead}>
            Your validator&rsquo;s page shows whether it can be claimed today,
            and why not if it can&rsquo;t. If your chain isn&rsquo;t ready, your
            page stays visible, and our team can{" "}
            <a href="#by-hand" className={TEXT_LINK_CLASS}>link it by hand</a>.
          </p>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────────── */}
        <section className={PANEL_CLASS}>
          <h2 className={HEADING_CLASS}>Questions</h2>
          <div className="mt-4">
            {FAQ.map((item) => (
              <div key={item.q} className="border-t border-dashed border-bcc-border py-5 first:border-t-0 first:pt-0 last:pb-0">
                <h3 className={SUBHEADING_CLASS}>{item.q}</h3>
                <p className={`mt-2 ${MEASURE_CLASS} ${BODY_CLASS}`}>{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
