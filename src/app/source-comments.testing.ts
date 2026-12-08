/**
 * Comment ranges for the source-scan tests, read properly.
 *
 * Many scans strip comments with a regex (`/\/\*[\s\S]*?\*\//g`, then a
 * `//…` line rule) before they look for a pattern. That isn't string- or
 * comment-aware: a `/*` inside a line comment ("/settings/*") or a string
 * opens a fake block comment, and everything up to the next `*\/`, often
 * hundreds of lines of real code, vanishes from the scan (A14 review,
 * support agent 1). So the ranges come from the TypeScript compiler, which
 * knows what is a string, a template, a regex, JSX text or a comment.
 *
 *   - .ts / .tsx: the parser's tree. Comments are the trivia before each
 *     token and after each node; JSX text is skipped, since `//` there is
 *     text, not a comment.
 *   - .css: a small scanner that skips quoted strings; CSS has only block
 *     comments.
 *
 * `stripComments` blanks each comment with spaces and keeps its newlines,
 * so offsets and line numbers in the result still match the file.
 * `removeComments` deletes the comment's text and keeps its newlines, for a
 * scan that measures a length or a distance in characters.
 *
 * Every source-scan test strips comments through here; the old regex is
 * gone from src/.
 *
 * Test-only: imported by *.test.ts(x) files, never by shipped code (the
 * same convention as source-tree.testing.ts).
 */

import ts from "typescript";

/** [start, end) offsets of one comment. */
export type CommentRange = readonly [number, number];

function scriptKind(fileName: string): ts.ScriptKind {
  if (fileName.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (fileName.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (fileName.endsWith(".js") || fileName.endsWith(".mjs") || fileName.endsWith(".cjs")) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/** Tokens whose characters are text, never trivia: "//" or "/*" in them is not a comment. */
const TEXT_KINDS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.JsxText,
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.RegularExpressionLiteral,
]);

function scriptCommentRanges(code: string, fileName: string): CommentRange[] {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, scriptKind(fileName));
  const seen = new Map<number, number>();
  const text: Array<readonly [number, number]> = [];
  const add = (ranges: readonly ts.CommentRange[] | undefined) => {
    for (const r of ranges ?? []) seen.set(r.pos, r.end);
  };
  const visit = (node: ts.Node) => {
    if (TEXT_KINDS.has(node.kind)) {
      // JSX text has no leading trivia of its own: all of it is text.
      text.push([node.kind === ts.SyntaxKind.JsxText ? node.pos : node.getStart(sf), node.end]);
      if (node.kind === ts.SyntaxKind.JsxText) return;
    }
    add(ts.getLeadingCommentRanges(code, node.pos));
    add(ts.getTrailingCommentRanges(code, node.end));
    for (const child of node.getChildren(sf)) visit(child);
  };
  visit(sf);
  // A trivia scan that starts where text starts (a `>` followed by JSX text
  // "// …", say) reads the text as a comment; drop any range inside text.
  const insideText = (at: number) => text.some(([s, e]) => at >= s && at < e);
  return [...seen.entries()]
    .filter(([s]) => !insideText(s))
    .sort((a, b) => a[0] - b[0])
    .map(([s, e]) => [s, e] as const);
}

function cssCommentRanges(code: string): CommentRange[] {
  const out: CommentRange[] = [];
  let quote: string | null = null;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (quote !== null) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === "/" && code[i + 1] === "*") {
      const close = code.indexOf("*/", i + 2);
      const end = close === -1 ? code.length : close + 2;
      out.push([i, end]);
      i = end - 1;
    }
  }
  return out;
}

/** Every comment in `code`, by the rules of `fileName`'s language. */
export function commentRanges(code: string, fileName: string): CommentRange[] {
  return fileName.endsWith(".css") ? cssCommentRanges(code) : scriptCommentRanges(code, fileName);
}

/** `code` with each comment passed through `rewrite`. */
function rewriteComments(code: string, fileName: string, rewrite: (comment: string) => string): string {
  const ranges = commentRanges(code, fileName);
  if (ranges.length === 0) return code;
  let out = "";
  let at = 0;
  for (const [s, e] of ranges) {
    out += code.slice(at, s) + rewrite(code.slice(s, e));
    at = e;
  }
  return out + code.slice(at);
}

/** `code` with every comment blanked to spaces, newlines kept. */
export function stripComments(code: string, fileName: string): string {
  return rewriteComments(code, fileName, (c) => c.replace(/[^\n]/g, " "));
}

/**
 * `code` with every comment's text deleted, newlines kept. Line numbers
 * still match the file, but a comment no longer adds to a length or to the
 * distance between two pieces of code (a scan that looks a fixed number of
 * characters ahead).
 */
export function removeComments(code: string, fileName: string): string {
  return rewriteComments(code, fileName, (c) => c.replace(/[^\n]/g, ""));
}
