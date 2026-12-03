/**
 * UI audit B-10: 44px tap targets at 390px, and the landing and legal top
 * bars as the page's banner landmark.
 *
 * Measured on production at 390×844 by hit-testing outward from each
 * control's centre, so an invisible 44px area (HIT_AREA_44) counts and a
 * neighbour that covers part of a box doesn't. Still under 44 were:
 * - the header's 36px icon buttons (search, theme, legal menu) and the
 *   account menu button;
 * - the auth card: theme toggle 32, logo 40, Google and submit 41,
 *   Show password 24, Forgot password 14, the card's and footer's links;
 * - the card action pills (34) and a community card's marketplace link;
 * - the rank and trust chips (20–24), the Dispute / Report buttons (36);
 * - the feed author line's name (26) and the pager links (19);
 * - the landing's "Join to see the whole floor" link (17).
 * Links inside a sentence are left as they are (WCAG 2.5.8's inline
 * exception).
 *
 * Each fix uses one of the existing mechanisms: a real 44px box, HIT_AREA_44
 * in a class list, or its CSS twin in globals.css for controls styled by a
 * CSS class. Where two controls sit close, the spacing that keeps their
 * areas apart is pinned too, with the numbers it depends on.
 *
 * jsdom does no layout, so the sizes are read from the source (the shared
 * scanner, as in testnet-mobile-layout.test.ts) and from globals.css (the
 * shared rule parser). The landmark is checked by rendering the layouts.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cssRules, type CssRule } from "@/app/css-rules.testing";
import { MECHANISM, classesOf, openTagAt, openTags } from "@/app/tap-target-scan.testing";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- test double for next/image
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/terms" }));
vi.mock("@/lib/theme", () => ({
  applyTheme: vi.fn(),
  getStoredTheme: () => "dark",
  getStoredAccent: () => "primary",
}));

const { default: MarketingLayout } = await import("@/app/(main)/(marketing)/layout");
const { default: LegalLayout } = await import("@/app/(legal)/layout");
const { LegalTabsMobile } = await import("@/components/legal/LegalTabsMobile");

afterEach(cleanup);

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8").replace(/\r\n/g, "\n");
/**
 * The tag's className value only: a string, a template literal or a
 * `{CONSTANT}`. Matching the whole tag would let a comment inside it that
 * names HIT_AREA_44 pass for the class.
 */
const classAttr = (tag: string): string =>
  /className=(\{`[^`]*`\}|"[^"]*"|\{\w+\})/.exec(tag)?.[1] ?? "";

/** Tags whose className carries neither 44px mechanism. */
const short = (tags: string[], src: string) =>
  tags.filter((t) => {
    const cls = classAttr(t);
    if (MECHANISM.test(cls)) return false; // includes className={HIT_AREA_44}
    return !(cls.startsWith("{") && !cls.startsWith("{`") && MECHANISM.test(classesOf(t, src)));
  });

// ── Components: a 44px box or HIT_AREA_44 ─────────────────────────────

describe("components carry a 44px tap target", () => {
  const SCOPES: ReadonlyArray<{ name: string; path: string; tag: "button" | "Link"; pick: RegExp; floor: number }> = [
    { name: "header account menu button", path: "src/components/layout/SiteHeader.tsx", tag: "button", pick: /ref=\{avatarRef\}/, floor: 1 },
    { name: "rank and trust chip buttons", path: "src/components/profile/RankChip.tsx", tag: "button", pick: /./, floor: 2 },
    { name: "/communities pager", path: "src/app/(main)/(app)/communities/page.tsx", tag: "Link", pick: /rel="(?:prev|next)"/, floor: 2 },
    { name: "Halls tab pager", path: "src/components/communities/HallsTabPanel.tsx", tag: "Link", pick: /rel="(?:prev|next)"/, floor: 2 },
    { name: "linked avatar", path: "src/components/identity/Avatar.tsx", tag: "Link", pick: /\/u\/\$\{handle\}/, floor: 1 },
  ];

  it("a comment in the tag that names HIT_AREA_44 doesn't count as the class", () => {
    const tag = ["<button", "  // HIT_AREA_44 would go here", '  className="px-2"', ">"].join("\n");
    expect(short([tag], "")).toEqual([tag]);
    expect(short(["<button className={HIT_AREA_44}>"], "")).toEqual([]);
    expect(short(["<a className={`$" + "{HIT_AREA_44} x`}>"], "")).toEqual([]);
    expect(short(['<a className="min-h-[44px] x">'], "")).toEqual([]);
  });

  for (const s of SCOPES) {
    it(s.name, () => {
      const src = read(s.path);
      const tags = openTags(src, s.tag).filter((t) => s.pick.test(t));
      expect(tags.length).toBeGreaterThanOrEqual(s.floor);
      expect(short(tags, src)).toEqual([]);
    });
  }

  it("a community card's marketplace link (an <a>)", () => {
    const src = read("src/components/cards/CommunityDossier.tsx");
    const at = src.indexOf('target="_blank"');
    const start = src.lastIndexOf("<a", at);
    const tag = openTagAt(src, start);
    expect(src.slice(start + tag.length, start + tag.length + 80)).toContain("View on");
    expect(classAttr(tag)).toMatch(MECHANISM);
  });

  it("the Dispute / Report size is a 44px box, like the Vouch / Back size", () => {
    const src = read("src/components/profile/AttestationActionCluster.tsx");
    // Every size shares the base's 44px box (on .bcc-btn since A9 phase 1b);
    // the sizes differ only in padding and label size.
    expect(src).toContain('const BASE_BUTTON_CLASS = "bcc-btn min-h-[44px] w-full tracking-[0.2em]";');
    expect(src).toMatch(/primary: "px-5",\s*secondary: "px-4 text-\[11px\]",/);
    expect(src.match(/\$\{BASE_BUTTON_CLASS\} \$\{sizeClass\}/g)).toHaveLength(2); // gated, and every tone
  });

  it("the author line: the name link is 44px tall to a tap, and a wrapped chip row sits clear of it", () => {
    const src = read("src/components/identity/AuthorBadge.tsx");
    // `truncate` clips a ::before, so the box grows by padding and the
    // negative margin keeps the layout; `relative` puts it over the @handle.
    expect(src).toContain("className={`${nameClass} relative -my-[9px] py-[9px] hover:underline`}");
    // The feed's caps name is a 26px line: 26 + 2 × 9 = 44.
    expect(src).toContain('"bcc-stencil truncate text-[16px] font-bold uppercase');
    // Avatar box 41 (36px avatar in an inline-block) and chip 22: centres
    // 41/2 + 14 + 22/2 = 45.5 apart, so two 44px areas don't meet.
    expect(src).toMatch(/flex-wrap items-center gap-x-2 gap-y-3\.5 sm:flex-nowrap/);
  });

  it("the legal pages' phone menu rows are 44px", () => {
    render(<LegalTabsMobile />);
    fireEvent.click(screen.getByRole("button", { name: "Legal document links" }));
    const dialog = screen.getByRole("dialog", { name: "Legal documents" });
    const links = within(dialog).getAllByRole("link");
    expect(links.length).toBeGreaterThanOrEqual(3);
    for (const a of links) {
      expect(a.style.minHeight, a.textContent ?? "").toBe("44px");
      expect(a.style.display).toBe("flex");
    }
  });
});

// ── globals.css ───────────────────────────────────────────────────────

describe("globals.css gives the CSS-class controls a 44px tap target", () => {
  const rules = cssRules(read("src/app/globals.css"));
  /** Every rule that lists `sel` (exactly) in its selector list, optionally in one media query. */
  const rulesFor = (sel: string, media: string | null | undefined = undefined): CssRule[] =>
    rules.filter((r) => r.selectors.includes(sel) && (media === undefined || r.media === media));
  /** The value of `prop` in the last of those rules that sets it. */
  const valueOf = (sel: string, prop: string, media: string | null | undefined = undefined): string | undefined => {
    const re = new RegExp(`(?:^|;|\\s)${prop}:\\s*([^;]+);`);
    const hits = rulesFor(sel, media)
      .map((r) => re.exec(r.body)?.[1]?.trim())
      .filter((v): v is string => v !== undefined);
    return hits[hits.length - 1];
  };

  const HIT = [
    ".bcc-btn-icon::before",
    ".bcc-auth-theme-toggle::before",
    ".bcc-auth-input-icon::before",
    ".bcc-auth-forgot a::before",
    ".bcc-auth-card-footer a::before",
    ".bcc-auth-footer a::before",
  ];

  it("one shared rule draws a centred 44×44 area for the small controls (HIT_AREA_44's CSS twin)", () => {
    const shared = rules.filter((r) => HIT.every((s) => r.selectors.includes(s)));
    expect(shared).toHaveLength(1);
    const body = shared[0]?.body ?? "";
    expect(body).toMatch(/content:\s*"";/);
    expect(body).toMatch(/position:\s*absolute;/);
    expect(body).toMatch(/width:\s*max\(100%,\s*44px\);/);
    expect(body).toMatch(/height:\s*max\(100%,\s*44px\);/);
    expect(body).toMatch(/left:\s*50%;[\s\S]*top:\s*50%;[\s\S]*transform:\s*translate\(-50%,\s*-50%\);/);
  });

  it("each of those controls is the area's containing block", () => {
    expect(valueOf(".bcc-btn-icon", "position")).toBe("relative");
    expect(valueOf(".bcc-auth-theme-toggle", "position")).toBe("absolute");
    expect(valueOf(".bcc-auth-input-icon", "position")).toBe("absolute");
    for (const sel of [".bcc-auth-forgot a", ".bcc-auth-card-footer a", ".bcc-auth-footer a"]) {
      expect(valueOf(sel, "position"), sel).toBe("relative");
    }
  });

  it("on a phone the header icons are spaced so their areas meet but don't overlap", () => {
    // 36px icons + 8px gap = a 44px pitch.
    expect(valueOf(".bcc-btn-icon", "width")).toBe("36px");
    expect(valueOf(".bcc-header-actions", "gap", "(min-width: 390px) and (max-width: 599px)")).toBe("8px");
    expect(valueOf(".bcc-header-actions", "gap", null)).toBe("4px");
  });

  it("the auth card's logo, Google / X and submit buttons are 44px boxes", () => {
    expect(valueOf(".bcc-auth-logo", "min-height")).toBe("44px");
    // 4px less margin keeps the card's spacing: 40 + 20 = 44 + 16.
    expect(valueOf(".bcc-auth-logo", "margin-bottom")).toBe("16px");
    expect(valueOf(".bcc-auth-logo-img", "height")).toBe("40px");
    expect(valueOf(".bcc-sso-btn", "min-height")).toBe("44px");
    expect(valueOf(".bcc-auth-submit", "min-height")).toBe("44px");
  });

  it("Forgot password's area starts at the password box's bottom edge, not inside it", () => {
    // Measured: the link's centre is 13px below its row's top. Its area
    // (22px up from that centre) starts at gap + margin + 13 − 22 = 0.
    expect(valueOf(".bcc-auth-field", "gap")).toBe("5px");
    expect(valueOf(".bcc-auth-forgot", "margin-top")).toBe("4px");
  });

  it("a card pill's area grows upward to 44, into its row's padding, clear of the flip chip below", () => {
    expect(valueOf(".bcc-card-pill", "height")).toBe("34px");
    expect(valueOf(".bcc-card-pill", "position")).toBe("relative");
    expect(valueOf(".bcc-card-pill", "border")).toMatch(/^1\.5px solid/);
    expect(valueOf(".bcc-card-pill::before", "height")).toBe("44px");
    expect(valueOf(".bcc-card-pill::before", "bottom")).toBe("-1.5px");
    expect(valueOf(".bcc-card-pill::before", "top")).toBeUndefined();
    // 34 + the row's 10px top padding = 44.
    expect(valueOf(".bcc-card-actions", "padding")).toBe("10px 12px");
    // A second-row pill's area fills the row gap and stops at the first row.
    expect(valueOf(".bcc-card-actions-stacked", "row-gap")).toBe("10px");
  });

  it("the landing's section link grows upward to 44, over its label, clear of the card below", () => {
    expect(valueOf(".bcc-ldg-fh a", "position")).toBe("relative");
    expect(valueOf(".bcc-ldg-fh a::before", "height")).toBe("44px");
    expect(valueOf(".bcc-ldg-fh a::before", "bottom")).toBe("0");
    expect(valueOf(".bcc-ldg-fh a::before", "content")).toBe('""');
  });
});

describe("the CSS rule parser, on snippets", () => {
  it("splits selector lists, and records a rule's layer and media query", () => {
    const [a, b] = cssRules(`
      @layer components {
        .a::before, .b:is(.c, .d) { content: ""; }
        @media (min-width: 390px) { .e { gap: 8px; } }
      }`);
    expect(a?.selectors).toEqual([".a::before", ".b:is(.c, .d)"]);
    expect(a?.layer).toBe("components");
    expect(a?.media).toBeNull();
    expect(b?.media).toBe("(min-width: 390px)");
    expect(b?.layer).toBe("components");
  });

  it("ignores braces in comments and strings", () => {
    const r = cssRules(`/* .x { } */ .y { content: "}"; } .z { gap: 1px; }`);
    expect(r.map((x) => x.selector)).toEqual([".y", ".z"]);
  });
});

// ── Landmarks ─────────────────────────────────────────────────────────

describe("the landing and legal top bars are the page's banner landmark", () => {
  it("landing: the logo and the header's controls are inside the banner; the page is not", () => {
    render(<MarketingLayout><p>page</p></MarketingLayout>);
    const banner = screen.getByRole("banner");
    expect(within(banner).getByAltText("Blue Collar Crypto").closest("a")?.getAttribute("href")).toBe("/");
    expect(within(banner).getByRole("button", { name: "Theme settings" })).toBeTruthy();
    expect(banner.contains(screen.getByRole("main"))).toBe(false);
    expect(banner.contains(screen.getByText("page"))).toBe(false);
  });

  it("legal: the logo, the document menu and the theme control are inside the banner", () => {
    render(<LegalLayout><p>doc</p></LegalLayout>);
    const banner = screen.getByRole("banner");
    expect(within(banner).getByAltText("Blue Collar Crypto").closest("a")?.getAttribute("href")).toBe("/");
    expect(within(banner).getByRole("button", { name: "Legal document links" })).toBeTruthy();
    expect(banner.contains(screen.getByRole("main"))).toBe(false);
  });
});
