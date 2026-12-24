import Link from "next/link";

import { PageBreadcrumb } from "@/components/education/PageBreadcrumb";
import { FollowUs } from "@/components/layout/FollowUs";
import {
  BODY_CLASS,
  CONTAINER_CLASS,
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
import { LEGAL } from "@/lib/legal/config";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

const TITLE = "Contact Blue Collar Crypto";

// The title names the site itself, so the root template adds no second brand.
export const metadata = staticPageMetadata({
  title: TITLE,
  description: "How to reach Blue Collar Crypto, and what our link checker does.",
  path: "/contact",
  absoluteTitle: true,
});

/** What a website owner adds to robots.txt to stop the link checker. */
const ROBOTS_LINES = "User-agent: BlueCollarLabs-LinkCheck\nDisallow: /";

const TEXT_CLASS = `${MEASURE_CLASS} ${BODY_CLASS}`;

const TOPICS: ReadonlyArray<{ title: string; body: React.ReactNode }> = [
  {
    title: "Link your validator page by hand",
    body: (
      <>
        Send us your handle, a link to your validator&rsquo;s page, and something public that shows
        you run it.{" "}
        <Link href="/for-validators#by-hand" className={TEXT_LINK_CLASS}>See how it works</Link>
      </>
    ),
  },
  {
    title: "Something is wrong on a page",
    body: (
      <>
        Send us a link to the page, what&rsquo;s wrong, and where we can check the right
        information.
      </>
    ),
  },
  {
    title: "Trouble signing in",
    body: (
      <>
        Forgot your password?{" "}
        <Link href="/forgot-password" className={TEXT_LINK_CLASS}>Reset it here</Link>. Still stuck?
        Write to us from the email address on your account. Never send us your password.
      </>
    ),
  },
  {
    title: "A post or a member",
    body: (
      <>
        Sign in, then use Report on the post or on the member&rsquo;s profile, so our team sees
        exactly what you mean. Can&rsquo;t use Report? Write to us with a link.
      </>
    ),
  },
  {
    title: "Your data or your account",
    body: (
      <>
        You can delete your account in Settings → Account. For any other privacy question, write to
        us.
      </>
    ),
  },
  {
    title: "A security problem",
    body: (
      <>
        Please tell us by email before you share it anywhere else. Say what you found and how we can
        see it for ourselves.
      </>
    ),
  },
];

export default function ContactPage() {
  return (
    <PageFrame kicker={"FLOOR \u00a0//\u00a0 CONTACT"}>
      <div className={`${CONTAINER_CLASS} pt-2`}>
        <PageBreadcrumb current={{ name: "Contact", path: "/contact" }} />

        <h1 className={PAGE_HEADING_CLASS} style={PAGE_HEADING_STYLE}>
          {TITLE}
        </h1>
        <p className={`mt-4 ${TEXT_CLASS}`}>
          Questions, corrections or a problem with the site? Write to us at{" "}
          <a href={`mailto:${LEGAL.privacyEmail}`} className={TEXT_LINK_CLASS}>{LEGAL.privacyEmail}</a>.
          {" "}We never ask for your recovery phrase or private keys.
        </p>
        <p className="mt-2">
          <Link className={LINK_CLASS} href="/who-we-are">
            Who we are
          </Link>
        </p>

        <section className={PANEL_CLASS} aria-labelledby="topics">
          <h2 id="topics" className={HEADING_CLASS}>
            What can we help with?
          </h2>
          <div className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {TOPICS.map((topic) => (
              <div key={topic.title}>
                <h3 className={SUBHEADING_CLASS}>{topic.title}</h3>
                <p className={`mt-1 ${BODY_CLASS}`}>{topic.body}</p>
              </div>
            ))}
          </div>
        </section>

        <FollowUs />

        <section className={PANEL_CLASS} aria-labelledby="link-checker">
          <h2 id="link-checker" className={HEADING_CLASS}>
            Our link checker
          </h2>
          <p className={`mt-3 ${TEXT_CLASS}`}>
            We sometimes check whether links on public web pages still work. Our checker calls itself
            BlueCollarLabs-LinkCheck. It reads a small number of public pages, slowly, and follows
            robots.txt. It does not sign in or fill in forms.
          </p>
          <p className={`mt-3 ${TEXT_CLASS}`}>To stop it, add this to your robots.txt:</p>
          {/* Sized so the longer line fits a 320px phone; if the text is
              enlarged it wraps, so there is nothing to scroll sideways. */}
          <pre
            className={`bcc-mono mt-3 ${MEASURE_CLASS} whitespace-pre-wrap rounded-bcc-md border border-bcc-border bg-bcc-input-bg p-3 leading-relaxed tracking-normal text-bcc-text max-[359px]:-mx-2 max-[359px]:px-2 max-[359px]:text-[11px] sm:p-4 sm:text-sm`}
          >
            <code>{ROBOTS_LINES}</code>
          </pre>
          <p className={`mt-3 ${TEXT_CLASS}`}>Or write to us and we will stop visiting your website.</p>
        </section>
      </div>
    </PageFrame>
  );
}
