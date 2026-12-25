/**
 * Legal copy the project owner approved word for word (2026-12-02):
 *   - Terms section 2, "A social platform, not financial advice";
 *   - the operator named with its trade name (DBA) in the Terms intro, the
 *     Terms notices line, the Privacy intro and every legal document's
 *     header (Terms, Privacy, Cookies).
 *
 * The approved text is kept below exactly as approved: `{brand}` and
 * `{entity}` stand for LEGAL.brand and LEGAL.entity, and `**` marks the
 * bold runs. The checks read the RENDERED text, so a JSX line break that
 * swallows a space ("operated byBlue…") fails here.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEGAL } from "@/lib/legal/config";

import CookiesPage from "./cookies/page";
import PrivacyPage from "./privacy/page";
import TermsPage from "./terms/page";
import WhoWeArePage from "./who-we-are/page";

vi.mock("@/lib/app-origin", () => ({ appOrigin: () => "https://bluecollarcrypto.io" }));
vi.mock("@/lib/seo/indexing", () => ({ isIndexableEnvironment: () => true }));
vi.mock("@/components/analytics/AnalyticsConsentControl", () => ({
  AnalyticsConsentControl: () => null,
}));

const APPROVED_SECTION_2 = [
  "{brand} is a social media platform operated by {entity}. It is a place for members to connect, post, and share information and opinions. We are not a broker, dealer, exchange, investment adviser, or financial institution, and **we do not give financial, investment, tax, or legal advice.**",
  "Trust ratings, tiers, ranks, reviews, vouches, and other signals on the Service describe activity on the Service and on public blockchains. **A high trust rating is not an endorsement or a recommendation, and it does not mean that a member, project, validator, token, or any other asset is a good investment.**",
  "Posts, reviews, and other content are the views of the members who post them, not ours. **By using the Service you agree to do your own research** and, where appropriate, to consult a qualified professional before making any financial decision. You agree not to rely on the Service, on any member, or on any trust rating as the basis for an investment.",
];

const fill = (text: string) => text.replace("{brand}", LEGAL.brand).replace("{entity}", LEGAL.entity);
const plain = (text: string) => fill(text).replaceAll("**", "");
const boldRuns = (text: string) => [...fill(text).matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]);

const TERMS_HEADINGS = [
  "Acceptance of these terms",
  "A social platform, not financial advice",
  "Eligibility",
  "Accounts and security",
  "Wallets, on-chain activity, and no custody",
  "Acceptable use",
  "Trust, reputation, and disputes",
  "Your content",
  "Fraud prevention and monitoring",
  "Intellectual property",
  "Third-party services",
  "Disclaimers",
  "Limitation of liability",
  "Indemnification",
  "Suspension and termination",
  "Changes to the Service and these terms",
  "Governing law and disputes",
  "Miscellaneous",
];

const DBA = `${LEGAL.entity}, doing business as ${LEGAL.dba}`;

afterEach(() => {
  cleanup();
});

describe("Terms of Service", () => {
  it("numbers its 18 sections 1 to 18, in order, with no gap", () => {
    const { container } = render(<TermsPage />);
    const sections = [...container.querySelectorAll("section")];
    expect(sections.map((s) => s.id)).toEqual(TERMS_HEADINGS.map((_, i) => `s${i + 1}`));
    expect(sections.map((s) => s.querySelector("h2")?.textContent)).toEqual(
      TERMS_HEADINGS.map((h, i) => `${String(i + 1).padStart(2, "0")} · ${h.toUpperCase()}`),
    );
  });

  it("section 2 reads exactly as approved, with the approved bold runs", () => {
    const { container } = render(<TermsPage />);
    const section = container.querySelector("section#s2");
    expect(section).not.toBeNull();
    const paragraphs = [...section!.querySelectorAll("p")];
    expect(paragraphs.map((p) => p.textContent)).toEqual(APPROVED_SECTION_2.map(plain));
    expect(paragraphs.map((p) => [...p.querySelectorAll("strong")].map((s) => s.textContent))).toEqual(
      APPROVED_SECTION_2.map(boldRuns),
    );
  });

  it("names the operator with its trade name in the intro and the notices line", () => {
    const { container } = render(<TermsPage />);
    expect(container.textContent).toContain(
      `These terms are a binding agreement between you and ${DBA} ("we", "us", "our"), governing your access to and use of ${LEGAL.brand} (the "Service").`,
    );
    expect(container.querySelector("section#s18")?.textContent).toContain(
      `${DBA}, is based in ${LEGAL.address}.`,
    );
  });
});

describe("the trade name on the other legal surfaces", () => {
  it("every document's header line names the operator with its trade name", () => {
    // Each document keeps its own date: only a changed text gets a new one.
    for (const [Page, date] of [
      [TermsPage, "2 December 2026"],
      [PrivacyPage, "24 December 2026"],
      [CookiesPage, "17 December 2026"],
    ] as const) {
      const { container } = render(<Page />);
      const header = [...container.querySelectorAll("header p")].map((p) => p.textContent);
      expect(header).toContain(`Effective ${date} · Operated by ${DBA}.`);
      cleanup();
    }
  });

  it("the Privacy intro names the controller with its trade name", () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).toContain(`${DBA}, is the controller responsible for your information.`);
  });
});

describe("the sign-in providers named on the Privacy and Cookies pages (approved 2026-12-17)", () => {
  const text = (ui: React.ReactElement) => {
    const { container } = render(ui);
    return (container.textContent ?? "").replace(/\s+/g, " ");
  };

  it("Privacy names Google, X or GitHub, and not the old pair", () => {
    const t = text(<PrivacyPage />);
    expect(t).toContain("if you sign in with Google, X or GitHub, we receive");
    expect(t).toContain("the sign-up method (password, Google, X, GitHub or wallet)");
    expect(t).not.toContain("Google or X");
  });

  it("Cookies names Google, X or GitHub in both places, and not the old pair", () => {
    const t = text(<CookiesPage />);
    expect(t).toContain("With Google, X or GitHub it also checks that the reply matches your request");
    expect(t).toContain("single sign-on providers (Google, X or GitHub) when you");
    expect(t).toContain("(password, Google, X, GitHub or wallet)");
    expect(t).not.toContain("Google or X");
  });
});

describe("what the site shows about a linked wallet (Privacy, Terms, Who We Are)", () => {
  const text = (ui: React.ReactElement, selector: string) => {
    const { container } = render(ui);
    const read = (container.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ");
    cleanup();
    return read;
  };
  const PROMISE = "We do not show other members the wallet addresses you link, or their balances or holdings.";
  const EXCEPTION =
    "The exception is claiming a validator page: it publicly ties your account to that validator, and so to the validator’s public address and its own stake.";

  it("all three pages make the same promise, with its exception right after it, and say what a community shows", () => {
    for (const read of [text(<PrivacyPage />, "section#s5"), text(<TermsPage />, "section#s5"), text(<WhoWeArePage />, "div")]) {
      expect(read).toContain(`${PROMISE} ${EXCEPTION}`);
      expect(read).toMatch(/shows that you hold or stake at least/);
    }
  });

  it("no page says that linked addresses are displayed", () => {
    const all = [<PrivacyPage key="p" />, <TermsPage key="t" />, <WhoWeArePage key="w" />].map((p) => text(p, "div")).join(" ");
    expect(all).not.toMatch(/index(ed)? and display|displayed and associated|associate that public data/);
  });
});

describe("the measurements named on the Privacy page", () => {
  const section14 = () => {
    const { container } = render(<PrivacyPage />);
    return (container.querySelector("section#s14")?.textContent ?? "").replace(/\s+/g, " ");
  };

  it("does not list sending a message, which is not recorded", () => {
    const read = section14();
    expect(read).toContain("following or unfollowing a member, completing onboarding");
    expect(read).not.toMatch(/sending a message/i);
  });

  it("names both Vercel tools the site loads", () => {
    const read = section14();
    expect(read).toContain("Vercel Web Analytics.");
    expect(read).toContain("Vercel Speed Insights.");
  });
});

describe("the handles of a deleted account on the Privacy page (approved 2026-12-23)", () => {
  it("section 9 says so once, right after the security records, and keeps its other sentences", () => {
    const { container } = render(<PrivacyPage />);
    const text = (container.querySelector("section#s9 p")?.textContent ?? "").replace(/\s+/g, " ");
    expect(text).toBe(
      "We keep personal information for as long as your account is active and as needed to provide the Service, then for a reasonable period to meet legal, security, fraud-prevention, and dispute-resolution needs, after which we delete or anonymize it. " +
        "Security records such as fingerprint data are retained only for the period necessary for fraud prevention. " +
        "After you delete your account, we keep a coded record of your handles so that nobody else can use them. " +
        "Note that public on-chain data cannot be deleted from the blockchain by us.",
    );
  });
});
