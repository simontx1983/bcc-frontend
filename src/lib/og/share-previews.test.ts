/**
 * Vibe audit #3 (2026-12-03): shared links preview badly or show the slug.
 *
 * - A display name over 32 characters fell back to the upper-cased handle,
 *   so a validator's tab, share title and share card said
 *   "RED-LION-COSMOS-YJSLE0" instead of its name. It is now shortened.
 * - The share card printed a fixed "FILE 0001 // OPEN"; it now prints the
 *   page's own file line (or none), from the helper the pages use.
 * - The card's tier chip and crest initials took the server's
 *   monogram_color as text, near-black for Neutral on the dark card; the
 *   words are readable ink now, and the tier colour stays on the edges.
 * - /, /communities, /members and /login had no share tags; every fixed
 *   page now gets them from staticPageMetadata, over root defaults and a
 *   root share image.
 * - F-673 (private tracker): the root layout's title template appends the
 *   site name once, so no route spells "· Blue Collar Crypto" by hand and
 *   none is branded twice; og:title carries the bare subject.
 */

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { Metadata } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stripComments } from "@/app/source-comments.testing";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("next-auth", () => ({ getServerSession: async () => null }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { presentationName, presentationTitle, shortenName, PRESENTATION_NAME_MAX } = await import("@/lib/format");
const { fileLine, fileNumber, entityFileStatus, groupFileStatus } = await import("@/lib/format/file-rail");
const { entityCardData } = await import("@/lib/og/entity-card-data");
const { groupCardData } = await import("@/lib/og/group-card-data");
const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");
const { staticPageMetadata, SITE_NAME, SITE_TITLE_TEMPLATE } = await import("@/lib/seo/page-metadata");
import type { Card, GroupDetailResponse } from "@/lib/api/types";

afterEach(() => getCardEntity.mockReset());

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8").replace(/\r\n/g, "\n");
const graphemes = (s: string) => Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s));

const RED_LION = "Red Lion | Daily autocompound via Restake";

// ── Names ─────────────────────────────────────────────────────────────

describe("names: full on the page, shortened in titles and cards, never replaced by the handle", () => {
  it("presentationTitle cuts at a word and drops the trailing separator", () => {
    expect(presentationTitle({ display_name: RED_LION, handle: "red-lion-cosmos-yjsle0" })).toBe("Red Lion | Daily autocompound…");
  });

  it("presentationName keeps the whole name, for the page's headers (they wrap)", () => {
    expect(presentationName({ display_name: RED_LION, handle: "red-lion-cosmos-yjsle0" })).toBe(RED_LION);
  });

  it("on-page headers use the full name; titles, metadata and cards the shortened one", () => {
    for (const f of ["src/components/profile/MemberDetailHeader.tsx", "src/app/(main)/(app)/u/[handle]/articles/page.tsx", "src/app/(main)/(app)/u/[handle]/reviews/page.tsx"]) {
      expect(read(f), f).toMatch(/const name = presentationName\(profile\);/);
    }
    // A validator's search text and the entity card shorten the name after
    // taking an operator's slogan out (operator-search-name.ts), not before.
    for (const f of ["src/lib/og/entity-card-data.ts", "src/lib/og/validator-search-text.ts"]) {
      const src = read(f);
      expect(src, f).toContain("operatorSearchName(");
      expect(src, f).toContain("shortenName(");
    }
    for (const f of ["src/lib/og/entity-metadata.ts", "src/lib/og/post-card-data.ts", "src/lib/og/post-metadata.ts", "src/lib/profile/member-search-text.ts", "src/lib/profile/load-member-subpage.ts", "src/app/(main)/(app)/u/[handle]/opengraph-image.tsx"]) {
      const src = read(f);
      expect(src, f).toContain("presentationTitle(");
      expect(src, f).not.toContain("presentationName(");
    }
  });

  it("the display name gets the invisible-character strip too (F-620)", () => {
    // Code points built from hex: no invisible character in this file.
    const zwsp = String.fromCodePoint(0x200b);
    const bom = String.fromCodePoint(0xfeff);
    const filler = String.fromCodePoint(0x3164);
    expect(presentationName({ display_name: `An${zwsp}vil${bom}`, handle: "anvil" })).toBe("Anvil");
    // A name that is only invisible characters falls back to the handle.
    expect(presentationName({ display_name: `${filler}${zwsp}`, handle: "anvil" })).toBe("ANVIL");
    expect(presentationTitle({ display_name: `${zwsp}${RED_LION}`, handle: "x" })).toBe("Red Lion | Daily autocompound…");
  });

  it("a cut that ends on a separator drops it before the ellipsis", () => {
    // The word cut lands right after " |".
    expect(shortenName("Alpha Beta Gamma Delta | Epsilon Zeta Eta")).toBe("Alpha Beta Gamma Delta…");
    // A hard cut that ends on a hyphen.
    expect(shortenName(`${"a".repeat(30)}-${"b".repeat(10)}`)).toBe(`${"a".repeat(30)}…`);
  });

  it("leaves a name of up to 32 characters whole", () => {
    const at32 = "Anvil Validator Services Group 1";
    expect(at32).toHaveLength(32);
    expect(presentationTitle({ display_name: at32, handle: "anvil" })).toBe(at32);
    expect(presentationTitle({ display_name: "Anvil", handle: "anvil" })).toBe("Anvil");
  });

  it("a long name with no space in reach is cut hard, still within 32 characters", () => {
    const out = shortenName("a".repeat(40));
    expect(out).toBe(`${"a".repeat(31)}…`);
    expect(graphemes(out)).toHaveLength(PRESENTATION_NAME_MAX);
  });

  it("never splits an emoji or a flag", () => {
    const flag = String.fromCodePoint(0x1f1e9, 0x1f1ea); // one flag, two code points
    const name = `${"b".repeat(30)}${flag}${"c".repeat(10)}`;
    const out = shortenName(name);
    expect(graphemes(out).length).toBeLessThanOrEqual(PRESENTATION_NAME_MAX);
    expect(out).toBe(`${"b".repeat(30)}${flag}…`);
  });

  it("keeps the member rules: an email-shaped name still falls back to the handle, with its strip", () => {
    expect(presentationName({ display_name: "jo@example.com", handle: "jo-welds" })).toBe("JO-WELDS");
    // F-620's strip still runs on that path.
    const zwsp = String.fromCodePoint(0x200b);
    expect(presentationName({ display_name: "", handle: `jo${zwsp}-welds` })).toBe("JO-WELDS");
    expect(presentationName({ display_name: "", handle: "" })).toBe("MEMBER");
  });

  it("a validator's title and share title use its name without the slogan, never the slug", async () => {
    getCardEntity.mockResolvedValue({ name: RED_LION, handle: "red-lion-cosmos-yjsle0", bio: "", crest: { background_kind: "tier", background_value: "neutral" }, stats: [], links: { self: "/v/red-lion-cosmos-yjsle0" } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: "red-lion-cosmos-yjsle0", kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toEqual({ absolute: "Red Lion: validator · Blue Collar Crypto" });
    expect(meta.openGraph?.title).toBe("Red Lion: validator");
  });
});

// ── The file line ─────────────────────────────────────────────────────

describe("the file line comes from the record, as the page's FileRail shows it", () => {
  it("number and status", () => {
    expect(fileNumber(7)).toBe("0007");
    expect(fileNumber(7357)).toBe("7357");
    expect(entityFileStatus(false)).toBe("UNCLAIMED");
    expect(entityFileStatus(true)).toBe("OPEN");
    expect(fileLine(7357, "unclaimed")).toBe("FILE 7357 // UNCLAIMED");
    for (const type of ["hall", "user", "validator", "system"] as const) {
      expect((["open", "closed", "secret"] as const).map((privacy) => groupFileStatus({ type, privacy }))).toEqual(["OPEN", "CLOSED", "SECRET"]);
    }
    // Everyone reads an NFT collection's page, and nobody approves anyone.
    expect(groupFileStatus({ type: "nft", privacy: "closed" })).toBe("OPEN");
  });

  const card = (over: Partial<Card>): Card =>
    ({
      id: 7357,
      name: RED_LION,
      handle: "red-lion-cosmos-yjsle0",
      is_claimed: false,
      reputation_tier_label: "Neutral",
      trust_score: 50,
      reputation_score: 50,
      crest: { initials: "RL", monogram_color: "#2a2357" },
      onchain_signals: null,
      ...over,
    }) as unknown as Card;

  it("an entity's share card: its own number and claim status, and its name", () => {
    const data = entityCardData(card({}), "VALIDATOR");
    expect(data.fileLine).toBe("FILE 7357 // UNCLAIMED");
    expect(data.name).toBe("Red Lion | Daily autocompound…");
    expect(entityCardData(card({ id: 42, is_claimed: true }), "VALIDATOR").fileLine).toBe("FILE 0042 // OPEN");
  });

  // The share card prints what the page prints: the server's number and
  // tier, whatever `score_state` says (Phillip, 2026-12-15). One builder
  // serves /v, /p and /c, so this covers all three.
  const chipTexts = (c: Card) => entityCardData(c, "VALIDATOR").chips.map((chip) => chip.text);

  it.each([
    ["unscored", "unscored"],
    ["scored", "scored"],
    ["null (could not tell)", null],
  ] as const)("%s: the tier chip, then REP and the server's number", (_label, state) => {
    const texts = chipTexts(card({ score_state: state, trust_score: 61, reputation_score: 61 }));
    expect(texts).toEqual(["Neutral", "REP 61"]);
    expect(texts).not.toContain("No score yet");
  });

  it("a locked-out validator's chip says so", () => {
    const texts = chipTexts(card({ onchain_signals: { status: "jailed" } as NonNullable<Card["onchain_signals"]> }));
    expect(texts).toContain("LOCKED OUT");
  });

  it("absent (an older build): the same", () => {
    expect(chipTexts(card({}))).toEqual(["Neutral", "REP 50"]);
  });

  it("a community's share card: its number and privacy", () => {
    const group = { id: 12, name: "Akash Hall", slug: "akash-hall", type: "hall", privacy: "closed", member_count: 3, verification: null, chain_tag: null } as unknown as GroupDetailResponse;
    expect(groupCardData(group).fileLine).toBe("FILE 0012 // CLOSED");
  });

  it("the pages and the cards read the same helper", () => {
    expect(read("src/components/entity/EntityProfile.tsx")).toContain("fileNumber={fileNumber(card.id)}\n        status={entityFileStatus(card.is_claimed)}");
    expect(read("src/components/groups/GroupDetailShell.tsx")).toContain("fileNumber={fileNumber(group.id)}\n        status={groupFileStatus(group)}");
    const image = read("src/lib/og/card-image.tsx");
    // The old fixed line was JSX: <span>FILE 0001 {"//"} OPEN</span>.
    expect(image).not.toMatch(/<span>FILE \d{4}/);
    expect(image).toContain("{data.fileLine !== null && <span>{data.fileLine}</span>}");
  });
});

// ── The card's ink ────────────────────────────────────────────────────

describe("the share card's words are readable ink; the tier colour stays on the edges", () => {
  const image = read("src/lib/og/card-image.tsx");

  it("chip text is INK_HI for every chip, the tier colour only edges the accent chip", () => {
    expect(image).toContain("border: `2px solid ${chip.accent ? data.monogramColor : EDGE}`,\n                      color: INK_HI,");
    expect(image).not.toMatch(/color: chip\.accent \? data\.monogramColor/);
  });

  it("the crest's initials are INK_MUTED, not the monogram colour", () => {
    const initials = image.slice(image.indexOf("fontSize: 170"), image.indexOf("{data.initials}"));
    expect(initials).toContain("color: INK_MUTED,");
    expect(initials).not.toContain("color: data.monogramColor");
  });
});

// ── Page metadata ─────────────────────────────────────────────────────

describe("fixed pages carry share tags", () => {
  it("staticPageMetadata repeats title and description into Open Graph and Twitter", () => {
    const m = staticPageMetadata({ title: "Members", description: "People.", path: "/members" });
    expect(m).toEqual({
      // The subject alone: the root template adds the site name to <title>.
      // `template` is carried so a LAYOUT using this keeps it for its children.
      title: { default: "Members", template: SITE_TITLE_TEMPLATE },
      description: "People.",
      alternates: { canonical: "/members" },
      openGraph: {
        title: "Members",
        description: "People.",
        url: "/members",
        siteName: "Blue Collar Crypto",
        type: "website",
        // A page's openGraph replaces the root's whole, so the root image is named.
        images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Blue Collar Crypto: the Floor" }],
      },
      twitter: { card: "summary_large_image", title: "Members", description: "People.", images: ["/twitter-image"] },
    });
  });

  it("a title that already names the site is absolute, so the template cannot brand it twice", () => {
    const m = staticPageMetadata({ title: "Blue Collar Crypto — Reputation you can't buy", description: "D", path: "/", absoluteTitle: true });
    expect(m.title).toEqual({ absolute: "Blue Collar Crypto — Reputation you can't buy" });
    // og:title / twitter:title stay the plain string: Next never templates them here.
    expect(m.openGraph?.title).toBe("Blue Collar Crypto — Reputation you can't buy");
    expect(m.twitter?.title).toBe("Blue Collar Crypto — Reputation you can't buy");
  });

  it("a route with its own image file names none, so its file's card shows", () => {
    const m = staticPageMetadata({ title: "T", description: "D", path: "/for-validators", ownShareImage: true });
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.twitter).not.toHaveProperty("images");
    expect(read("src/app/(main)/(app)/(info)/for-validators/page.tsx")).toContain('path: "/for-validators", ownShareImage: true');
  });

  it("the named image is the root share card, with the same alt", () => {
    expect(read("src/app/opengraph-image.tsx")).toContain('export const alt = "Blue Collar Crypto: the Floor";');
  });

  const PAGES: ReadonlyArray<[string, string, string]> = [
    // Guests and link previews get /welcome at "/" (middleware rewrite).
    ["src/app/(main)/(marketing)/welcome/page.tsx", "Reputation you can’t buy · Blue Collar Crypto", "/"],
    ["src/app/(main)/(app)/page.tsx", "The Floor", "/"],
    ["src/app/(main)/(app)/members/layout.tsx", "Members", "/members"],
    // A nested route under a metadata layout needs its own, or it inherits the parent's canonical.
    ["src/app/(main)/(app)/members/mentors/layout.tsx", "Mentors", "/members/mentors"],
    ["src/app/(auth)/login/page.tsx", "Sign in", "/login"],
    ["src/app/(auth)/signup/page.tsx", "Create an account", "/signup"],
    // The Explore titles agree with the section's h1, "Explore" (EXPLORE_SECTION.title).
    ["src/app/(main)/(app)/explore/projects/page.tsx", "Explore projects", "/explore/projects"],
  ];
  for (const [file, title, path] of PAGES) {
    it(`${path}: its own title, through staticPageMetadata`, () => {
      const src = read(file);
      // METADATA: the pages that leave search while they're empty hand it on
      // from generateMetadata (lib/seo/empty-pages).
      expect(src).toMatch(/(export const metadata|const METADATA) = staticPageMetadata\(\{/);
      expect(src).toContain(`title: "${title}",`);
      expect(src).toContain(`path: "${path}",`);
    });
  }

  it("/communities and Explore's group tabs each get their own title and canonical", () => {
    // Communities lists one kind of group now: one title, one canonical.
    const src = read("src/app/(main)/(app)/communities/page.tsx");
    expect(src).toMatch(/export const metadata: Metadata = staticPageMetadata\(\{\s+title: COMMUNITIES_SECTION\.title,\s+description: "Communities started by members [^"]+",\s+path: "\/communities",/);
    expect(src).not.toMatch(/generateMetadata/);
    // Each of Explore's group tabs names its list, from its own entry.
    for (const [file, list] of [
      ["src/app/(main)/(app)/explore/page.tsx", "halls"],
      ["src/app/(main)/(app)/explore/validator-communities/page.tsx", "delegators"],
      ["src/app/(main)/(app)/explore/creators/page.tsx", "holders"],
    ] as const) {
      expect(read(file), file).toMatch(
        new RegExp(`staticPageMetadata\\(\\{\\s+title: EXPLORE_GROUP_LISTS\\.${list}\\.title,\\s+description: EXPLORE_GROUP_LISTS\\.${list}\\.description,\\s+path: EXPLORE_GROUP_LISTS\\.${list}\\.path,`),
      );
    }
  });

  it("/members/mentors has its own metadata, not /members'", async () => {
    const metadata = await (await import("@/app/(main)/(app)/members/mentors/layout")).generateMetadata();
    expect(metadata.alternates?.canonical).toBe("/members/mentors");
    expect(metadata.openGraph?.url).toBe("/members/mentors");
    expect(metadata.title).toEqual({ default: "Mentors", template: SITE_TITLE_TEMPLATE });
  });

  it("the members metadata names the filters the page has", async () => {
    const { metadata } = await import("@/app/(main)/(app)/members/layout");
    expect(metadata.description).toContain("Filter by role, or by who has verified an X account, a GitHub account or a wallet.");
    expect(metadata.openGraph?.title).toBe("Members");
  });

  it("the root sets share defaults and a site-wide share image", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toMatch(/openGraph: \{ title: SITE_NAME, description: SITE_DESCRIPTION, siteName: SITE_NAME, type: "website" \}/);
    expect(layout).toMatch(/twitter: \{ card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION \}/);
    expect(read("src/app/opengraph-image.tsx")).toMatch(/renderGenericCard\(await loadBrandFonts\(\)\)/);
    expect(read("src/app/twitter-image.tsx")).toContain('export { default } from "./opengraph-image";');
  });
});

// ── The title template ────────────────────────────────────────────────

describe("one title template, no double brand (F-673)", () => {
  it("the root layout sets title.default and title.template from the shared constant", () => {
    // The middle dot the hand-written suffixes used, so rendered titles read as before.
    expect(SITE_TITLE_TEMPLATE).toBe("%s · Blue Collar Crypto");
    expect(SITE_TITLE_TEMPLATE.replace("%s", "Members")).toBe(`Members · ${SITE_NAME}`);
    expect(read("src/app/layout.tsx")).toContain("title: { default: SITE_NAME, template: SITE_TITLE_TEMPLATE },");
  });

  it("staticPageMetadata: `default` takes the parent's template, `template` is handed on; absolute skips both", () => {
    const m = staticPageMetadata({ title: "Members", description: "D", path: "/members" });
    const t = m.title as { default?: string; template?: string; absolute?: string };
    expect(t.default).toBe("Members");
    expect(t.template).toBe(SITE_TITLE_TEMPLATE);
    expect(t).not.toHaveProperty("absolute");
    const a = staticPageMetadata({ title: "Brand — slogan", description: "D", path: "/", absoluteTitle: true });
    expect(a.title).toEqual({ absolute: "Brand — slogan" });
  });

  // Next stashes each non-leaf segment's RESOLVED title template for the
  // segments below it (resolve-metadata.js, accumulateMetadata). A
  // plain-string or { absolute } title resolves with `template: null`, so a
  // layout titled that way clears the root template for every child route:
  // /explore/projects rendered "Explore projects" with no brand (review of
  // #567). Every layout that sets a title must carry the template on.
  const TITLED_LAYOUTS: ReadonlyArray<[string, () => Promise<{ metadata: Metadata }>]> = [
    ["src/app/(main)/(app)/communities/new/layout.tsx", () => import("@/app/(main)/(app)/communities/new/layout")],
    ["src/app/(main)/(app)/members/layout.tsx", () => import("@/app/(main)/(app)/members/layout")],
    ["src/app/(main)/(app)/members/mentors/layout.tsx", async () => ({ metadata: await (await import("@/app/(main)/(app)/members/mentors/layout")).generateMetadata() })],
    ["src/app/(auth)/auth-error/layout.tsx", () => import("@/app/(auth)/auth-error/layout")],
    ["src/app/(auth)/login/two-factor/layout.tsx", () => import("@/app/(auth)/login/two-factor/layout")],
    ["src/app/(auth)/reset-password/layout.tsx", () => import("@/app/(auth)/reset-password/layout")],
    ["src/app/(auth)/signout/layout.tsx", () => import("@/app/(auth)/signout/layout")],
    ["src/app/(auth)/signup/complete-profile/layout.tsx", () => import("@/app/(auth)/signup/complete-profile/layout")],
    ["src/app/(auth)/verify-email/layout.tsx", () => import("@/app/(auth)/verify-email/layout")],
    ["src/app/(main)/(app)/messages/layout.tsx", () => import("@/app/(main)/(app)/messages/layout")],
  ];
  it.each(TITLED_LAYOUTS)("%s hands the title template on to its children", async (_file, load) => {
    const { metadata } = await load();
    const title = metadata.title as { default?: string; template?: string | null };
    expect(title.template).toBe(SITE_TITLE_TEMPLATE);
    expect(typeof title.default).toBe("string");
  });

  it("every layout that sets a title is in that list (the root sets the template itself)", () => {
    const layouts = readdirSync(resolve(process.cwd(), "src/app"), { recursive: true })
      .map((p) => `src/app/${String(p).replace(/\\/g, "/")}`)
      .filter((p) => /\/layout\.tsx$/.test(p));
    expect(layouts.length).toBeGreaterThanOrEqual(11);
    expect(read("src/app/layout.tsx")).toContain("template: SITE_TITLE_TEMPLATE");
    const titled = layouts
      .filter((f) => f !== "src/app/layout.tsx")
      .filter((f) => /\btitle:|staticPageMetadata\(/.test(stripComments(read(f), "layout.tsx")))
      .sort();
    expect(titled).toEqual(TITLED_LAYOUTS.map(([file]) => file).sort());
  });

  it("the landing's title names the site itself, so the template adds no second brand", () => {
    const src = read("src/app/(main)/(marketing)/welcome/page.tsx");
    expect(src).toContain('title: "Reputation you can’t buy · Blue Collar Crypto",');
    expect(src).toContain("absoluteTitle: true,");
  });

  // Every route and builder that sets a title. A hand-written suffix here
  // would render "X · Blue Collar Crypto · Blue Collar Crypto".
  const TITLE_SOURCES = [
    "src/app/not-found.tsx",
    "src/app/(auth)/login/page.tsx",
    "src/app/(auth)/signup/page.tsx",
    "src/app/(main)/(app)/(info)/cookies/page.tsx",
    "src/app/(main)/(app)/(info)/privacy/page.tsx",
    "src/app/(main)/(app)/(info)/terms/page.tsx",
    "src/app/(main)/(app)/page.tsx",
    "src/app/(main)/(app)/communities/page.tsx",
    "src/app/(main)/(app)/explore/page.tsx",
    "src/app/(main)/(app)/explore/validators/page.tsx",
    "src/app/(main)/(app)/explore/validator-communities/page.tsx",
    "src/components/communities/explore-group-lists.ts",
    "src/app/(main)/(app)/explore/projects/page.tsx",
    "src/app/(main)/(app)/explore/creators/page.tsx",
    "src/app/(main)/(app)/members/layout.tsx",
    "src/app/(main)/(app)/members/mentors/layout.tsx",
    "src/app/(main)/(app)/search/page.tsx",
    "src/app/(main)/(app)/t/[tag]/page.tsx",
    "src/app/(main)/(app)/u/[handle]/page.tsx",
    "src/app/(main)/(app)/u/[handle]/about/edit/page.tsx",
    "src/app/(main)/(app)/v/[slug]/a/[id]/page.tsx",
    "src/app/(main)/(app)/(info)/for-validators/page.tsx",
    "src/lib/og/entity-metadata.ts",
    "src/lib/og/group-metadata.ts",
    "src/lib/og/post-metadata.ts",
    "src/lib/profile/load-member-subpage.ts",
    "src/lib/seo/page-metadata.ts",
  ];
  it.each(TITLE_SOURCES)("%s writes no brand suffix into a title", (file) => {
    const src = read(file);
    expect(src).not.toContain("· Blue Collar Crypto");
    // A title string that names the site must be absolute (the post
    // builder's "Name on Blue Collar Crypto"), never a plain string.
    for (const m of src.matchAll(/title: ([`"][^`"\n]*Blue Collar Crypto[^`"\n]*[`"])/g)) {
      expect(src, `${file}: ${m[1]} must be { absolute }`).toContain(`{ absolute: ${m[1]} }`);
    }
  });
});
