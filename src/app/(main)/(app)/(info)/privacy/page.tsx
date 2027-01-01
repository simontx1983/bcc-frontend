import { AnalyticsConsentControl } from "@/components/analytics/AnalyticsConsentControl";
import { LegalDoc, LegalSection, LegalP, LegalUL } from "@/components/legal/LegalDoc";
import { ANCHOR_CLASS, TEXT_LINK_CLASS } from "@/components/long-page/frame";
import { LEGAL } from "@/lib/legal/config";
import {
  POST_VIEW_COUNTS_BODY,
  POST_VIEW_COUNTS_LEAD,
  POST_VIEW_COUNTS_ON,
  POST_VIEW_COUNTS_PUBLIC_LINE,
} from "@/lib/legal/post-view-counts";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = staticPageMetadata({
  title: "Privacy Policy",
  description:
    "What Blue Collar Crypto collects, how we use and share it, how long we keep it, and your rights and choices.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalDoc
      docKey="privacy"
      title="Privacy Policy"
      intro={`This policy explains what information ${LEGAL.brand} collects, why, how we use and share it, and the choices and rights you have. ${LEGAL.entity}, doing business as ${LEGAL.dba}, is the controller responsible for your information.`}
    >
      <LegalSection n={1} heading="Scope">
        <LegalP>
          This policy applies to information we process when you use{" "}
          {LEGAL.brand} (the &quot;Service&quot;). It should be read together with
          our Cookie Policy and Terms of Service.
        </LegalP>
      </LegalSection>

      <LegalSection n={2} heading="Information we collect">
        <LegalP>We collect the following categories of information:</LegalP>
        <LegalUL>
          <li><strong>Account information</strong> — email address, chosen handle, display name, and a securely hashed password (we never store passwords in plain text).</li>
          <li><strong>Wallet and on-chain information</strong> — blockchain wallet addresses you link (verified by a signature), and the public on-chain holdings, tokens, NFT, and validator activity associated with them. We use it for features such as holder communities and trust signals. Section 5 explains what others can see.</li>
          <li><strong>Profile and activity</strong> — content you create (posts, comments, media), reactions, attestations, reviews, disputes, group memberships, and trust/reputation signals derived from your activity.</li>
          <li><strong>Device and technical information</strong> — IP address (section 9 says where we keep it), browser and device characteristics, and a device fingerprint used for fraud and multiple-account detection (see section 4).</li>
          <li><strong>Usage information</strong> — pages viewed, actions taken, timestamps, and request metadata, used to operate and secure the Service.</li>
          <li><strong>Communications</strong> — private messages between you and other members, messages you send us and, where applicable, notification and email preferences.</li>
          <li><strong>Feedback</strong> — when you send us feedback, we store what you chose and wrote, whether we may message you about it, when you sent it, your account, and whether you ran a validator page at that time. To help us find a problem, we also store the page you were on, whether you used a phone, tablet or computer, your browser&apos;s name and main version, the size of your browser window, whether you used light or dark mode, and the version of our site. For the home page, Explore, validators, projects, NFT collections, guides and information pages, we store which page it was, never what you searched for. For every other page, such as profiles, posts, communities, messages, disputes and your own account pages, we store only the type of page. We don&apos;t store your IP address, location, wallet or email address with your feedback. Our team reads it in our staff area. A copy of what you wrote, with the kind of feedback and the page but without your name, goes to our team mailbox. We delete your feedback 12 months after you send it, or when you delete your account. We delete the copy in our mailbox within 12 months, even if you delete your account earlier.</li>
          <li><strong>Authentication data from single sign-on</strong> — if you sign in with Google, X or GitHub, we receive basic profile information (such as your email and identifier) from that provider.</li>
        </LegalUL>
        {POST_VIEW_COUNTS_ON && (
          <LegalP>
            <strong>{POST_VIEW_COUNTS_LEAD}</strong> {POST_VIEW_COUNTS_BODY} {POST_VIEW_COUNTS_PUBLIC_LINE}
          </LegalP>
        )}
      </LegalSection>

      <LegalSection n={3} heading="How we use information">
        <LegalP>We use information to:</LegalP>
        <LegalUL>
          <li>provide, maintain, and improve the Service and your account;</li>
          <li>compute and display trust, reputation, and on-chain gating features;</li>
          <li>detect, prevent, and respond to fraud, abuse, multiple accounts, automation, and security incidents;</li>
          <li>communicate with you about your account, security, and Service updates;</li>
          <li>comply with legal obligations and enforce our terms.</li>
        </LegalUL>
      </LegalSection>

      <LegalSection n={4} heading="Device fingerprinting and fraud prevention">
        <LegalP>
          To protect the integrity of trust and reputation and to prevent
          sybil / multiple-account abuse, we generate a device fingerprint from
          server-side signals (such as network and request characteristics) and
          from limited browser-reported signals (such as an automation flag and
          screen characteristics). We use it to detect when one device or actor
          controls multiple accounts and to score automation. IP addresses used
          in this process are stored only as keyed hashes, not in raw form.
        </LegalP>
        <LegalP>
          <strong>Consent.</strong> When you create an account, you consent to
          these fraud-prevention device checks. Admin-provisioned accounts and
          visitors who do not complete signup are not fingerprinted in this way.
          The legal basis is your consent and our legitimate interest in
          securing the Service.
        </LegalP>
      </LegalSection>

      <LegalSection n={5} heading="Public blockchain data">
        <LegalP>
          Blockchain networks are public and, by design, permanent and outside
          our control. Wallet addresses you link and their associated on-chain
          activity are publicly visible on the relevant network regardless of our
          Service. When you link a wallet, you acknowledge that this information
          is public there.
        </LegalP>
        <LegalP>
          We do not show other members the wallet addresses you link, or their
          balances or holdings. The exception is claiming a validator page: it
          publicly ties your account to that validator, and so to the
          validator&rsquo;s public address and its own stake. Validator pages
          show the validator&rsquo;s public chain data whether or not somebody
          has claimed the page.
        </LegalP>
        <LegalP>
          Being in a community for NFT holders, or for people who stake with a
          validator, shows that you hold or stake at least the minimum it asks
          for. Other members can see that you are in it, and everyone can if
          you make a public post there. You can hide these communities on your
          profile under Edit About. You still appear in each community&rsquo;s
          own member list.
        </LegalP>
        <LegalP>
          Anyone who can open your profile can see that you have verified
          wallets, and how many. You can turn this off with the
          &ldquo;Verifications&rdquo; switch under Edit About.
        </LegalP>
      </LegalSection>

      <LegalSection n={6} heading="Legal bases (EEA/UK users)">
        <LegalP>
          Where the GDPR or UK GDPR applies, we rely on the following legal
          bases: <strong>performance of a contract</strong> (to provide the
          Service you request); <strong>legitimate interests</strong> (to secure
          the Service, prevent fraud, and operate trust features, balanced
          against your rights); <strong>consent</strong> (for fraud-prevention
          device checks at signup, for optional product analytics, and where
          otherwise indicated, which you may withdraw); and <strong>legal obligation</strong> (to comply with
          applicable law).
        </LegalP>
      </LegalSection>

      <LegalSection n={7} heading="How we share information">
        <LegalP>
          We do not sell your personal information. We share it only with:
        </LegalP>
        <LegalUL>
          <li><strong>Service providers / processors</strong> that help us run the Service, including cloud hosting and deployment, error and performance monitoring, blockchain RPC and data providers (used to read public on-chain data, for which they receive the wallet addresses you link), single sign-on providers, media providers, email delivery, and product analytics (PostHog, only if you allow analytics — see section 14). These providers process data on our behalf under contractual safeguards.</li>
          <li>
            <strong>Other services the site uses.</strong>
            <div className="mt-2">
              <LegalUL>
                <li><strong>GIPHY:</strong> when you open the GIF picker or see a GIF, your browser asks GIPHY directly, so GIPHY receives your IP address and what you search for in the picker.</li>
                <li><strong>Cloudflare:</strong> if you are shown a bot check when you sign in, Cloudflare receives your IP address and the result of the check.</li>
                <li><strong>Have I Been Pwned:</strong> when you choose a password, we look it up in a list of leaked passwords. We send only the first five characters of a scrambled form of it, never the password.</li>
                <li>NFT and other pictures can also load straight from the servers that host them, which then receive your IP address.</li>
                <li><strong>Push services:</strong> if you turn on push notifications, they reach you through your browser maker&rsquo;s service (such as Google, Apple, Mozilla or Microsoft).</li>
              </LegalUL>
            </div>
          </li>
          <li><strong>Legal and safety</strong> — where required by law, legal process, or to protect the rights, safety, and integrity of the Service and its users.</li>
          <li><strong>Business transfers</strong> — in connection with a merger, acquisition, financing, or sale of assets, subject to this policy.</li>
        </LegalUL>
      </LegalSection>

      <LegalSection n={8} heading="International transfers">
        <LegalP>
          We and our providers may process information in countries other than
          yours, including the United States and the European Union. Where
          required, we use appropriate safeguards (such as standard contractual
          clauses) for cross-border transfers.
        </LegalP>
      </LegalSection>

      <LegalSection n={9} heading="Retention">
        <LegalP>
          We keep personal information for as long as your account is active and
          as needed to provide the Service, then for a reasonable period to meet
          legal, security, fraud-prevention, and dispute-resolution needs, after
          which we delete or anonymize it. Security records such as fingerprint
          data are retained only for the period necessary for fraud prevention.
          After you delete your account, we keep a coded record of your handles
          so that nobody else can use them. Note that public on-chain data
          cannot be deleted from the blockchain by us.
        </LegalP>
        <LegalP>
          <strong>IP addresses.</strong> We keep your full IP address in our
          security log, with actions such as changing your password or linking a
          wallet, to protect accounts and look into abuse. We delete these log
          entries after 12 months. Entries about staff and moderation actions,
          owners of pages and communities, reviews, vouches and disputes stay
          without a time limit, so that a disagreement can still be settled
          later. After 12 months we remove the IP address from them. They also
          stay if you delete your account. We keep your IP address with each
          review you give a page, to notice when many reviews come from one
          place. We do not store it with your posts, comments or private
          messages. Many emails about your account&rsquo;s security include the
          address the request came from. The companies that host our site or
          receive our error reports see it when your browser connects to them,
          and may keep it in their own logs. The device check described in
          section 4 keeps only a keyed hash of it.
        </LegalP>
      </LegalSection>

      <LegalSection n={10} heading="Security">
        <LegalP>
          We use technical and organizational measures to protect information,
          including password hashing, signed authentication tokens, access
          controls, rate limiting, and audit logging. No method of
          transmission or storage is completely secure, and we cannot guarantee
          absolute security. You are responsible for safeguarding your
          credentials and wallet keys.
        </LegalP>
      </LegalSection>

      <LegalSection n={11} heading="Your rights and choices">
        <LegalP>
          Depending on where you live, you may have rights to access, correct,
          delete, port, or restrict processing of your personal information, to
          object to certain processing, and to withdraw consent. Where the CCPA
          applies, you have rights to know, delete, correct, and to not be
          discriminated against for exercising them; we do not sell or share
          personal information for cross-context behavioral advertising.
        </LegalP>
        <LegalP>
          To exercise your rights, contact{" "}
          <a href={`mailto:${LEGAL.privacyEmail}`} className={TEXT_LINK_CLASS}>{LEGAL.privacyEmail}</a>.
          We may need to verify your identity. You may also have the right to
          complain to your local data-protection authority.
        </LegalP>
      </LegalSection>

      <LegalSection n={12} heading="Children">
        <LegalP>
          The Service is not directed to children under 18, and we do not
          knowingly collect their information. If you believe a child has
          provided us information, contact us and we will delete it.
        </LegalP>
      </LegalSection>

      <LegalSection n={13} heading="Cookies and local storage">
        <LegalP>
          We use a small number of cookies and browser-storage entries that are
          strictly necessary or functional. If you allow product analytics
          (section 14), PostHog also stores an analytics identifier and session
          state on this browser; it stores nothing until you allow it. See our
          Cookie Policy for details and choices.
        </LegalP>
      </LegalSection>

      <LegalSection n={14} heading="Product analytics">
        <LegalP>
          If you allow it, we use PostHog, a product-analytics provider, to
          understand how the Service is used. Analytics is off until you allow
          it on this browser, and you can turn it off again at any time. Your
          choice is stored on this browser and is kept when you sign out.
        </LegalP>
        <LegalP>When analytics is on, we record:</LegalP>
        <LegalUL>
          <li><strong>Pages you open</strong> — the page address only, without its query string or fragment. Addresses that name a person, a post or a dispute are recorded as their page type (for example a member profile is recorded as &ldquo;/u/[handle]&rdquo;), never the handle or id itself.</li>
          <li><strong>Link tags</strong> — if you arrived through a tagged link, only its source, medium and campaign tags (utm_source, utm_medium, utm_campaign), shortened to 100 characters. Other link tags and advertising click identifiers are discarded.</li>
          <li><strong>A small set of actions</strong> — publishing a post, publishing a comment, joining a community, following or unfollowing a member, completing onboarding, and linking or unlinking a wallet. These carry only basic details such as the kind of post, the community type, or the chain; never the text you write, message contents, or wallet addresses.</li>
          <li><strong>Sign-up and setup steps</strong> — starting and finishing sign-up, viewing and finishing each onboarding step, and starting and finishing a validator claim. These carry only the sign-up method (password, Google, X, GitHub or wallet), the onboarding step name, or the chain. Every event also carries whether you are signed in (member or anonymous).</li>
          <li><strong>Errors</strong> the site runs into, with any page addresses stripped of query strings.</li>
          <li><strong>Standard technical details</strong> PostHog attaches to each event, such as browser type and version (including your browser&rsquo;s user-agent string), screen size, and your country, derived from your IP address. Location is recorded at country level only.</li>
        </LegalUL>
        <LegalP>
          If you are signed in, these events are linked to a pseudonymous
          identifier: a keyed hash of your account number, computed on our
          servers with a secret key, so it cannot be traced back to your
          account without that key. It is never your name, handle, or email. We do not record anything on sign-in,
          sign-up completion, password-reset, email-verification, or messaging
          pages (on the sign-up page itself we record only the page view and
          which sign-up method you started), and we do not
          use session recording, heatmaps, or automatic click tracking.
          Analytics is not used for advertising.
        </LegalP>
        <LegalP>
          <strong>Your choice.</strong> Turning analytics off stops collection
          from this browser straight away. To ask us to delete analytics data
          already collected, contact{" "}
          <a href={`mailto:${LEGAL.privacyEmail}`} className={TEXT_LINK_CLASS}>{LEGAL.privacyEmail}</a>.
        </LegalP>
        <LegalP>
          <strong>Vercel Web Analytics.</strong> Separately, our host Vercel
          counts page views in aggregate. It uses no cookies and stores
          nothing on your device, so it does not need your consent. Page
          addresses are sent without their query string or fragment, with
          person identifiers replaced as above, and nothing is sent from
          sign-in, sign-up completion, password-reset, email-verification or
          messaging pages. Along with the page address, Vercel records the
          referring site, and derives your country, browser, operating system
          and device type from the request. Visitors are counted with an
          identifier that resets every day; Vercel does not store your IP
          address.
        </LegalP>
        <LegalP>
          <strong>Vercel Speed Insights.</strong> Vercel also measures how fast
          our pages load and respond. It uses no cookies, stores nothing on your
          device, and runs whether or not you allow product analytics. Page
          addresses are treated as in Web Analytics, and nothing is sent from
          the pages named there. Vercel receives the timings, the part of the
          page they belong to, and your connection speed, device type, browser,
          operating system and country. Devices are told apart by an identifier
          that resets every day. Vercel states that these measurements are not
          tied to your identity or IP address.
        </LegalP>
        <LegalP>
          <strong>Error reports.</strong> Sentry tells us when something on the
          site breaks, and measures the speed of a sample of page loads. It runs
          whether or not you allow product analytics. In the reports our site
          sends, we take your handle out of page addresses, leave out cookies
          and what you send in forms, and do not record your screen. If a page
          loads something we did not expect, your browser can also report that
          to Sentry itself, with the address of the page.
        </LegalP>
        <div id="analytics-choice" className={`mt-4 ${ANCHOR_CLASS}`}>
          <AnalyticsConsentControl />
        </div>
      </LegalSection>

      <LegalSection n={15} heading="Changes to this policy">
        <LegalP>
          We may update this policy from time to time. We will change the
          effective date and, for material changes, provide notice where
          appropriate. Your continued use after changes take effect constitutes
          acceptance.
        </LegalP>
      </LegalSection>
    </LegalDoc>
  );
}
