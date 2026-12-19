/**
 * Profile SSR + SEO wiring — the properties that are only visible in source.
 *
 * These assert *contracts between files* (server fetch vs client hook, root
 * metadata vs child metadata, grid fractions vs tile heights) that no single
 * render test can see.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

/**
 * Strip comments before asserting that a term is ABSENT.
 *
 * Several of these files explain in prose exactly which thing they must not
 * do ("never is_in_good_standing", "nothing truncates"), so a raw substring
 * check would fail on the very comment documenting the rule. Presence checks
 * can use the raw source; absence checks go through here.
 */
function code(src: string): string {
  // Every file read here is a .tsx page or layout.
  return stripComments(src, "page.tsx");
}

/** Every file under `dir` whose path matches `pattern`, as repo-relative paths. */
function walk(dir: string, pattern: RegExp): string[] {
  const out: string[] = [];
  for (const name of readdirSync(resolve(process.cwd(), dir))) {
    const rel = `${dir}/${name}`;
    if (statSync(join(process.cwd(), rel)).isDirectory()) out.push(...walk(rel, pattern));
    else if (pattern.test(rel)) out.push(rel);
  }
  return out;
}

const PAGE = read("src/app/(main)/(app)/u/[handle]/page.tsx");
const HOOK = read("src/hooks/useAttestationRoster.ts");
const SEED = read("src/lib/api/anon-seed.ts");
const ENDPOINTS = read("src/lib/api/attestations-endpoints.ts");
const ROSTER = read("src/components/profile/AttestationRoster.tsx");
const LAYOUT = read("src/app/layout.tsx");
const ME = read("src/app/(main)/(app)/u/me/page.tsx");

describe("server-rendered Backing deep links — seed correctness", () => {
  it("seeds ONLY anonymous viewers", () => {
    // The read is token-less and shares a Data-Cache entry across everyone.
    // Handing it to an authed viewer would show them a cache-shared payload
    // in place of their own.
    expect(PAGE).toContain('if (session === null && requested["tab"] === "backing") {');
    expect(PAGE).toContain("getAttestationRosterAnonSeed(");
  });

  it("passes no token to the shared-cache read", () => {
    // There is deliberately no token parameter to get wrong.
    expect(ENDPOINTS).toMatch(/export function getAttestationRosterAnonSeed\(/);
    const fn = ENDPOINTS.slice(ENDPOINTS.indexOf("getAttestationRosterAnonSeed("));
    expect(fn.slice(0, fn.indexOf("}"))).not.toContain("token");
  });

  it("uses the anonymous revalidation policy, not a new number", () => {
    expect(PAGE).toContain("ANON_SSR_REVALIDATE_SECONDS");
  });

  it("server and client agree on the query key inputs", () => {
    // React Query hashes keys structurally, so both callers must pass the
    // same params VALUE. One exported const is how that stays true.
    expect(ENDPOINTS).toContain("export const PROFILE_ROSTER_PARAMS");
    expect(PAGE).toContain("PROFILE_ROSTER_PARAMS");
    expect(ROSTER).toContain("PROFILE_ROSTER_PARAMS");
    // The inline literal the roster used before must be gone.
    expect(ROSTER).not.toContain("{ include_revoked: true }");
  });

  it("carries initialDataUpdatedAt, not initialData alone", () => {
    // initialData alone tells React Query the data is fresh as of NOW, so the
    // 30s staleTime restarts on the client and a 60s-cached payload can look
    // permanently fresh.
    // The seed is the shared copy with its read time and age
    // (lib/api/anon-seed); anon-seed.test.ts and anon-read-cache.test.ts pin
    // the values.
    expect(HOOK).toContain("...anonSeedQueryOptions(seed)");
    expect(SEED).toContain("initialData: seed.data");
    expect(SEED).toContain("initialDataUpdatedAt: () => seedUpdatedAt(seed)");
    expect(PAGE).toMatch(/rosterSeed = withinDeadline\(\s*\(\) =>\s*getAttestationRosterAnonSeed\(/);
  });

  it("an unseeded roster keeps the hook's 30 s stale time (a seed uses its own 60 s window)", () => {
    expect(HOOK).toContain("staleTime: STALE_TIME_MS");
  });

  it("a roster failure cannot take down the profile, and a slow one cannot hold it up", () => {
    const block = PAGE.slice(
      PAGE.indexOf("let rosterSeed"),
      PAGE.indexOf("// §J page title"),
    );
    // Both seed reads are bounded and never reject: a failure, or a read
    // past the deadline, is `undefined` (anon-seed.test.ts pins
    // withinDeadline), and the panel fetches client-side.
    expect(code(block).match(/withinDeadline\(/g)).toHaveLength(2);
    expect(code(block).match(/SEED_DEADLINE_MS/g)).toHaveLength(2);
    // No rethrow, no notFound().
    expect(code(block)).not.toContain("throw");
    // Not awaited: the page streams without them, and each panel waits in
    // its own Suspense (recovery-nudge-mount.test.tsx renders the page with
    // a read that never answers).
    expect(code(block)).not.toContain("await");
  });

  it("does not server-render owner-only panels", () => {
    // The seven settings panels + BlogPanel stay ssr:false so a visitor never
    // downloads the editor code. Only the public default tab is seeded.
    const tabs = read("src/components/profile/ProfileTabs.tsx");
    const dynamicCount = (tabs.match(/ssr: false/g) ?? []).length;
    expect(dynamicCount).toBeGreaterThanOrEqual(8);
    expect(PAGE).not.toContain("PrivacySettingsPanel");
    expect(PAGE).not.toContain("AccountSettingsPanel");
  });
});

describe("indexing — one gate, four surfaces", () => {
  it("root metadata noindexes non-production", () => {
    expect(LAYOUT).toContain("isIndexableEnvironment()");
    expect(LAYOUT).toContain("robots: { index: false, follow: false }");
  });

  it("profile metadata gates on BOTH the environment and the server's indexable", () => {
    expect(PAGE).toContain("isIndexableEnvironment() && profileIsIndexable(profile)");
    // Never derived from flags: non-owners receive [] since trust #902.
    expect(PAGE).not.toContain("isIndexableProfile(profile.flags)");
  });

  it("never uses is_in_good_standing for indexing", () => {
    // Reputation tier, not moderation status — it is false for a legitimate
    // new member on the risky or caution tier.
    const metadata = code(PAGE).slice(0, code(PAGE).indexOf("export default async function"));
    expect(metadata).not.toContain("is_in_good_standing");
  });

  it("no child route overrides the root rule with index: true", () => {
    // A nested `robots: { index: true }` would re-expose a non-production
    // deployment that the root layout had just de-indexed.
    for (const src of [code(PAGE), code(ME), code(LAYOUT)]) {
      expect(src).not.toMatch(/robots:\s*\{[^}]*index:\s*true/);
    }
  });

  it("nor does any other route, layout or metadata builder", () => {
    // Every page.tsx / layout.tsx under src/app, and the builders the
    // routes delegate to. A new `index: true` anywhere fails here.
    const files = [...walk("src/app", /\/(page|layout)\.tsx$/), ...walk("src/lib/og", /\.ts$/), ...walk("src/lib/seo", /\.ts$/), ...walk("src/lib/profile", /\.ts$/)]
      .filter((f) => !/\.test\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(40);
    for (const f of files) {
      expect(stripComments(read(f), "page.tsx"), f).not.toMatch(/index:\s*true/);
    }
  });

  it("the non-content 200s are noindex by metadata (F-673)", () => {
    // Each of these answers HTTP 200 to a crawler without being content.
    for (const f of [
      "src/app/(main)/(app)/search/page.tsx",
      "src/app/(auth)/layout.tsx",
      "src/app/(main)/(app)/communities/new/layout.tsx",
      "src/app/(main)/(app)/c/[slug]/[tokenId]/page.tsx",
    ]) {
      expect(code(read(f)), f).toContain("robots: { index: false, follow: false }");
    }
  });

  it("a profile head for a member the viewer may not see is noindex", () => {
    // The catch block of each generateMetadata: the private and denied
    // states render in place as HTTP 200.
    for (const [f, src] of [
      ["u/[handle]/page.tsx", code(PAGE)],
      ["load-member-subpage.ts", stripComments(read("src/lib/profile/load-member-subpage.ts"), "x.ts")],
    ] as const) {
      const catchBlock = src.slice(src.indexOf("} catch (err) {"), src.indexOf("const name = presentationTitle(profile)"));
      expect(catchBlock, f).toContain("robots: { index: false, follow: false }");
    }
  });

  it("/u/me is de-indexed by metadata, not a robots prefix", () => {
    expect(ME).toContain("robots: { index: false, follow: false }");
  });

  it("emits no JSON-LD for a non-indexable environment or profile", () => {
    expect(PAGE).toMatch(
      /isIndexableEnvironment\(\) && profileIsIndexable\(profile\)[\s\S]{0,80}\? serializeJsonLd/,
    );
  });

  it("does not leak a moderation reason into public metadata", () => {
    const metadata = code(PAGE).slice(0, code(PAGE).indexOf("export default async function"));
    for (const slug of ["suspended", "shadow_limited", "under_review"]) {
      // The words may appear in comments; what must not happen is emitting
      // them into a title, description or any other rendered field.
      expect(metadata).not.toMatch(new RegExp(`(title|description):[^\\n]*${slug}`));
    }
  });
});

// The counts-strip describe was removed with CountsStrip itself: Figma
// Handoff v1 dev note 22 makes the profile header trust-only, with no
// follower counts, so the strip is no longer on this page.

describe("the Message affordance reaches only the profile card", () => {
  // The profile page no longer renders CardFactory (dev note 22), so it no
  // longer passes messagePermissions at all.
  it("is not passed from the profile page", () => {
    expect(PAGE).not.toContain("messagePermissions");
  });

  it("adds nothing to the card view-model", () => {
    // The permission travels as a React prop from a page that already has it.
    expect(read("src/lib/api/types.ts")).not.toContain("messagePermissions");
  });
});
