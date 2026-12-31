import { AnalyticsConsentControl } from "@/components/analytics/AnalyticsConsentControl";
import { LegalDoc, LegalSection, LegalP, LegalUL } from "@/components/legal/LegalDoc";
import { BODY_CLASS, MEASURE_CLASS, TEXT_LINK_CLASS } from "@/components/long-page/frame";
import { LEGAL } from "@/lib/legal/config";
import { staticPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = staticPageMetadata({
  title: "Cookie Policy",
  description:
    "The cookies and browser storage Blue Collar Crypto uses, what each kind is for, and how to manage them.",
  path: "/cookies",
});

interface StorageRow {
  name: string;
  type: string;
  purpose: string;
  category: "Strictly necessary" | "Functional" | "Analytics (opt-in)";
}

const STORAGE: StorageRow[] = [
  { name: "Session token", type: "Cookie (HttpOnly)", purpose: "Keeps you signed in and secures authenticated requests.", category: "Strictly necessary" },
  { name: "CSRF token", type: "Cookie", purpose: "Protects sign-in and session actions against cross-site request forgery.", category: "Strictly necessary" },
  { name: "Sign-in return address", type: "Cookie", purpose: "Set when you visit, and updated when you sign in: remembers which page to return to. With Google, X or GitHub it also checks that the reply matches your request.", category: "Strictly necessary" },
  { name: "Sign-in and email steps", type: "Session storage", purpose: "Holds a short-lived code during two-step sign-in, or your email address while you confirm it. Gone when you close the tab.", category: "Strictly necessary" },
  { name: "Sign-in sync", type: "Local storage", purpose: "Keeps your sign-in up to date between open tabs.", category: "Strictly necessary" },
  { name: "Theme preference", type: "Local storage", purpose: "Remembers your light/dark theme and accent color.", category: "Functional" },
  { name: "Sidebar state", type: "Local storage", purpose: "Remembers whether you collapsed the navigation sidebar.", category: "Functional" },
  { name: "Fraud-check flag", type: "Session storage", purpose: "Records that this session already ran the once-per-session fraud-prevention device check, so it is not repeated.", category: "Functional" },
  { name: "Intro animation flag", type: "Session storage", purpose: "Records that this browser tab already showed the opening logo animation, so it isn't shown again.", category: "Functional" },
  // cadence-pressure-guard:allow — says what is stored; asks for nothing
  { name: "Draft autosave", type: "Local and session storage", purpose: "Temporarily saves long-form drafts, changes to your About page or a validator page's introduction or links, and feedback you haven't sent yet, so you don't lose them.", category: "Functional" },
  { name: "Analytics choice", type: "Local storage", purpose: "Remembers whether you allowed or declined product analytics on this browser.", category: "Functional" },
  { name: "Recent searches", type: "Local storage", purpose: "Your last 5 searches, so you can run one again.", category: "Functional" },
  { name: "Tours and setup progress", type: "Local and session storage", purpose: "Which tips and setup steps you have seen, finished or dismissed, so they aren't shown again.", category: "Functional" },
  { name: "Account setup notes", type: "Local and session storage", purpose: "The recovery email you entered during setup, gone when you close the tab, and the page to take you to afterwards, kept for up to a day.", category: "Functional" },
  { name: "View choices", type: "Local and session storage", purpose: "Whether you view watcher lists as a list or a grid, and that you closed the communities window.", category: "Functional" },
  { name: "Notification ID", type: "Local storage", purpose: "Set only if you turn on push notifications: identifies this browser's subscription so it can be removed.", category: "Functional" },
  { name: "Sign-up analytics marker", type: "Session storage", purpose: "Set only if you allow product analytics, when you create an account: holds which sign-up method you used (password, Google, X, GitHub or wallet) until the next page, which reports it and deletes it. Also deleted when you sign out.", category: "Analytics (opt-in)" },
  { name: "PostHog analytics (ph_…)", type: "Cookie, local and session storage", purpose: "Set only if you allow product analytics: an analytics identifier and session state used by PostHog. Cleared when you turn analytics off, apart from a small marker PostHog keeps to record that analytics is off.", category: "Analytics (opt-in)" },
];

export default function CookiesPage() {
  return (
    <LegalDoc
      docKey="cookies"
      title="Cookie Policy"
      intro={`This policy explains how ${LEGAL.brand} uses cookies and similar browser-storage technologies, and the choices you have. It supplements our Privacy Policy.`}
    >
      <LegalSection n={1} heading="What these technologies are">
        <LegalP>
          Cookies are small text files stored on your device. We also use
          related browser technologies such as local storage and session
          storage. Together we refer to them as &quot;storage.&quot; We use only
          a small number, and we do <strong>not</strong> use advertising or
          cross-site tracking cookies.
        </LegalP>
      </LegalSection>

      <LegalSection n={2} heading="Categories we use">
        <LegalUL>
          <li><strong>Strictly necessary</strong> — required for the Service to work, such as keeping you signed in and protecting requests. These cannot be switched off without breaking core functionality.</li>
          <li><strong>Functional</strong> — remember your preferences (such as theme and layout) and support security features like the once-per-session fraud check. They improve your experience but are not used to track you across sites.</li>
          <li><strong>Analytics (opt-in)</strong> — set only if you allow product analytics, to understand how the Service is used. Nothing in this category is stored until you allow it. See section 14 of our Privacy Policy.</li>
        </LegalUL>
      </LegalSection>

      <LegalSection n={3} heading="Storage we use">
        {/* A list, not a table: four columns do not fit a phone. */}
        <ul className={MEASURE_CLASS}>
          {STORAGE.map((row) => (
            <li key={row.name} className="border-t border-dashed border-bcc-border py-4 first:border-t-0 first:pt-0 last:pb-0">
              <h3 className="font-semibold text-bcc-text">{row.name}</h3>
              <p className={`mt-1 ${BODY_CLASS}`}>{row.purpose}</p>
              <p className="bcc-mono mt-1 text-[12px] text-bcc-text-secondary">
                {row.type} · {row.category}
              </p>
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection n={4} heading="Third-party services">
        <LegalP>
          Some providers we use to run the Service may set their own cookies or
          receive technical data when you interact with them — for example, our
          hosting and content-delivery provider, our error and performance
          monitoring provider, single sign-on providers (Google, X or GitHub) when you
          choose to sign in with them, our product-analytics provider
          (PostHog) if you allow analytics, and the provider of our sign-in bot
          check (Cloudflare) if you are shown one. Their use of cookies is
          governed by their own policies.
        </LegalP>
      </LegalSection>

      <LegalSection n={5} heading="Managing storage">
        <LegalP>
          You can control cookies and clear browser storage through your browser
          settings, and you can clear our functional storage at any time. Because
          the strictly-necessary items are required for authentication, blocking
          them may prevent you from signing in or using core features.
        </LegalP>
        <LegalP>
          You can allow or turn off product analytics for this browser here:
        </LegalP>
        <div className="mt-3">
          <AnalyticsConsentControl />
        </div>
      </LegalSection>

      <LegalSection n={6} heading="Changes">
        <LegalP>
          We may update this Cookie Policy as the Service evolves. We will update
          the effective date when we do. Questions? Contact{" "}
          <a href={`mailto:${LEGAL.privacyEmail}`} className={TEXT_LINK_CLASS}>{LEGAL.privacyEmail}</a>.
        </LegalP>
      </LegalSection>
    </LegalDoc>
  );
}
