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

import { LEGAL, LEGAL_RELEASE_DAY } from "@/lib/legal/config";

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

it("the Terms say who decides a dispute", () => {
  const { container } = render(<TermsPage />);
  expect((container.querySelector("section#s7")?.textContent ?? "").replace(/\s+/g, " ")).toContain(
    "Members vote on disputes and BCC staff make the final decision; outcomes are not legal determinations and we are not liable for them.",
  );
});

it("the Privacy Policy says that a wish to get no more messages is kept, and for how long", () => {
  const { container } = render(<PrivacyPage />);
  const paragraphs = (section: string) =>
    [...container.querySelectorAll(`section#${section} p`)].map((p) => (p.textContent ?? "").replace(/\s+/g, " ").trim());
  expect(paragraphs("s2").at(-1)).toBe("If you tell us to stop, we keep a coded note of it, so that we don’t write to you again.");
  expect(paragraphs("s9")).toContain("A coded note that you don’t want to hear from us: no end date.");
});

describe("the trade name on the other legal surfaces", () => {
  it("every document's header line names the operator with its trade name", () => {
    // Each document keeps its own date: only a changed text gets a new one.
    for (const [Page, date] of [
      [TermsPage, LEGAL_RELEASE_DAY],
      [PrivacyPage, LEGAL_RELEASE_DAY],
      [CookiesPage, "31 December 2026"],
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

describe("what the site keeps and passes on (approved 2026-12-25)", () => {
  const text = (ui: React.ReactElement, selector: string) => {
    const { container } = render(ui);
    const read = (container.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ").trim();
    cleanup();
    return read;
  };

  it("section 9 says where the IP address is kept, and no section says it is only hashed", () => {
    const { container } = render(<PrivacyPage />);
    const paragraphs = [...container.querySelectorAll("section#s9 p")].map((p) => (p.textContent ?? "").replace(/\s+/g, " "));
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[2]).toBe(
      "IP addresses. We keep your full IP address in our security log, with actions such as changing your password or linking a wallet, to protect accounts and look into abuse. " +
        "We keep it with each review you give a page, to notice when many reviews come from one place. " +
        "It is also stored with each post, comment and private message you write. " +
        "Many emails about your account’s security include the address the request came from. " +
        "The companies that host our site or receive our error reports see it when your browser connects to them, and may keep it in their own logs. " +
        "The device check described in section 4 keeps only a keyed hash of it.",
    );
    cleanup();
    expect(text(<PrivacyPage />, "section#s2")).toContain("IP address (section 9 says where we keep it), browser and device characteristics");
    expect(text(<PrivacyPage />, "section#s10")).toContain("including password hashing, signed authentication tokens, access controls");
    expect(text(<PrivacyPage />, "div")).not.toMatch(/only in hashed form|hashed IP storage/);
  });

  it("section 2 names private messages", () => {
    expect(text(<PrivacyPage />, "section#s2")).toContain(
      "Communications — private messages between you and other members, messages you send us and, where applicable, notification and email preferences.",
    );
  });

  it("section 5 says how to hide a community, and what that leaves", () => {
    expect(text(<PrivacyPage />, "section#s5")).toContain(
      "everyone can if you make a public post there. You can hide these communities on your profile under Edit About. You still appear in each community’s own member list.",
    );
  });

  it("section 7 names the other services and what each receives", () => {
    const read = text(<PrivacyPage />, "section#s7");
    for (const sentence of [
      "blockchain RPC and data providers (used to read public on-chain data, for which they receive the wallet addresses you link)",
      "Other services the site uses.",
      "GIPHY: when you open the GIF picker or see a GIF, your browser asks GIPHY directly, so GIPHY receives your IP address and what you search for in the picker.",
      "Cloudflare: if you are shown a bot check when you sign in, Cloudflare receives your IP address and the result of the check.",
      "Have I Been Pwned: when you choose a password, we look it up in a list of leaked passwords. We send only the first five characters of a scrambled form of it, never the password.",
      "NFT and other pictures can also load straight from the servers that host them, which then receive your IP address.",
      "Push services: if you turn on push notifications, they reach you through your browser maker’s service (such as Google, Apple, Mozilla or Microsoft).",
    ]) {
      expect(read).toContain(sentence);
    }
  });

  it("section 14 explains the error reports", () => {
    expect(text(<PrivacyPage />, "section#s14")).toContain(
      "Error reports. Sentry tells us when something on the site breaks, and measures the speed of a sample of page loads. It runs whether or not you allow product analytics. " +
        "In the reports our site sends, we take your handle out of page addresses, leave out cookies and what you send in forms, and do not record your screen. " +
        "If a page loads something we did not expect, your browser can also report that to Sentry itself, with the address of the page.",
    );
  });

  it("the Terms say whose balances are shown, and the Cookie Policy names every draft", () => {
    expect(text(<TermsPage />, "section#s5")).toContain(
      "On-chain data shown to you (such as your own balances and holdings, and validator information) is sourced from third-party providers",
    );
    const cookies = text(<CookiesPage />, "div");
    expect(cookies).toContain(
      "The recovery email you entered during setup, gone when you close the tab, and the page to take you to afterwards, kept for up to a day.",
    );
    expect(cookies).toContain(
      // cadence-pressure-guard:allow — the policy's own sentence about what is stored
      "Temporarily saves long-form drafts, changes to your About page or a validator page's introduction or links, and feedback you haven't sent yet, so you don't lose them.",
    );
  });

  it("the Privacy page says what feedback holds, right after the communications (approved 2026-12-28)", () => {
    const section = text(<PrivacyPage />, "section#s2");
    const said =
      "Feedback — when you send us feedback, we store what you chose and wrote, whether we may message you about it, when you sent it, your account, and whether you ran a validator page at that time. To help us find a problem, we also store the page you were on, whether you used a phone, tablet or computer, your browser's name and main version, the size of your browser window, whether you used light or dark mode, and the version of our site. For the home page, Explore, validators, projects, NFT collections, guides and information pages, we store which page it was, never what you searched for. For every other page, such as profiles, posts, communities, messages, disputes and your own account pages, we store only the type of page. We don't store your IP address, location, wallet or email address with your feedback. Our team reads it in our staff area. A copy of what you wrote, with the kind of feedback and the page but without your name, goes to our team mailbox. We delete your feedback 12 months after you send it, or when you delete your account. We delete the copy in our mailbox within 12 months, even if you delete your account earlier.";
    expect(section).toContain(said);
    expect(section.indexOf("Communications — ")).toBeLessThan(section.indexOf(said));
    expect(section.indexOf(said)).toBeLessThan(section.indexOf("Authentication data from single sign-on"));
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
