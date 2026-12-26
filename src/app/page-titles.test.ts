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
 *   - exports a `metadata` that sets a top-level `title`, or a
 *     `generateMetadata` (its body is not read: it is how a page names a
 *     record), or
 *   - sits under a `layout.tsx` (below `src/app`, so not the root layout,
 *     whose default title is the site name) whose `metadata` does.
 * "Sets a title" is read from the syntax tree, not matched as text: a
 * description-only `metadata`, or one whose only `title` sits inside
 * `openGraph`, names the share card but leaves the tab on the site name, and
 * must not count.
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

import ts from "typescript";

import { removeComments } from "@/app/source-comments.testing";

/** Pages that never render a document, with the reason. */
const EXEMPT: Readonly<Record<string, string>> = {
  "src/app/(main)/(app)/u/me/page.tsx": "redirects every request (to the sign-in page or to the viewer's own profile); it renders no document",
  "src/app/(main)/(app)/explore/creators/groups/page.tsx": "redirects every request to NFT Collections (/explore/creators); it renders no document",
};

/** Fewer pages than this means the scan stopped matching, not that the app shrank. */
const PAGE_FLOOR = 50;

/**
 * Whether a source file's exports give its route a tab title: a `metadata`
 * object literal with a top-level `title` key, a `metadata` built by
 * `staticPageMetadata(...)` (which always sets one), or a `generateMetadata`
 * function (a dynamic title, not read).
 */
export function exportsTitle(source: string, fileName: string): boolean {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const exported = (node: ts.Node) =>
    ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  for (const stmt of file.statements) {
    if (ts.isFunctionDeclaration(stmt) && exported(stmt) && stmt.name?.text === "generateMetadata") return true;
    if (!ts.isVariableStatement(stmt) || !exported(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.initializer === undefined) continue;
      if (decl.name.text === "generateMetadata") return true;
      if (decl.name.text !== "metadata") continue;
      // `{ ... } satisfies Metadata` and `as Metadata` wrap the same literal.
      let init: ts.Expression = decl.initializer;
      while (ts.isSatisfiesExpression(init) || ts.isAsExpression(init)) init = init.expression;
      if (ts.isCallExpression(init) && ts.isIdentifier(init.expression)) return init.expression.text === "staticPageMetadata";
      if (ts.isObjectLiteralExpression(init)) {
        return init.properties.some(
          (p) =>
            (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) &&
            (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
            p.name.text === "title",
        );
      }
    }
  }
  return false;
}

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
      if (exportsTitle(read(layout), layout)) found.push(layout);
    }
    dir = posix.dirname(dir);
  }
  return found;
}

function hasTitle(page: string): boolean {
  return exportsTitle(read(page), page) || titledAncestors(page).length > 0;
}

describe("page titles", () => {
  it("finds the pages (the scan has not stopped matching)", () => {
    expect(PAGES.length).toBeGreaterThanOrEqual(PAGE_FLOOR);
  });

  describe("what counts as a title", () => {
    const has = (src: string) => exportsTitle(src, "probe.tsx");
    it.each([
      ["a plain string title", 'export const metadata: Metadata = { title: "Watching" };'],
      ["a title object with the template", 'export const metadata: Metadata = { title: { default: "A", template: T } };'],
      ["staticPageMetadata", 'export const metadata = staticPageMetadata({ title: "A", description: "d", path: "/a" });'],
      ["a satisfies-wrapped literal", 'export const metadata = { title: "A" } satisfies Metadata;'],
      ["generateMetadata, async function", "export async function generateMetadata() { return {}; }"],
      ["generateMetadata, const", "export const generateMetadata = async () => ({});"],
    ])("counts %s", (_name, src) => {
      expect(has(src)).toBe(true);
    });

    it.each([
      ["a description-only metadata", 'export const metadata: Metadata = { description: "d" };'],
      ["a robots-only metadata", "export const metadata: Metadata = { robots: { index: false } };"],
      ["a title only inside openGraph", 'export const metadata: Metadata = { openGraph: { title: "Share title" } };'],
      ["a title only inside twitter", 'export const metadata: Metadata = { twitter: { title: "Share title" } };'],
      ["a title in a comment", '// title: "x"\nexport const metadata: Metadata = { robots: { index: false } };'],
      ["a metadata that is not exported", 'const metadata = { title: "A" };'],
      ["no metadata at all", "export default function Page() { return null; }"],
    ])("does not count %s", (_name, src) => {
      expect(has(src)).toBe(false);
    });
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
