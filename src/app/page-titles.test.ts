/**
 * Every page must say what it is: a tab title, a history entry and the
 * page announcement a screen reader gives on navigation.
 *
 * ## The failure this replaces
 *
 * 23 routes (the messages screens, notifications, watching, disputes, the
 * admin screens, and most of the sign-in recovery steps) exported no
 * `metadata` and sat under no layout that did, so every tab read just
 * "Blue Collar Crypto". Nothing failed, so nothing noticed: a new page
 * added without a title looked identical to a finished one.
 *
 * ## The rule
 *
 * Every `page.tsx` under `src/app` either
 *   - exports `metadata` or `generateMetadata` itself, or
 *   - sits under a `layout.tsx` (below `src/app`, so not the root layout,
 *     whose default title is the site name) that exports metadata which
 *     sets a title.
 * Client pages cannot export metadata, which is why a client page gets a
 * small server `layout.tsx` beside it. A layout that sets a title MUST carry
 * the root template on, or it clears the brand from every route below it;
 * `share-previews.test.ts` checks that for every titled layout.
 *
 * Titles of private pages are fixed words, never a name, handle or id; that
 * is a review rule, not something a source scan can see.
 *
 * Pages are found, not listed (`git ls-files`, tracked and untracked, so a
 * page that is not committed yet is judged too). `EXEMPT` is for a page that
 * never renders (a redirect-only route); each entry carries its reason.
 */

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, posix, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { removeComments } from "@/app/source-comments.testing";

/** Pages that never render a document, with the reason. Empty today: every page is titled. */
const EXEMPT: Readonly<Record<string, string>> = {};

/** Fewer pages than this means the scan stopped matching, not that the app shrank. */
const PAGE_FLOOR = 50;

const EXPORTS_METADATA = /\bexport\s+(?:const\s+metadata\b|const\s+generateMetadata\b|(?:async\s+)?function\s+generateMetadata\b)/;
const SETS_TITLE = /\btitle\b|\bstaticPageMetadata\b/;

function read(rel: string): string {
  return removeComments(readFileSync(resolve(process.cwd(), rel), "utf-8"), rel);
}

/** Tracked and untracked source files under src/app, forward-slashed. */
function appFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--", "src/app"], {
    encoding: "utf-8",
    cwd: process.cwd(),
  });
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s !== "");
}

const FILES = appFiles();
const PAGES = FILES.filter((f) => posix.basename(f) === "page.tsx");
const LAYOUTS = FILES.filter((f) => posix.basename(f) === "layout.tsx" && f !== "src/app/layout.tsx");

/** The titled layouts between a page and src/app, nearest first. */
function titledAncestors(page: string): string[] {
  const found: string[] = [];
  let dir = posix.dirname(page);
  while (dir !== "src/app" && dir !== "." && dir !== dirname(dir)) {
    const layout = `${dir}/layout.tsx`;
    if (LAYOUTS.includes(layout)) {
      const src = read(layout);
      if (EXPORTS_METADATA.test(src) && SETS_TITLE.test(src)) found.push(layout);
    }
    dir = posix.dirname(dir);
  }
  return found;
}

function hasTitle(page: string): boolean {
  return EXPORTS_METADATA.test(read(page)) || titledAncestors(page).length > 0;
}

describe("page titles", () => {
  it("finds the pages (the scan has not stopped matching)", () => {
    expect(PAGES.length).toBeGreaterThanOrEqual(PAGE_FLOOR);
  });

  it("gives every page a title, itself or through a layout", () => {
    const untitled = PAGES.filter((p) => !(p in EXEMPT) && !hasTitle(p));
    expect(untitled, `pages with no title (add a metadata export, or a server layout.tsx for a client page):\n${untitled.join("\n")}`).toEqual([]);
  });

  it("keeps every exemption honest: the page exists and still lacks a title", () => {
    for (const page of Object.keys(EXEMPT)) {
      expect(PAGES, `${page} is exempt but is not a page`).toContain(page);
      expect(hasTitle(page), `${page} is exempt but has a title: remove the exemption`).toBe(false);
      expect(EXEMPT[page], `${page} needs a reason`).not.toBe("");
    }
  });
});
