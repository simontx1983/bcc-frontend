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
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

const getCardEntity = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/card-endpoints", () => ({ getCardEntity: (...a: unknown[]) => getCardEntity(...a) }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const { presentationName, presentationTitle, shortenName, PRESENTATION_NAME_MAX } = await import("@/lib/format");
const { fileLine, fileNumber, entityFileStatus, GROUP_FILE_STATUS } = await import("@/lib/format/file-rail");
const { entityCardData } = await import("@/lib/og/entity-card-data");
const { groupCardData } = await import("@/lib/og/group-card-data");
const { buildEntityMetadata } = await import("@/lib/og/entity-metadata");
const { staticPageMetadata } = await import("@/lib/seo/page-metadata");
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
    for (const f of ["src/components/profile/MemberDetailHeader.tsx", "src/app/(main)/(app)/u/[handle]/about/page.tsx", "src/app/(main)/(app)/u/[handle]/blogs/page.tsx", "src/app/(main)/(app)/u/[handle]/reviews/page.tsx"]) {
      expect(read(f), f).toMatch(/const name = presentationName\(profile\);/);
    }
    for (const f of ["src/lib/og/entity-card-data.ts", "src/lib/og/entity-metadata.ts", "src/lib/og/post-card-data.ts", "src/lib/og/post-metadata.ts", "src/lib/profile/load-member-subpage.ts", "src/app/(main)/(app)/u/[handle]/opengraph-image.tsx"]) {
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

  it("an entity's title and share title use the shortened name, not the slug", async () => {
    getCardEntity.mockResolvedValue({ name: RED_LION, handle: "red-lion-cosmos-yjsle0", bio: "", links: { self: "/v/red-lion-cosmos-yjsle0" } });
    const meta = await buildEntityMetadata({ kind: "validator", slug: "red-lion-cosmos-yjsle0", kindLabel: "Validator", pathPrefix: "/v" });
    expect(meta.title).toBe("Red Lion | Daily autocompound… (@red-lion-cosmos-yjsle0)");
    expect(meta.openGraph?.title).toBe(meta.title);
    expect(String(meta.title)).not.toContain("RED-LION");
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
    expect(GROUP_FILE_STATUS).toEqual({ open: "OPEN", closed: "CLOSED", secret: "SECRET" });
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

  // score_state (credibility audit item 2): the share card agrees with the
  // page. One builder serves /v, /p and /c, so this covers all three.
  const chipTexts = (c: Card) => entityCardData(c, "VALIDATOR").chips.map((chip) => chip.text);

  it("an unscored entity's share card says No score yet, with no REP 50", () => {
    const texts = chipTexts(card({ score_state: "unscored" }));
    expect(texts).toContain("No score yet");
    expect(texts.some((t) => t.startsWith("REP"))).toBe(false);
  });

  it.each([
    ["scored", "scored"],
    ["null (could not tell)", null],
  ] as const)("%s: the share card keeps REP and the number", (_label, state) => {
    const texts = chipTexts(card({ score_state: state }));
    expect(texts).toContain("REP 50");
    expect(texts).not.toContain("No score yet");
  });

  it("absent (an older build): REP and the number", () => {
    expect(chipTexts(card({}))).toContain("REP 50");
  });

  it("a community's share card: its number and privacy", () => {
    const group = { id: 12, name: "Akash Hall", slug: "akash-hall", type: "hall", privacy: "closed", member_count: 3, verification: null, chain_tag: null } as unknown as GroupDetailResponse;
    expect(groupCardData(group).fileLine).toBe("FILE 0012 // CLOSED");
  });

  it("the pages and the cards read the same helper", () => {
    expect(read("src/components/entity/EntityProfile.tsx")).toContain("fileNumber={fileNumber(card.id)}\n        status={entityFileStatus(card.is_claimed)}");
    expect(read("src/components/groups/GroupDetailShell.tsx")).toContain("fileNumber={fileNumber(group.id)}\n        status={GROUP_FILE_STATUS[group.privacy]}");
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
    const m = staticPageMetadata({ title: "Members · Blue Collar Crypto", description: "People.", path: "/members" });
    expect(m).toEqual({
      title: "Members · Blue Collar Crypto",
      description: "People.",
      alternates: { canonical: "/members" },
      openGraph: {
        title: "Members · Blue Collar Crypto",
        description: "People.",
        url: "/members",
        siteName: "Blue Collar Crypto",
        type: "website",
        // A page's openGraph replaces the root's whole, so the root image is named.
        images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Blue Collar Crypto: the Floor" }],
      },
      twitter: { card: "summary_large_image", title: "Members · Blue Collar Crypto", description: "People.", images: ["/twitter-image"] },
    });
  });

  it("a route with its own image file names none, so its file's card shows", () => {
    const m = staticPageMetadata({ title: "T", description: "D", path: "/for-validators", ownShareImage: true });
    expect(m.openGraph).not.toHaveProperty("images");
    expect(m.twitter).not.toHaveProperty("images");
    expect(read("src/app/(main)/(marketing)/for-validators/page.tsx")).toContain('path: "/for-validators", ownShareImage: true');
  });

  it("the named image is the root share card, with the same alt", () => {
    expect(read("src/app/opengraph-image.tsx")).toContain('export const alt = "Blue Collar Crypto: the Floor";');
  });

  const PAGES: ReadonlyArray<[string, string, string]> = [
    // Guests and link previews get /welcome at "/" (middleware rewrite).
    ["src/app/(main)/(marketing)/welcome/page.tsx", "Blue Collar Crypto — Reputation you can't buy", "/"],
    ["src/app/(main)/(app)/page.tsx", "The Floor · Blue Collar Crypto", "/"],
    ["src/app/(main)/(app)/members/layout.tsx", "Members · Blue Collar Crypto", "/members"],
    // A nested route under a metadata layout needs its own, or it inherits the parent's canonical.
    ["src/app/(main)/(app)/members/mentors/layout.tsx", "Mentors · Blue Collar Crypto", "/members/mentors"],
    ["src/app/(auth)/login/page.tsx", "Sign in · Blue Collar Crypto", "/login"],
    ["src/app/(auth)/signup/page.tsx", "Create an account · Blue Collar Crypto", "/signup"],
    ["src/app/(main)/(app)/explore/layout.tsx", "Validators · Blue Collar Crypto", "/explore"],
    ["src/app/(main)/(app)/explore/projects/page.tsx", "Projects · Blue Collar Crypto", "/explore/projects"],
    ["src/app/(main)/(app)/explore/creators/page.tsx", "NFT Collections · Blue Collar Crypto", "/explore/creators"],
  ];
  for (const [file, title, path] of PAGES) {
    it(`${path}: its own title, through staticPageMetadata`, () => {
      const src = read(file);
      expect(src).toMatch(/export const metadata = staticPageMetadata\(\{/);
      expect(src).toContain(`title: "${title}",`);
      expect(src).toContain(`path: "${path}",`);
    });
  }

  it("/communities: the All tab and the Halls tab each get their own title and canonical", () => {
    const src = read("src/app/(main)/(app)/communities/page.tsx");
    expect(src).toMatch(/export async function generateMetadata\(\{ searchParams \}: PageProps\): Promise<Metadata>/);
    expect(src).toMatch(/if \(params\.tab === "halls"\) \{\s+return staticPageMetadata\(\{\s+title: "Halls · Blue Collar Crypto",/);
    expect(src).toContain("path: HALLS_TAB_HREF,");
    expect(src).toMatch(/title: "Communities · Blue Collar Crypto",\s+description: COMMUNITIES_SECTION\.lede,\s+path: "\/communities",/);
  });

  it("/members/mentors has its own metadata, not /members'", async () => {
    const { metadata } = await import("@/app/(main)/(app)/members/mentors/layout");
    expect(metadata.alternates?.canonical).toBe("/members/mentors");
    expect(metadata.openGraph?.url).toBe("/members/mentors");
    expect(metadata.title).toBe("Mentors · Blue Collar Crypto");
  });

  it("the members metadata is the members page's own lede", async () => {
    const { metadata } = await import("@/app/(main)/(app)/members/layout");
    const { MEMBERS_SECTION } = await import("@/app/(main)/(app)/members/members-tabs");
    expect(metadata.description).toBe(MEMBERS_SECTION.lede);
    expect(metadata.openGraph?.title).toBe("Members · Blue Collar Crypto");
  });

  it("the root sets share defaults and a site-wide share image", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toMatch(/openGraph: \{ title: SITE_NAME, description: SITE_DESCRIPTION, siteName: SITE_NAME, type: "website" \}/);
    expect(layout).toMatch(/twitter: \{ card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION \}/);
    expect(read("src/app/opengraph-image.tsx")).toMatch(/renderGenericCard\(await loadBrandFonts\(\)\)/);
    expect(read("src/app/twitter-image.tsx")).toContain('export { default } from "./opengraph-image";');
  });
});
