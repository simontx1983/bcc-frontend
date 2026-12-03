/**
 * The style rules of a CSS file, for source-scan tests: each rule's
 * selector and declarations, its position, and the @layer and @media it
 * sits in. Test-only: imported by *.test.ts(x) files, never by shipped
 * code (same convention as tap-target-scan.testing.ts).
 *
 * Lifted out of focus-ring-suppression.test.ts (UI audit B-15), which now
 * also needs each rule's layer and order to tell which of two rules wins,
 * and shared with the B-10 tap-target test, which needs its media query
 * (§11: one parser, not a copy per test).
 *
 * Plain CSS only, which is what globals.css is: no nesting. Comments and
 * the contents of strings are skipped, so a brace inside either doesn't
 * open or close a block.
 */

import { stripComments } from "@/app/source-comments.testing";

export interface CssRule {
  /** The selector list as written, trimmed (".a,\n  .b"). */
  selector: string;
  /** The selector list split at its top-level commas. */
  selectors: string[];
  /** The declarations between the braces. */
  body: string;
  /** 0-based position among the file's style rules. */
  index: number;
  /** The nearest enclosing `@layer` name, or null when unlayered (Tailwind moves layered blocks; see SECTION). */
  layer: string | null;
  /** The nearest enclosing `@media` condition, or null. */
  media: string | null;
}

/**
 * `css` with comments blanked out (same length, so positions still line up).
 * A "/*" inside a string opens nothing (source-comments.testing.ts).
 */
function withoutComments(css: string): string {
  return stripComments(css, "rules.css");
}

/** Split at commas outside parentheses: `:is(.a, .b), .c` → two parts. */
export function splitSelectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      out.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(list.slice(from).trim());
  return out.filter((s) => s !== "");
}

export function cssRules(css: string): CssRule[] {
  const src = withoutComments(css.replace(/\r\n/g, "\n"));
  const rules: CssRule[] = [];
  const stack: Array<{ prelude: string; bodyStart: number }> = [];
  let start = 0;
  let quote: string | null = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quote !== null) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    const top = stack[stack.length - 1];
    const inStyleRule = top !== undefined && !top.prelude.startsWith("@");
    if (c === "{") {
      stack.push({ prelude: src.slice(start, i).trim(), bodyStart: i + 1 });
      start = i + 1;
    } else if (c === "}") {
      const block = stack.pop();
      if (block !== undefined && !block.prelude.startsWith("@")) {
        const enclosing = (at: string) => {
          for (let k = stack.length - 1; k >= 0; k--) {
            const p = stack[k]?.prelude ?? "";
            if (p.startsWith(at)) return p.slice(at.length).trim();
          }
          return null;
        };
        rules.push({
          selector: block.prelude,
          selectors: splitSelectors(block.prelude),
          body: src.slice(block.bodyStart, i),
          index: rules.length,
          layer: enclosing("@layer"),
          media: enclosing("@media"),
        });
      }
      start = i + 1;
    } else if (c === ";" && !inStyleRule) {
      // A statement at the top level or in an at-rule block
      // (`@tailwind base;`, `@layer a, b;`) ends before the next prelude.
      start = i + 1;
    }
  }
  return rules;
}

/**
 * Specificity of one simple selector as [ids, classes, types], enough to
 * compare this file's selectors: classes, attributes and pseudo-classes
 * count as classes; pseudo-elements and element names as types. The
 * arguments of :is/:has/:not/:where are not weighed separately.
 */
export function specificity(selector: string): [number, number, number] {
  const s = selector.replace(/\([^()]*\)/g, "");
  const ids = (s.match(/#[\w-]+/g) ?? []).length;
  const classes =
    (s.match(/\.[\w-]+/g) ?? []).length +
    (s.match(/\[[^\]]*\]/g) ?? []).length +
    (s.match(/(?<!:):(?!:)[\w-]+/g) ?? []).length;
  const types =
    (s.match(/::[\w-]+/g) ?? []).length +
    (s.match(/(?:^|[\s>+~])([a-z][\w-]*)/gi) ?? []).length;
  return [ids, classes, types];
}

function compare(a: [number, number, number], b: [number, number, number]): number {
  for (let k = 0; k < 3; k++) {
    const d = (a[k] ?? 0) - (b[k] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Where a rule lands in the CSS Tailwind 3 builds. Tailwind strips the
 * `@layer base|components|utilities` wrappers and moves each block to its
 * `@tailwind` directive, so the built file has NO native cascade layers:
 * base blocks, then component blocks, then utilities, then every rule
 * written outside a layer, in source order. That holds while the three
 * directives open the file, which focus-ring-suppression.test.ts checks
 * for globals.css. (SA3, #507 review: the first version modelled native
 * `@layer`, where an unlayered rule beats any layered one.)
 */
const SECTION: Readonly<Record<string, number>> = { base: 0, components: 1, utilities: 2 };

function section(rule: CssRule): number {
  if (rule.layer === null) return 3;
  const s = SECTION[rule.layer];
  if (s === undefined) {
    throw new Error(`@layer ${rule.layer}: Tailwind 3 only moves base, components and utilities`);
  }
  return s;
}

/**
 * Whether rule `a` (through its selector `selA`) overrides rule `b`
 * (through `selB`) on an element both match, for a property both set, in
 * the CSS Tailwind builds from one file (see SECTION). The more specific
 * selector wins; on a tie, the one that lands later.
 */
export function overrides(a: CssRule, selA: string, b: CssRule, selB: string): boolean {
  // Sections first, so a layer Tailwind doesn't move throws whatever the
  // specificities. Tailwind passes such a layer through as a native one, and
  // then an unlayered rule beats it at any specificity: comparing
  // specificity first could pass a pair the browser resolves the other way.
  const sa = section(a);
  const sb = section(b);
  const d = compare(specificity(selA), specificity(selB));
  if (d !== 0) return d > 0;
  return sa !== sb ? sa > sb : a.index > b.index;
}
