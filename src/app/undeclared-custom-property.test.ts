/**
 * Undeclared custom properties — the silent-colour failure.
 *
 * `AuthorVouchButton` coloured its vouch error message with
 * `text-[color:var(--danger)]`. `--danger` is declared NOWHERE in this
 * repo: the token is `--bcc-danger`, and the aesthetic namespace
 * (`--ink`, `--safety`, `--verified`, …) never aliased it. An undefined
 * custom property is *invalid at computed-value time*; for an inherited
 * property like `color` that resolves to `inherit`, so the error text
 * rendered in ordinary body colour. Nothing looked broken — the "this
 * failed" signal was just gone.
 *
 * That is the whole failure mode: a missing declaration costs you a
 * colour with no error, no warning and no visual smoking gun. So the
 * guard is not "don't write `--danger`" but the general invariant:
 *
 *   every `var(--x)` in the component layer resolves to a property this
 *   repo actually declares, unless it supplies a fallback.
 *
 * `var(--x, fallback)` is legitimate and deliberately allowed — it is how
 * caller-supplied properties (`--card-kind`, `--pill-color`, `--stagger`,
 * `--bcc-onboarding-delay`) are consumed. The exception is a fixed colour as
 * the fallback of a name nobody declares: that colour then always applies, in
 * both designs. The sign-in pages' error text was the dark design's red that
 * way, 2.6:1 on the light one (E-723).
 *
 * ## Scope
 *
 * The strict invariant is asserted over BOTH `.ts`/`.tsx` (the component
 * layer) and the stylesheets, with no exemptions.
 *
 * It was not always. `globals.css` carried a sibling instance of exactly
 * this bug — nine `var(--bcc-text-primary)` references in the auth and
 * onboarding rules, where the declared token is `--bcc-text` — and the CSS
 * side was deliberately guarded for *new kinds* only, excluding that one
 * name so that fixing it could not break this test. The onboarding
 * foundations slice fixed it, so the exemption is gone and the stylesheet
 * side now fails on any undeclared property at all. A mutation control
 * below proves the removal is real rather than cosmetic.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { isScript, isTestFile, sourceFiles } from "@/app/source-tree.testing";
import { tokenContrast } from "@/test-support/token-contrast";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");
const CSS = read("src/app/globals.css");

// ─────────────────────────────────────────────────────────────────────────
// Corpus
// ─────────────────────────────────────────────────────────────────────────

interface SourceFile {
  path: string;
  code: string;
  isCode: boolean;
}

/**
 * Production .ts/.tsx/.css from the shared walk (F-449). Test files are
 * excluded: they carry deliberate broken fixtures. Comment-stripped: a
 * property named in prose is documentation, not a use.
 */
const FILES: readonly SourceFile[] = sourceFiles()
  .filter((f) => !isTestFile(f.rel))
  .map((f) => ({
    path: f.rel,
    isCode: isScript(f.rel),
    code: stripComments(f.code, f.rel),
  }));

// ─────────────────────────────────────────────────────────────────────────
// The detector
// ─────────────────────────────────────────────────────────────────────────

/**
 * Every way this repo DECLARES a custom property:
 *   CSS rule            `--foo: #fff;`
 *   JSX style object    `"--foo": value` / `["--foo"]: value`
 *   imperative          `el.style.setProperty("--foo", …)`
 *   next/font           `localFont({ …, variable: "--foo" })` — the font
 *                       loader sets the property on <html> (layout.tsx), so
 *                       CSS consumes it without any CSS declaration. Only
 *                       counted in files that import next/font.
 */
function declaredProperties(files: readonly SourceFile[]): Set<string> {
  const out = new Set<string>();
  for (const f of files) {
    for (const m of f.code.matchAll(/(?:^|[;{\s(])(--[a-zA-Z0-9_-]+)\s*:/g)) out.add(m[1] ?? "");
    for (const m of f.code.matchAll(/["'`](--[a-zA-Z0-9_-]+)["'`]\s*\]?\s*:/g)) out.add(m[1] ?? "");
    for (const m of f.code.matchAll(/setProperty\(\s*["'`](--[a-zA-Z0-9_-]+)["'`]/g)) out.add(m[1] ?? "");
    if (/from\s+["']next\/font\//.test(f.code)) {
      for (const m of f.code.matchAll(/\bvariable:\s*["'`](--[a-zA-Z0-9_-]+)["'`]/g)) out.add(m[1] ?? "");
    }
  }
  return out;
}

interface VarRef {
  name: string;
  site: string;
  /** `var(--x, #f87171)` — the fallback is a colour written out. */
  fixedColour: boolean;
  /** `var(--x, y)` — a missing declaration is survivable, so not a defect. */
  hasFallback: boolean;
}

/**
 * How a colour written out begins: `#`, a colour function, or one word alone
 * (`crimson`). Any lone word counts, except these, which name no colour. A
 * new word that isn't a colour is added here.
 */
const FIXED_COLOUR =
  /^\s*(?:#|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?!(?:none|auto|normal|inherit|initial|unset|revert|transparent|currentcolor|ease|linear|serif|monospace)\s*\))[a-z]+\s*\))/i;

function varRefs(path: string, code: string): VarRef[] {
  const out: VarRef[] = [];
  let line = 1;
  let from = 0;
  // Over the whole text, not line by line: a fallback may stand on the next line.
  for (const m of code.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*([,)])/g)) {
    line += code.slice(from, m.index).split("\n").length - 1;
    from = m.index;
    const end = m.index + m[0].length;
    out.push({
      name: m[1] ?? "",
      site: `${path}:${line}`,
      hasFallback: m[2] === ",",
      fixedColour: m[2] === "," && FIXED_COLOUR.test(code.slice(end, end + 200)),
    });
  }
  return out;
}

/** References that resolve to nothing and have no fallback to fall back on. */
function undeclared(files: readonly SourceFile[], declared: Set<string>): VarRef[] {
  return files
    .flatMap((f) => varRefs(f.path, f.code))
    .filter((r) => !r.hasFallback && !declared.has(r.name));
}

/** Names nobody declares, with a written-out colour as the fallback: it always applies. */
function alwaysFixedColour(files: readonly SourceFile[], declared: Set<string>): VarRef[] {
  return files
    .flatMap((f) => varRefs(f.path, f.code))
    .filter((r) => r.fixedColour && !declared.has(r.name));
}

const DECLARED = declaredProperties(FILES);
const ALL_REFS = FILES.flatMap((f) => varRefs(f.path, f.code));

// ─────────────────────────────────────────────────────────────────────────
// 1. The scan proves itself
// ─────────────────────────────────────────────────────────────────────────

describe("undeclared-property scan — preconditions", () => {
  it("walked a real, non-empty source tree", () => {
    expect(FILES.length).toBeGreaterThan(400);
    expect(FILES.some((f) => f.path === "app/globals.css")).toBe(true);
    expect(FILES.some((f) => f.path === "components/identity/AuthorVouchButton.tsx")).toBe(true);
  });

  it("found a real declaration set and a real reference set", () => {
    expect(DECLARED.size).toBeGreaterThan(150);
    expect(ALL_REFS.length).toBeGreaterThan(1000);
    expect(ALL_REFS.filter((r) => /\.tsx?:/.test(r.site)).length).toBeGreaterThan(300);
  });

  it("collects declarations from CSS, JSX style objects and setProperty alike", () => {
    expect(DECLARED.has("--bcc-danger")).toBe(true); // CSS rule
    expect(DECLARED.has("--bcc-vouch-particle-x")).toBe(true); // JSX style key
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 2. Mutation controls — the detector is not scanning nothing
// ─────────────────────────────────────────────────────────────────────────

describe("the detector flags what it must and ignores what it must not", () => {
  const fixture = (code: string): SourceFile[] => [{ path: "fixture.tsx", code, isCode: true }];
  const withDeclared = new Set(["--bcc-danger", "--kind-member"]);

  const MUST_FLAG: ReadonlyArray<readonly [string, string]> = [
    ["the shipped defect verbatim", `className="text-[color:var(--danger)]"`],
    ["bare tailwind arbitrary value", `className="text-[var(--nope)]"`],
    ["inline style object", `style={{ color: "var(--nope)" }}`],
    ["css declaration", `.x { color: var(--nope); }`],
    ["whitespace inside var()", `color: var( --nope )`],
    ["nested inside a gradient", `background: linear-gradient(90deg, var(--nope), transparent)`],
  ];

  for (const [label, sample] of MUST_FLAG) {
    it(`flags: ${label}`, () => {
      expect(undeclared(fixture(sample), withDeclared)).toHaveLength(1);
    });
  }

  const MUST_NOT_FLAG: ReadonlyArray<readonly [string, string]> = [
    ["a declared token", `className="text-[var(--bcc-danger)]"`],
    ["an undeclared name WITH a fallback", `color: var(--nope, var(--bcc-danger))`],
    ["a fallback to a literal", `color: var(--nope, #dc2626)`],
    ["a property declared in the same file", `.x { --local: red; color: var(--local); }`],
    ["a JSX-declared property consumed in CSS", `style={{ "--local": "4px" }}; width: var(--local)`],
    [
      "a next/font variable consumed in CSS",
      `import localFont from "next/font/local"; const f = localFont({ variable: "--font-x" }); .h { font-family: var(--font-x); }`,
    ],
    ["a token named in prose only", `/* --nope is documented here, not used */`],
  ];

  for (const [label, sample] of MUST_NOT_FLAG) {
    it(`ignores: ${label}`, () => {
      const files = fixture(stripComments(sample, "fixture.tsx"));
      const declared = new Set([...withDeclared, ...declaredProperties(files)]);
      expect(undeclared(files, declared)).toEqual([]);
    });
  }

  it("re-introducing the defect into the REAL file is caught (2 substitutions)", () => {
    const original = read("src/components/identity/AuthorVouchButton.tsx");
    const mutated = original.split("var(--bcc-danger)").join("var(--danger)");
    // Assert the substitution actually happened, and how many times: a
    // mutation control that silently substitutes nothing proves nothing.
    const count = original.split("var(--bcc-danger)").length - 1;
    expect(count, "mutation control substituted nothing").toBe(2);
    expect(mutated).not.toBe(original);

    const clean = [{ path: "AuthorVouchButton.tsx", code: original, isCode: true }];
    const broken = [{ path: "AuthorVouchButton.tsx", code: mutated, isCode: true }];
    expect(undeclared(clean, DECLARED)).toEqual([]);
    const hits = undeclared(broken, DECLARED);
    expect(hits).toHaveLength(2);
    expect(hits.every((h) => h.name === "--danger")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 3. THE INVARIANT
// ─────────────────────────────────────────────────────────────────────────

describe("every var() in the component layer resolves", () => {
  it("no .ts/.tsx file references an undeclared property without a fallback", () => {
    const hits = undeclared(FILES.filter((f) => f.isCode), DECLARED);
    expect(
      hits.map((h) => `${h.name} @ ${h.site}`),
      "undefined custom property in a style position — it will compute to `unset`",
    ).toEqual([]);
  });

  it("no undeclared property appears in the stylesheets — no exemptions", () => {
    // The `--bcc-text-primary` exemption is GONE. Those nine auth/onboarding
    // references were repaired in the onboarding-foundations slice, so the
    // stylesheet side now holds the same unconditional invariant as the
    // component side above. Nothing is filtered out here any more.
    const hits = undeclared(FILES.filter((f) => !f.isCode), DECLARED);
    expect(hits.map((h) => `${h.name} @ ${h.site}`)).toEqual([]);
  });

  it("no undeclared name hides behind a fixed colour", () => {
    expect(alwaysFixedColour(FILES, DECLARED).map((h) => `${h.name} @ ${h.site}`)).toEqual([]);
  });

  it.each([
    ["a hex colour", "color: var(--nope, #f87171)", 1],
    ["an rgb colour", "color: var(--nope, rgba(0, 0, 0, 0.5))", 1],
    ["capitals", "color: var(--nope, RGB(0 0 0))", 1],
    ["a colour by name", "color: var(--nope, crimson)", 1],
    ["a fallback on the next line", "color: var(\n  --nope,\n  #f87171\n)", 1],
    ["a declared name", "color: var(--bcc-danger, #f87171)", 0],
    ["a declared fallback", "color: var(--nope, var(--bcc-danger))", 0],
    ["a length", "height: var(--nope, 0px)", 0],
    ["a word that names no colour", "color: var(--nope, currentColor)", 0],
  ])("the fixed-colour check, %s: %i", (_label, code, count) => {
    expect(alwaysFixedColour([{ path: "x.css", code, isCode: false }], DECLARED)).toHaveLength(count);
  });

  it("MUTATION CONTROL — reintroducing the old name fails this guard", () => {
    // Proves the exemption's removal is real: with the name put back, the
    // detector reports it. Runs against a copy, never the file on disk.
    const reintroduced = CSS.replace("color: var(--bcc-text);", "color: var(--bcc-text-primary);");
    expect(reintroduced).not.toBe(CSS);
    const hits = undeclared(
      [{ path: "app/globals.css", code: reintroduced, isCode: false }],
      DECLARED,
    );
    expect(hits.map((h) => h.name)).toContain("--bcc-text-primary");
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 4. The vouch error message specifically
// ─────────────────────────────────────────────────────────────────────────

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const channels = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const lum = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => lin(v / 255));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Flatten a translucent surface onto what is behind it before measuring. */
const over = (fg: string, bg: string, alpha: number) => {
  const [f, b] = [channels(fg), channels(bg)];
  return (
    "#" +
    f
      .map((v, i) => Math.round(alpha * v + (1 - alpha) * (b[i] ?? 0)))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
};
const decls = (n: string) =>
  [...CSS.matchAll(new RegExp(`--${n}:\\s*([^;]+);`, "g"))].map((m) => m[1]?.trim() ?? "");

describe("the sign-in pages' error text (E-723)", () => {
  const colourOf = (selector: string) =>
    new RegExp(`\\${selector} \\{[^}]*?\\scolor: ([^;]+);`).exec(CSS)?.[1] ?? "none";

  it.each(["light", "dark"] as const)("reads at 4.5:1 or better, %s", (theme) => {
    // In the pink box on the card, and as the hint under a field.
    const card = "var(--bcc-surface)";
    const box = "rgba(248, 113, 113, 0.08)";
    expect(CSS).toMatch(/\.bcc-auth-error \{[^}]*background: rgba\(248, 113, 113, 0\.08\);/);
    expect(tokenContrast(colourOf(".bcc-auth-error"), box, theme, card)).toBeGreaterThanOrEqual(4.5);
    expect(tokenContrast(colourOf(".bcc-auth-hint--error"), card, theme)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the vouch error message reads as an error", () => {
  const SRC_FILE = read("src/components/identity/AuthorVouchButton.tsx");

  it("both error spans use the declared danger token", () => {
    const hits = SRC_FILE.split("text-[var(--bcc-danger)]").length - 1;
    expect(hits, "expected the card and byline error spans").toBe(2);
    expect(SRC_FILE).not.toContain("var(--danger)");
    expect(SRC_FILE).not.toContain("--ink-danger");
  });

  it("the spans keep their assistive-tech announcement", () => {
    expect(SRC_FILE.split('role="status"').length - 1).toBe(2);
  });

  it("--bcc-danger is theme-scoped: one base, one light, two dark", () => {
    expect(decls("bcc-danger")).toEqual(["#ef4444", "#dc2626", "#ef4444", "#ef4444"]);
  });

  it("clears 4.5:1 on every surface these errors land on", () => {
    const light = "#dc2626";
    const dark = "#ef4444";

    // Byline variant: feed cards, post detail, the Lightbox rail — all
    // `.bcc-panel` / `bg-[var(--bcc-surface)]`.
    expect(ratio(light, "#ffffff")).toBeGreaterThanOrEqual(4.5); // 4.83
    expect(ratio(dark, "#161b22")).toBeGreaterThanOrEqual(4.5); // 4.60

    // Card variant: the glass author panel — 82% surface over the page bg,
    // which must be composited before it can be measured.
    expect(ratio(light, over("#ffffff", "#ffffff", 0.82))).toBeGreaterThanOrEqual(4.5); // 4.83
    expect(ratio(dark, over("#161b22", "#0d1117", 0.82))).toBeGreaterThanOrEqual(4.5); // 4.69
  });

  it("the compositing helper is doing real work", () => {
    // A control on the maths itself: 82% of #161b22 over #0d1117 is neither
    // endpoint, and a fully opaque composite is the foreground exactly.
    expect(over("#161b22", "#0d1117", 0.82)).toBe("#141920");
    expect(over("#161b22", "#0d1117", 1)).toBe("#161b22");
    expect(over("#161b22", "#0d1117", 0)).toBe("#0d1117");
    expect(Math.round(ratio("#dc2626", "#ffffff") * 100) / 100).toBe(4.83);
  });
});
