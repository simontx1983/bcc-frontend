// @vitest-environment node
/**
 * A browser that blocks site data throws as soon as `window.localStorage` or
 * `window.sessionStorage` is read. One unguarded read in the header closed
 * the whole site to such a visitor, so every direct use sits in a `try`
 * inside its own function.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/** Uses whose `try` is in the callers. Each caller was read. */
const GUARDED_BY_CALLERS = new Set([
  "src/components/auth/EligibleCommunitiesModal.tsx readStored",
  "src/lib/blog/long-form-handoff.ts readArticleDraft",
]);

function insideTry(node: ts.Node): boolean {
  let child = node;
  for (let up = node.parent; up !== undefined; child = up, up = up.parent) {
    if (ts.isTryStatement(up) && up.tryBlock === child && up.catchClause !== undefined) return true;
    // A `try` around the place where a function is made doesn't cover its later calls.
    if (ts.isFunctionLike(up)) return false;
  }
  return false;
}

function functionName(node: ts.Node): string {
  for (let up = node.parent; up !== undefined; up = up.parent) {
    if (ts.isFunctionDeclaration(up)) return up.name?.text ?? "";
  }
  return "";
}

function storageUses(file: string, text: string): { where: string; safe: boolean }[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const uses: { where: string; safe: boolean }[] = [];
  const visit = (node: ts.Node): void => {
    const names =
      (ts.isIdentifier(node) || ts.isStringLiteral(node)) &&
      (node.text === "localStorage" || node.text === "sessionStorage");
    // `window[name]` over the two names: the read is where the name is used.
    const byName = ts.isElementAccessExpression(node) && node.expression.getText(source) === "window";
    if ((names && ts.isIdentifier(node)) || byName) {
      uses.push({ where: `${file} ${functionName(node)}`, safe: insideTry(node) });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return uses;
}

const FILES = execFileSync(
  "git",
  ["grep", "-lE", "localStorage|sessionStorage", "--", "src", ":!*.test.ts", ":!*.test.tsx", ":!src/test-support"],
  { encoding: "utf-8" },
).split(/\r?\n/).filter((f) => /\.tsx?$/.test(f));

describe("every direct use of browser storage has a safety net", () => {
  it("finds the uses at all", () => {
    const uses = FILES.flatMap((f) => storageUses(f, readFileSync(f, "utf-8")));
    expect(uses.length).toBeGreaterThanOrEqual(60);
    expect(uses.filter((u) => !u.safe && !GUARDED_BY_CALLERS.has(u.where)).map((u) => u.where)).toEqual([]);
  });

  it("notices a use without one, also behind a try that doesn't cover it", () => {
    const bad = `
      function a() { return localStorage.getItem("x"); }
      function b() { try { on(() => window.sessionStorage.clear()); } catch {} }
      function c() { try { x(); } catch { localStorage.clear(); } }
      function d() { for (const n of ["localStorage"]) window[n].clear(); }
    `;
    expect(storageUses("f.ts", bad).map((u) => u.safe)).toEqual([false, false, false, false]);
    expect(storageUses("f.ts", `function e() { try { localStorage.clear(); } catch {} }`)[0]?.safe).toBe(true);
  });
});
