/**
 * UI audit A14: type below the micro-label floor.
 *
 * Doctrine §5.2's smallest label is 10px (`bcc-mono text-[10px]`). The audit
 * counted 8.5px and 9px over a hundred times on one Explore screen: the
 * card faces. Those are at 10px now, their CSS rules (`.bcc-card-*`)
 * included. Every sub-10px size left is counted here, file by file: a new
 * one fails, and a removed one updates the list, so the list only shrinks.
 *
 * What counts, in production .ts/.tsx/.css, comments excluded (their
 * ranges come from the TypeScript compiler, source-comments.testing.ts):
 *   - a Tailwind arbitrary size: `text-[9px]`, `text-[0.55rem]`,
 *     `text-[length:9px]`, `text-[length:var(--x)]` (any variant prefix);
 *   - an inline style: `fontSize: 9`, `"9px"`, `"0.55rem"`, and each
 *     literal of a ternary (`fontSize: c ? 9 : 11` counts the 9), also when
 *     the ternary is laid out over several lines;
 *   - a CSS declaration: `font-size: 9px`, and the size in a `font:`
 *     shorthand, in a stylesheet or as a Tailwind arbitrary property
 *     (`[font-size:9px]`).
 * Units: px; rem and em at 16px. `clamp(a, b, c)` counts as its minimum
 * `a`; `min()` as its smallest readable argument. `var(--x)` counts when
 * a stylesheet declares `--x` below 10px, directly or through another
 * property or a `clamp()` (`--x: var(--y)`, `--y: 9px`). Sizes computed at
 * run time (an identifier, `calc()`) aren't read.
 *
 * A class can't be measured in jsdom, so this reads the source, as the
 * repo's other token guards do.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { cssRules } from "@/app/css-rules.testing";
import { stripComments } from "@/app/source-comments.testing";
import { isTestFile, sourceFiles } from "@/app/source-tree.testing";

const FLOOR = 10;
const ROOT_PX = 16;

/** Custom properties declared in a stylesheet, name → their smallest declared value. */
type Vars = ReadonlyMap<string, string>;

/** Split at commas (or Tailwind's `_`) outside parentheses. */
function args(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if ((c === "," || c === "_") && depth === 0) {
      out.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(list.slice(from).trim());
  return out.filter((a) => a !== "");
}

/** A font size in px, or null when it can't be read statically. */
function sizePx(raw: string, vars: Vars, depth = 0): number | null {
  const v = raw.trim().replace(/^["'`]|["'`]$/g, "").trim();
  if (depth > 8) return null;
  const n = /^(\d*\.?\d+)(px|rem|em)?$/.exec(v);
  if (n !== null) return Number(n[1]) * (n[2] === "rem" || n[2] === "em" ? ROOT_PX : 1);
  const fn = /^(clamp|min|max|var)\((.*)\)$/.exec(v);
  if (fn === null) return null;
  const parts = args(fn[2] ?? "");
  if (fn[1] === "clamp") return parts[0] !== undefined ? sizePx(parts[0], vars, depth + 1) : null;
  if (fn[1] === "var") {
    const name = parts[0] ?? "";
    const declared = vars.get(name);
    if (declared !== undefined) return sizePx(declared, vars, depth + 1);
    return parts[1] !== undefined ? sizePx(parts.slice(1).join(","), vars, depth + 1) : null;
  }
  const sizes = parts.map((p) => sizePx(p, vars, depth + 1)).filter((p): p is number => p !== null);
  if (sizes.length === 0) return null;
  return fn[1] === "min" ? Math.min(...sizes) : Math.max(...sizes);
}

/**
 * The expression after `fontSize:`, up to the `,`, `;`, newline or closing
 * bracket that ends it. A newline doesn't end it when the next line goes on
 * with `?` or `:`, the layout of a long conditional.
 */
function inlineExpression(src: string, from: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (quote !== null) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) return src.slice(from, i);
      depth--;
    } else if ((c === "," || c === ";") && depth === 0) return src.slice(from, i);
    else if (c === "\n" && depth === 0) {
      let j = i + 1;
      while (j < src.length && /\s/.test(src[j] ?? "")) j++;
      if (src[j] !== "?" && src[j] !== ":") return src.slice(from, i);
    }
  }
  return src.slice(from);
}

/** The top-level `?` of a conditional (not `?.` or `??`), or -1. */
function conditionalAt(expr: string): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (quote !== null) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (c === "?" && depth === 0 && expr[i + 1] !== "." && expr[i + 1] !== "?" && expr[i - 1] !== "?") return i;
  }
  return -1;
}

/**
 * Each literal an inline expression can yield: `c ? 9 : "11px"` → ["9",
 * "\"11px\""]. In a conditional only the branches are sizes; the
 * condition (`n > 5 ? …`) is not.
 */
function inlineLiterals(expr: string): string[] {
  const q = conditionalAt(expr);
  const yields = q === -1 ? expr : expr.slice(q + 1);
  return [...yields.matchAll(/"[^"]*"|'[^']*'|`[^`$]*`|(?<![\w.$])\d*\.?\d+(?![\w.])/g)].map((m) => m[0]);
}

/** Every size below the floor in `code` (comments already stripped), as written. */
function subFloorSizes(code: string, vars: Vars): string[] {
  const out: string[] = [];
  const under = (raw: string) => {
    const px = sizePx(raw, vars);
    return px !== null && px < FLOOR;
  };
  for (const m of code.matchAll(/text-\[(length:)?([^\]\s]+)\]/g)) {
    const value = m[2] ?? "";
    // `text-[var(--x)]` is a colour; only `length:` makes a var a size.
    if (value.startsWith("var(") && m[1] === undefined) continue;
    if (under(value)) out.push(m[0]);
  }
  for (const m of code.matchAll(/\bfontSize:\s*/g)) {
    const expr = inlineExpression(code, (m.index ?? 0) + m[0].length);
    for (const lit of inlineLiterals(expr)) if (under(lit)) out.push(`fontSize: ${lit}`);
  }
  // `]` ends a value too: `[font-size:9px]` is a Tailwind arbitrary property,
  // where `_` stands for a space.
  for (const m of code.matchAll(/(?<![\w-])font-size:\s*([^;}\n\]]+)/g)) {
    if (under((m[1] ?? "").replace(/!important/, ""))) out.push(m[0].trim());
  }
  for (const m of code.matchAll(/(?<![\w-])font:\s*([^;}\n\]]+)/g)) {
    const size = /(?:^|\s)(\d*\.?\d+(?:px|rem|em))(?=\s|\/|$)/.exec((m[1] ?? "").replace(/_/g, " "));
    if (size !== null && under(size[1] ?? "")) out.push(m[0].trim());
  }
  return out;
}

/**
 * Custom properties the stylesheets declare, each kept at its smallest
 * readable size. A value may point at another property (`--a: var(--b)`)
 * or be a `clamp()` or `min()`; it resolves through the same table, so a
 * chain that ends below 10px counts. A unitless number (a line height, a
 * z-index) is never a font size and is skipped.
 */
function declaredVars(files: ReadonlyArray<{ rel: string; code: string }>): Map<string, string> {
  const declared = new Map<string, string[]>();
  for (const f of files) {
    if (!f.rel.endsWith(".css")) continue;
    for (const m of stripComments(f.code, f.rel).matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) {
      const value = (m[2] ?? "").trim();
      if (/^\d*\.?\d+$/.test(value)) continue;
      const name = m[1] ?? "";
      declared.set(name, [...(declared.get(name) ?? []), value]);
    }
  }
  // A link resolves through the table as built so far, so repeat until no
  // property's smallest size changes; a chain of n links settles in n rounds.
  const vars = new Map<string, string>();
  for (let round = 0; round < 10; round++) {
    let changed = false;
    for (const [name, values] of declared) {
      let best: string | undefined;
      let bestPx = Infinity;
      for (const value of values) {
        const px = sizePx(value, vars);
        if (px !== null && px < bestPx) {
          best = value;
          bestPx = px;
        }
      }
      if (best !== undefined && best !== vars.get(name)) {
        vars.set(name, best);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return vars;
}

/** Files under src with type below 10px today, and how many sites. */
const SUB_FLOOR: Record<string, number> = {
  "src/app/(main)/(app)/communities/new/page.tsx": 4,
  "src/app/(main)/(app)/members/page.tsx": 1,
  "src/app/globals.css": 6,
  "src/components/admin/ModerationQueue.tsx": 1,
  "src/components/communities/HallsTabPanel.tsx": 2,
  "src/components/composer/Composer.tsx": 4,
  "src/components/composer/GifPicker.tsx": 1,
  "src/components/creator/CreatorGallery.tsx": 1,
  "src/components/creator/NftPieceDetail.tsx": 2,
  "src/components/entity/LockedStreamPanel.tsx": 3,
  "src/components/entity/panels/CardReviewsPanel.tsx": 1,
  "src/components/entity/panels/CardWatchersPanel.tsx": 1,
  "src/components/feed/CommentGifPicker.tsx": 1,
  "src/components/feed/HighlightStrip.tsx": 1,
  "src/components/groups/GroupMembersStrip.tsx": 2,
  "src/components/identity/Avatar.tsx": 1,
  "src/components/identity/NewMemberChip.tsx": 1,
  "src/components/identity/RankInfoModal.tsx": 1,
  "src/components/layout/AdCarousel.tsx": 1,
  "src/components/layout/SiteHeader.tsx": 2,
  "src/components/layout/nav/MobileNav.tsx": 1,
  "src/components/messages/ThreadView.tsx": 2,
  "src/components/onchain/CollectionStancePanel.tsx": 1,
  "src/components/onchain/NftPickerModal.tsx": 1,
  "src/components/onchain/NftShowcaseSettings.tsx": 2,
  "src/components/onchain/NotYetActiveBadge.tsx": 1,
  "src/components/profile/RankChip.tsx": 1,
  "src/components/profile/SubTabNav.tsx": 1,
  "src/components/profile/panels/ComingSoonPanel.tsx": 1,
  "src/components/profile/panels/DisputesPanel.tsx": 3,
  "src/components/profile/panels/GroupsPanel.tsx": 3,
  "src/components/profile/panels/PhotosPanel.tsx": 1,
  "src/components/profile/panels/ReviewsPanel.tsx": 3,
  "src/components/profile/panels/WatchingPanel.tsx": 1,
  "src/components/search/GlobalSearch.tsx": 3,
  "src/components/search/SearchResultsPage.tsx": 1,
  "src/components/search/SearchResultsTab.tsx": 2,
  "src/components/settings/WalletsSection.tsx": 2,
  "src/components/settings/profile/ProfileFieldsList.tsx": 1,
  "src/components/ui/ActionMenu.tsx": 1,
  "src/components/ui/VerifiedBadge.tsx": 1,
};

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("A14: type below the 10px micro-label floor", () => {
  const files = sourceFiles().filter((f) => !isTestFile(f.rel));
  const vars = declaredVars(files);
  const found: Record<string, number> = {};
  for (const f of files) {
    const n = subFloorSizes(stripComments(f.code, f.rel), vars).length;
    if (n > 0) found[`src/${f.rel}`] = n;
  }

  it("the sub-10px sites are exactly the counted ones: a new one fails, a removed one updates the list", () => {
    // Use 10px or larger (the doctrine's micro label is 10px, 0.18em).
    expect(found).toEqual(SUB_FLOOR);
  });

  it("the card faces Explore shows are at the floor (A14): components and their .bcc-card-* rules", () => {
    for (const file of Object.keys(found)) expect(file).not.toMatch(/^src\/components\/cards\//);
    // The rank chip's card size, on every card's front.
    expect(read("src/components/profile/RankChip.tsx")).toMatch(/card: +\{[^}]*font: "text-\[10px\]"/);
    // The card's own CSS rules (the standing strip and the Flip chip render
    // on both faces): none sets a size under the floor.
    const cardRules = cssRules(read("src/app/globals.css")).filter((r) => r.selectors.some((s) => s.includes(".bcc-card-")));
    expect(cardRules.length).toBeGreaterThan(10);
    const small = cardRules.filter((r) => subFloorSizes(r.body, vars).length > 0).map((r) => r.selector);
    expect(small).toEqual([]);
    for (const sel of [".bcc-card-standing-row", ".bcc-card-flip-chip"]) {
      const rule = cardRules.find((r) => r.selectors.includes(sel));
      expect(rule?.body, sel).toMatch(/font-size:\s*10px/);
    }
  });

  it("the detector sees a sub-10px size and nothing else", () => {
    const v: Vars = new Map([["--tiny", "9px"], ["--big", "12px"]]);
    const yes = [
      'className="bcc-mono text-[9px] tracking-[0.18em]"',
      'className="sm:text-[8.5px]"',
      'className="text-[0.55rem]"',
      'className="text-[length:9px]"',
      'className="text-[length:var(--tiny)]"',
      'className="text-[length:clamp(0.5rem,2vw,1rem)]"',
      'style={{ fontSize: 9.5, letterSpacing: "0.17em" }}',
      'style={{ fontSize: "9px" }}',
      'style={{ fontSize: "0.6rem" }}',
      "style={{ fontSize: compact ? 9 : 11 }}",
      'style={{\n  fontSize:\n    variant === "chip"\n      ? 9\n      : 11,\n}}', // a long ternary, over several lines
      ".x { font-size: 9px; }",
      ".x { font-size: 0.5em; }",
      ".x { font-size: var(--tiny); }",
      ".x { font: 600 9px/1.2 var(--font-mono); }",
      'className="[font-size:9px] px-2"', // a Tailwind arbitrary property
      'className="[font:600_9px/1.2_var(--font-mono)]"',
    ];
    const no = [
      'className="bcc-mono text-[10px] tracking-[0.18em]"',
      'className="text-[var(--tiny)]"', // a colour slot, not a size
      'className="text-[length:var(--big)]"',
      "style={{ fontSize: 12.5 }}",
      'style={{ fontSize: "10px" }}',
      "style={{ fontSize: size }}", // computed at run time
      "style={{ fontSize: word.length > 5 ? 16 : 20 }}", // the condition's 5 is not a size
      ".x { font-size: 0.75rem; }",
      ".x { font-size: calc(1rem - 2px); }",
      ".x { font: 600 12px/1 var(--font-mono); }",
      'className="[font-size:12px] px-2"',
      'style={{\n  fontSize: big\n    ? 16\n    : 20,\n  letterSpacing: 9,\n}}', // the next key's 9 is not this size
    ];
    for (const c of yes) expect(subFloorSizes(c, v), c).toHaveLength(1);
    for (const c of no) expect(subFloorSizes(c, v), c).toEqual([]);
  });

  it("comments don't count, and a '/*' inside a // comment, a string or JSX text hides no code", () => {
    const v: Vars = new Map();
    const tsx = [
      "// was text-[8.5px] before A14",
      "/* font-size: 9px; was here */",
      "// the /settings/* routes", // the review's case: this opened a fake block comment
      'const a = <span className="text-[9px]">x</span>;',
      'const s = "/* not a comment";',
      'const b = <p className="text-[9px]">// JSX text, not a comment</p>;',
      "const t = `https://example.com//${x}`;",
      'const c = <i className="text-[9px]" />;',
    ].join("\n");
    expect(subFloorSizes(stripComments(tsx, "x.tsx"), v)).toHaveLength(3);
    const css = '.a { content: "/*"; font-size: 9px; }\n/* .b { font-size: 8px; } */\n.c { font-size: 9px; }';
    expect(subFloorSizes(stripComments(css, "x.css"), v)).toHaveLength(2);
  });

  it("a custom property resolves through var() chains and clamp(), in any declaration order", () => {
    const css = [
      ":root { --a: var(--b); --b: 9px; --c: clamp(8px, 1vw, 12px); --ok: var(--d); }",
      ":root { --d: 11px; --line: 1.5; --tint: #fff; }",
    ].join("\n");
    const v = declaredVars([{ rel: "x.css", code: css }]);
    expect(subFloorSizes(".x { font-size: var(--a); }", v)).toHaveLength(1);
    expect(subFloorSizes(".x { font-size: var(--c); }", v)).toHaveLength(1);
    expect(subFloorSizes(".x { font-size: var(--ok); }", v)).toEqual([]);
    expect(subFloorSizes(".x { font-size: var(--tint); }", v)).toEqual([]);
    expect(v.has("--line")).toBe(false); // a unitless number is never a font size
  });
});
