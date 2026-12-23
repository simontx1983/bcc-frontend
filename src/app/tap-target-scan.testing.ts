/**
 * The tap-target source scan shared by the 44px tests (F-440, F-317).
 *
 * jsdom does no layout, so a rendered test cannot measure a tap target and
 * Tailwind classes are only strings until build time. These tests read the
 * source instead: every interactive opening tag they cover must carry one
 * of the two 44px mechanisms in MECHANISM. Test-only: imported by
 * *.test.ts(x) files, never by shipped code (same convention as
 * source-tree.testing.ts).
 *
 * Lifted out of f440-tap-targets.test.ts unchanged, so the F-317 scan
 * reuses it instead of keeping a second copy (§11).
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import ts from "typescript";

import { SRC_ROOT } from "@/app/source-tree.testing";
import { BUTTON_ROLE, BUTTON_SIZE, type ButtonRole } from "@/components/ui/button-roles";

/**
 * The opening tag starting at `start` ("<button …>"), up to the first `>`
 * outside any `{…}`, string, template literal or comment. A plain regex
 * stops at the `>` of `onClick={() => …}`, and the JSX comments in these
 * tags contain apostrophes.
 */
export function openTagAt(src: string, start: number): string {
  const stack: string[] = [];
  for (let i = start + 1; i < src.length; i++) {
    const c = src[i];
    const top = stack[stack.length - 1];
    if (top === '"' || top === "'") {
      if (c === top) stack.pop();
      continue;
    }
    if (top === "`") {
      if (c === "`") stack.pop();
      else if (c === "$" && src[i + 1] === "{") {
        stack.push("{");
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl === -1 ? src.length : nl;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const close = src.indexOf("*/", i + 2);
      i = close === -1 ? src.length : close + 1;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") stack.push(c);
    else if (c === "{") stack.push("{");
    else if (c === "}") stack.pop();
    else if (c === ">" && stack.length === 0) return src.slice(start, i + 1);
  }
  throw new Error(`unterminated tag at ${start}`);
}

/**
 * Every `<tag …>` opening tag in `src`, in source order. `FocusOnClickLink`
 * is a next/link that moves focus when followed (a filter's CLEAR), so it's
 * a link to scan like `Link`.
 */
export function openTags(src: string, tag: "button" | "select" | "input" | "Link" | "FocusOnClickLink"): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}[\\s>]`, "g");
  for (let m = re.exec(src); m !== null; m = re.exec(src)) {
    const t = openTagAt(src, m.index);
    // A bare `<select>` is prose in a comment ("not a native <select>");
    // every real control here carries attributes (type=, onChange=, …).
    if (t !== `<${tag}>`) out.push(t);
  }
  return out;
}

/**
 * The two 44px mechanisms —
 *   - a real 44px box: `min-h-[44px]`, `min-h-11` or `h-11`, or
 *   - HIT_AREA_44 (feed/hitArea.ts): an invisible 44×44 ::before, for small
 *     controls whose look must not change.
 */
export const MECHANISM = /min-h-\[44px\]|\bmin-h-11\b|\bh-11\b|\bHIT_AREA_44\b/;

/**
 * Every class string a tag's `className` can produce, one per branch.
 *
 * The expression is read with the TypeScript compiler, never as text, so a
 * role named in one branch, or anywhere else in the tag (an aria-label, a
 * comment), credits only the branch it is in (A9 phase 3, the review agent
 * and support agent 7 on #532). What it follows:
 *   - strings and templates, `a + b`, `cond ? a : b`, `cond && a`, `a || b`,
 *     and `cn(…)` / `clsx(…)` / `classNames(…)` / `twMerge(…)`;
 *   - the button roles, resolved to their real classes from the module
 *     (`BUTTON_ROLE.x`, `buttonRoleClass("x", …)` for each role its first
 *     argument can be, `BUTTON_SIZE`). A name that isn't a role throws;
 *   - `const` class constants in the same file or imported from one of ours
 *     (`import { X as Y } from "…"`), concatenated ones included, and their
 *     properties (`S.box`, `MAP[key]`, which is every value in the map).
 *     Each constant's branch keeps its name too, so `HIT_AREA_44` still
 *     reads as itself.
 *
 * What it can't see, and so leaves as the expression's own text:
 *   - a class built by any other function call (the Vouch / Back / Report
 *     cluster's `buttonClassFor`);
 *   - a namespace import (`import * as S` … `S.box`);
 *   - a `let`, which can be reassigned;
 *   - a prop passed in from a caller (`className={className}`).
 * A tag with no `className` is one empty branch: it has no classes, so
 * nothing else in the tag (a comment, an aria-label) can credit it.
 */
export function classBranches(tag: string, src: string, abs?: string): string[] {
  const closed = tag.endsWith("/>") ? tag : `${tag.slice(0, -1)} />`;
  const sf = ts.createSourceFile("tag.tsx", `const __tag = ${closed};`, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let init: ts.JsxAttributeValue | undefined;
  let found = false;
  const visit = (n: ts.Node): void => {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === "className") {
      init = n.initializer;
      found = true;
      return;
    }
    if (!found) ts.forEachChild(n, visit);
  };
  visit(sf);
  if (!found) return [""];
  if (init === undefined) return [""];
  if (ts.isStringLiteral(init)) return [init.text];
  if (ts.isJsxExpression(init) && init.expression !== undefined) {
    return branchesOf(init.expression, sf, scopeOf(src, abs ?? "fixture.tsx"), 0);
  }
  return [init.getText(sf)];
}

/** True when every branch of the tag's `className` matches `re`. */
export function onEveryBranch(tag: string, src: string, re: RegExp, abs?: string): boolean {
  return classBranches(tag, src, abs).every((b) => re.test(b));
}

/**
 * The tag's classes, every branch joined: true for a pattern if ANY branch
 * has it (a small font in one branch is still a small font). To credit a
 * tag (a 44px box, a role), use onEveryBranch instead.
 */
export function classesOf(tag: string, src: string, abs?: string): string {
  return [tag, ...classBranches(tag, src, abs)].join(" ");
}

/** Past this many branches, the rest are dropped (a guard, never reached in src/). */
const MAX_BRANCHES = 64;
const product = (a: string[], b: string[]): string[] =>
  a.flatMap((x) => b.map((y) => `${x} ${y}`.trim())).slice(0, MAX_BRANCHES);

interface Scope {
  readonly sf: ts.SourceFile;
  readonly abs: string;
  /** Every `const` initializer in the file, by name (the first one wins). */
  readonly consts: ReadonlyMap<string, ts.Expression>;
  /** Named imports: local name → [module specifier, exported name]. */
  readonly imports: ReadonlyMap<string, readonly [string, string]>;
}

const scopes = new Map<string, Scope>();
function scopeOf(src: string, abs: string): Scope {
  // The whole source: two files (or two fixtures) that share a path, a
  // length and a prefix must not share a scope.
  const key = `${abs}\u0000${src}`;
  const hit = scopes.get(key);
  if (hit !== undefined) return hit;
  const sf = ts.createSourceFile(abs, src, ts.ScriptTarget.Latest, true, abs.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const consts = new Map<string, ts.Expression>();
  const imports = new Map<string, readonly [string, string]>();
  const visit = (n: ts.Node): void => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.initializer !== undefined &&
      ts.isVariableDeclarationList(n.parent) &&
      (n.parent.flags & ts.NodeFlags.Const) !== 0 &&
      !consts.has(n.name.text)
    ) {
      consts.set(n.name.text, n.initializer);
    }
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
      const named = n.importClause?.namedBindings;
      if (named !== undefined && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          imports.set(el.name.text, [n.moduleSpecifier.text, (el.propertyName ?? el.name).text]);
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  const scope = { sf, abs, consts, imports };
  scopes.set(key, scope);
  return scope;
}

/** Where an import specifier ("@/…" or relative) lives on disk, if it's ours. */
function moduleFile(spec: string, fromAbs: string): string | null {
  const base = spec.startsWith("@/")
    ? resolve(SRC_ROOT, spec.slice(2))
    : spec.startsWith(".")
      ? resolve(dirname(fromAbs), spec)
      : null;
  if (base === null) return null;
  for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    if (existsSync(base + ext)) return base + ext;
  }
  return null;
}

/** A const's initializer and its scope: this file's, or the module it's imported from. */
function constantOf(name: string, scope: Scope, depth: number): readonly [ts.Expression, Scope] | null {
  const local = scope.consts.get(name);
  if (local !== undefined) return [local, scope];
  const imp = scope.imports.get(name);
  if (imp === undefined || depth > 4) return null;
  const file = moduleFile(imp[0], scope.abs);
  if (file === null) return null;
  return constantOf(imp[1], scopeOf(readFileSync(file, "utf-8"), file), depth + 1);
}

const CLASS_JOINERS = new Set(["cn", "clsx", "classNames", "twMerge"]);
const NOTHING = new Set(["undefined", "null", "false", "true"]);

function unwrap(n: ts.Expression): ts.Expression {
  let e = n;
  while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e) || ts.isNonNullExpression(e)) {
    e = e.expression;
  }
  return e;
}

/** A string literal, or a choice between literals (`a ? "x" : "y"`). */
function literalOnly(node: ts.Expression): boolean {
  const n = unwrap(node);
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return true;
  return ts.isConditionalExpression(n) && literalOnly(n.whenTrue) && literalOnly(n.whenFalse);
}

function roleClasses(name: string): string {
  if (!Object.hasOwn(BUTTON_ROLE, name)) throw new Error(`no button role in "${name}"`);
  return BUTTON_ROLE[name as ButtonRole];
}

function branchesOf(node: ts.Expression, sf: ts.SourceFile, scope: Scope, depth: number): string[] {
  const n = unwrap(node);
  const text = (): string[] => [n.getText(sf)];
  if (depth > 8) return text();
  // A child node lives in the same tree as `n`; only a constant's
  // initializer moves to its own file's tree (and scope), below.
  const next = (e: ts.Expression) => branchesOf(e, sf, scope, depth + 1);
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return [n.text];
  if (ts.isTemplateExpression(n)) {
    let out = [n.head.text];
    for (const span of n.templateSpans) {
      out = product(out, next(span.expression)).map((s) => `${s}${span.literal.text}`);
    }
    return out;
  }
  if (ts.isConditionalExpression(n)) return [...next(n.whenTrue), ...next(n.whenFalse)].slice(0, MAX_BRANCHES);
  if (ts.isBinaryExpression(n)) {
    const op = n.operatorToken.kind;
    if (op === ts.SyntaxKind.PlusToken) return product(next(n.left), next(n.right));
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return [...next(n.right), ""];
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      return [...next(n.left), ...next(n.right)].slice(0, MAX_BRANCHES);
    }
    return text();
  }
  if (n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword || n.kind === ts.SyntaxKind.NullKeyword) return [""];
  if (ts.isIdentifier(n)) {
    if (NOTHING.has(n.text)) return [""];
    if (n.text === "BUTTON_SIZE") return [BUTTON_SIZE];
    const c = constantOf(n.text, scope, 0);
    if (c === null) return [n.text];
    return branchesOf(c[0], c[1].sf, c[1], depth + 1).map((b) => `${n.text} ${b}`);
  }
  if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
    const obj = unwrap(n.expression);
    if (ts.isIdentifier(obj) && obj.text === "BUTTON_ROLE" && ts.isPropertyAccessExpression(n)) {
      return [roleClasses(n.name.text)];
    }
    if (!ts.isIdentifier(obj)) return text();
    const c = constantOf(obj.text, scope, 0);
    const map = c === null ? null : unwrap(c[0]);
    if (c === null || map === null || !ts.isObjectLiteralExpression(map)) return text();
    const key = ts.isPropertyAccessExpression(n)
      ? n.name.text
      : ts.isStringLiteral(unwrap(n.argumentExpression))
        ? (unwrap(n.argumentExpression) as ts.StringLiteral).text
        : null;
    const values = map.properties.filter(ts.isPropertyAssignment).filter((p) => key === null || p.name.getText(c[1].sf).replace(/^["']|["']$/g, "") === key);
    if (values.length === 0) return text();
    return values.flatMap((p) => branchesOf(p.initializer, c[1].sf, c[1], depth + 1)).slice(0, MAX_BRANCHES);
  }
  if (ts.isCallExpression(n)) {
    const callee = unwrap(n.expression);
    const name = ts.isIdentifier(callee) ? callee.text : null;
    if (name === "buttonRoleClass" && n.arguments[0] !== undefined) {
      // A literal role (or a choice of literals) must be a real one: a typo
      // throws. A role passed in from elsewhere stays the call's own text.
      if (!literalOnly(n.arguments[0])) return text();
      return next(n.arguments[0]).map(roleClasses);
    }
    if (name !== null && CLASS_JOINERS.has(name)) {
      return n.arguments.reduce<string[]>((acc, arg) => product(acc, next(arg)), [""]);
    }
    return text();
  }
  return text();
}
