/**
 * Keyboard focus stays visible where a component turns the global ring
 * off (UI audit B-15).
 *
 * `globals.css` draws one ring on `:focus-visible` for every control.
 * `outline-none`, or a CSS rule's `outline: none`, removes it. The audit
 * found controls that removed it with nothing in its place (the composer
 * and comment text boxes, the @mention options, the blog tag, chain,
 * ticker and source inputs) and two whose replacement didn't read as
 * focus (the action menu's background tint, the header search's 8% glow).
 *
 * Every suppression left in a component must have one of these:
 * - a ring or outline on focus in the same class list (`focus:ring-2`,
 *   `focus-visible:ring-2`, `focus-visible:outline`, ...);
 * - an element that is never a Tab stop: every tabIndex it can take is
 *   negative (a heading or region focused from code);
 * - a field-frame text box (`bcc-field-frame-input`) inside a
 *   `bcc-field-frame` wrapper, which draws the ring for it;
 * - an ancestor that draws a ring while focus is within it
 *   (`focus-within:ring-*`);
 * - a listed exception, with its reason, whose evidence is checked in
 *   the file, so the exception can't outlive its reason.
 * A border colour or background change on its own doesn't count.
 *
 * In CSS, every rule with `outline: none` needs a `:focus-visible` rule
 * drawing the ring token for the same selector, unless the element is
 * never a Tab stop. That rule must also win in the CSS Tailwind builds:
 * `.x:focus` and `.x:focus-visible` weigh the same, so the ring rule has to
 * land later. Tailwind strips `@layer` and moves base and component blocks
 * to its directives at the top, ahead of every unlayered rule
 * (css-rules.testing.ts, SECTION).
 *
 * A ring means a visible one: `ring-0` and `outline-0` draw nothing, so
 * they don't count.
 *
 * Class lists are read with the TypeScript compiler, so a comment that
 * mentions `outline-none` is not counted.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

import { cssRules, overrides } from "@/app/css-rules.testing";

const ROOT = process.cwd();
const SRC = resolve(ROOT, "src");
const rel = (p: string) => relative(ROOT, p).split("\\").join("/");
const read = (relPath: string) => readFileSync(resolve(ROOT, relPath), "utf-8").replace(/\r\n/g, "\n");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const SUPPRESS = /(?:^|\s)(?:[\w-]+:)*outline-none(?=\s|$)/;
// A width of 0 draws nothing: ring-0, ring-[0px] and outline-0 aren't rings.
const RING = /(?:^|\s)(?:focus|focus-visible):(?:ring|ring-[1-9]\d*|ring-\[[1-9]\d*px\]|outline|outline-[1-9]\d*)(?=\s|$)/;
const WITHIN_RING = /(?:^|\s|["'`])focus-within:(?:ring|ring-[1-9]\d*|outline|outline-[1-9]\d*)(?=[\s"'`]|$)/;
const FRAME = /(?:^|[\s"'`])bcc-field-frame(?=[\s"'`]|$)/;
const FRAME_INPUT = /(?:^|[\s"'`])bcc-field-frame-input(?=[\s"'`]|$)/;

type Kind = "ring" | "not-a-tab-stop" | "field-frame" | "focus-within" | "exception";

/**
 * Suppressions whose replacement the scan can't see from the class list,
 * each matched by its own class text and held to its evidence.
 */
const EXCEPTIONS: ReadonlyArray<{
  file: string;
  classText: string;
  reason: string;
  evidence: (source: string) => boolean;
}> = [
  {
    file: "src/components/admin/ModerationQueue.tsx",
    classText: "bcc-panel flex flex-col gap-3 p-5 transition outline-none",
    reason: "the queue's roving item draws ring-2 while it is the focused item",
    evidence: (s) =>
      /tabIndex=\{focused \? 0 : -1\}/.test(s) && /\(focused \? "ring-2 ring-blueprint" : ""\)/.test(s),
  },
  {
    file: "src/components/search/ScopedSearchField.tsx",
    classText: "pl-3 pr-11 text-base outline-none",
    reason: "the ring is in the tone's own input classes, interpolated after it",
    evidence: (s) => {
      const inputs = [...s.matchAll(/input:\s*"([^"]*)"/g)].map((m) => m[1] ?? "");
      return inputs.length >= 2 && inputs.every((c) => RING.test(c)) && s.includes("${styles.input}");
    },
  },
];

function attr(el: ts.JsxOpeningLikeElement, name: string, sf: ts.SourceFile): ts.JsxAttribute | undefined {
  return el.attributes.properties.find(
    (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText(sf) === name,
  );
}

/** The JSX element whose attribute holds this literal, if any. */
function ownerElement(node: ts.Node): ts.JsxOpeningLikeElement | null {
  for (let n = node.parent; n !== undefined; n = n.parent) {
    if (ts.isJsxAttribute(n)) {
      const el = n.parent.parent;
      return ts.isJsxOpeningElement(el) || ts.isJsxSelfClosingElement(el) ? el : null;
    }
    if (ts.isJsxElement(n) || ts.isSourceFile(n)) return null;
  }
  return null;
}

/** True when every tabIndex the element can take is negative. */
function neverTabStop(el: ts.JsxOpeningLikeElement, sf: ts.SourceFile): boolean {
  const a = attr(el, "tabIndex", sf);
  if (a?.initializer === undefined) return false;
  const values: number[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isNumericLiteral(n)) {
      const negative = ts.isPrefixUnaryExpression(n.parent) && n.parent.operator === ts.SyntaxKind.MinusToken;
      values.push(negative ? -Number(n.text) : Number(n.text));
    }
    ts.forEachChild(n, visit);
  };
  visit(a.initializer);
  return values.length > 0 && values.every((v) => v < 0);
}

/** The className text of every JSX element enclosing this one. */
function ancestorClasses(el: ts.JsxOpeningLikeElement, sf: ts.SourceFile): string[] {
  const out: string[] = [];
  const start = ts.isJsxOpeningElement(el) ? el.parent.parent : el.parent;
  for (let n: ts.Node | undefined = start; n !== undefined; n = n.parent) {
    if (ts.isJsxElement(n)) {
      const c = attr(n.openingElement, "className", sf);
      if (c?.initializer !== undefined) out.push(c.initializer.getText(sf));
    }
  }
  return out;
}

type Site = { file: string; line: number; text: string; kind: Kind | null };

function scan(file: string, source: string = readFileSync(file, "utf-8")): Site[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const sites: Site[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) &&
      SUPPRESS.test(node.text)
    ) {
      const text = node.text;
      const el = ownerElement(node);
      const exception = EXCEPTIONS.find((x) => rel(file) === x.file && text.includes(x.classText));
      let kind: Kind | null = null;
      if (RING.test(text)) kind = "ring";
      else if (el !== null && neverTabStop(el, sf)) kind = "not-a-tab-stop";
      else if (el !== null && FRAME_INPUT.test(attr(el, "className", sf)?.initializer?.getText(sf) ?? "") &&
        ancestorClasses(el, sf).some((c) => FRAME.test(c))) kind = "field-frame";
      else if (el !== null && ancestorClasses(el, sf).some((c) => WITHIN_RING.test(c))) kind = "focus-within";
      else if (exception !== undefined && exception.evidence(source.replace(/\r\n/g, "\n"))) kind = "exception";
      sites.push({ file: rel(file), line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text, kind });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return sites;
}

const SITES = walk(SRC).flatMap((f) => scan(f));
const count = (kind: Kind) => SITES.filter((s) => s.kind === kind).length;

describe("every outline-none in a component has a visible replacement", () => {
  it("none is left without one", () => {
    const bare = SITES.filter((s) => s.kind === null).map((s) => `${s.file}:${s.line}  ${s.text.trim()}`);
    expect(bare).toEqual([]);
  });

  it("the scan reaches the components, and each kind of replacement is in use", () => {
    expect(SITES.length).toBeGreaterThan(60);
    expect(count("ring")).toBeGreaterThan(40);
    expect(count("not-a-tab-stop")).toBeGreaterThanOrEqual(8);
    expect(count("field-frame")).toBe(5);
    expect(count("focus-within")).toBeGreaterThanOrEqual(1);
    expect(count("exception")).toBe(EXCEPTIONS.length);
  });

  it("each exception still matches a suppression, so none is stale", () => {
    for (const x of EXCEPTIONS) {
      expect(SITES.some((s) => s.file === x.file && s.kind === "exception"), x.file).toBe(true);
    }
  });

});

describe("the classifier, on snippets", () => {
  const kinds = (jsx: string) => scan(resolve(SRC, "snippet.tsx"), jsx).map((s) => s.kind);

  it("a bare suppression, or one replaced only by a border or background, has no replacement", () => {
    expect(kinds(`const A = () => <input className="px-2 focus:outline-none" />;`)).toEqual([null]);
    expect(kinds(`const A = () => <input className="border focus:border-bcc-accent focus:outline-none" />;`)).toEqual([null]);
    expect(kinds(`const A = () => <button className="focus:bg-bcc-surface-hover focus:outline-none" />;`)).toEqual([null]);
  });

  it("a ring on focus in the same class list counts", () => {
    expect(kinds(`const A = () => <input className="focus:outline-none focus:ring-2 focus:ring-bcc-accent" />;`)).toEqual(["ring"]);
    expect(kinds(`const A = () => <a className={\`x \${y} focus-visible:outline-none focus-visible:ring-2\`} />;`)).toEqual(["ring"]);
  });

  it("a zero-width ring or outline is not a ring", () => {
    expect(kinds(`const A = () => <input className="focus:outline-none focus:ring-0" />;`)).toEqual([null]);
    expect(kinds(`const A = () => <input className="focus:outline-none focus-visible:ring-[0px]" />;`)).toEqual([null]);
    expect(kinds(`const A = () => <input className="outline-none focus:outline-0" />;`)).toEqual([null]);
    expect(kinds(`const A = () => <div className="focus-within:ring-0"><input className="outline-none" /></div>;`)).toEqual([null]);
    expect(kinds(`const A = () => <input className="focus:outline-none focus:ring-1" />;`)).toEqual(["ring"]);
  });

  it("only an element that is never a Tab stop is excused by its tabIndex", () => {
    expect(kinds(`const A = () => <h3 tabIndex={-1} className="outline-none" />;`)).toEqual(["not-a-tab-stop"]);
    expect(kinds(`const A = () => <span tabIndex={f ? -1 : undefined} className="focus:outline-none" />;`)).toEqual(["not-a-tab-stop"]);
    expect(kinds(`const A = () => <li tabIndex={f ? 0 : -1} className="outline-none" />;`)).toEqual([null]);
  });

  it("a field-frame text box counts only inside its frame", () => {
    expect(kinds(`const A = () => <div className="bcc-field-frame p-2"><p><textarea className="bcc-field-frame-input focus:outline-none" /></p></div>;`)).toEqual(["field-frame"]);
    expect(kinds(`const A = () => <div className="p-2"><textarea className="bcc-field-frame-input focus:outline-none" /></div>;`)).toEqual([null]);
    expect(kinds(`const A = () => <div className="bcc-field-frame"><textarea className="focus:outline-none" /></div>;`)).toEqual([null]);
  });

  it("an ancestor ring on focus-within counts", () => {
    expect(kinds(`const A = () => <div className="focus-within:ring-1 focus-within:ring-bcc-accent"><input className="outline-none" /></div>;`)).toEqual(["focus-within"]);
  });

  it("a comment that mentions outline-none is not a site", () => {
    expect(kinds(`// focus:outline-none
const A = () => <div className="p-2">{/* outline-none */}</div>;`)).toEqual([]);
  });
});

describe("the audit's sites (B-15)", () => {
  it("the five borderless text boxes are field-frame inputs inside their frame", () => {
    const frames = SITES.filter((s) => s.kind === "field-frame").map((s) => s.file).sort();
    expect(frames).toEqual([
      "src/components/blog/ChainTagsPicker.tsx",
      "src/components/blog/DisclosureBlock.tsx",
      "src/components/blog/TagsInput.tsx",
      "src/components/composer/Composer.tsx",
      "src/components/feed/CommentDrawer.tsx",
    ]);
  });

  it("stacked rows and scrolling GIF grids keep the global ring, inset", () => {
    for (const file of [
      "src/components/ui/ActionMenu.tsx",
      "src/components/composer/MentionPopover.tsx",
      "src/components/composer/GifPicker.tsx",
      "src/components/feed/CommentGifPicker.tsx",
    ]) {
      const s = read(file);
      expect(s, file).toContain("focus-visible:outline-offset-[-2px]");
      expect(SITES.some((x) => x.file === file && x.text.includes("focus-visible:outline-offset-[-2px]")), file).toBe(false);
    }
  });

  it("the plain inputs suppress nothing, so the global ring shows", () => {
    for (const file of ["src/components/blog/SourcesField.tsx", "src/components/groups/GroupMembershipAdmin.tsx"]) {
      expect(SITES.filter((s) => s.file === file), file).toEqual([]);
    }
  });

  it("the three tag inputs are named by their visible label", () => {
    for (const [file, id] of [
      ["src/components/blog/TagsInput.tsx", "labelId"],
      ["src/components/blog/ChainTagsPicker.tsx", "labelId"],
      ["src/components/blog/DisclosureBlock.tsx", "tickersLabelId"],
    ] as const) {
      const s = read(file);
      expect(s, file).toContain(`<span id={${id}} className="bcc-mono`);
      expect(s, file).toContain(`aria-labelledby={${id}}`);
    }
  });
});

// ── CSS ───────────────────────────────────────────────────────────────

const CSS_FILES = ["src/app/globals.css", "src/components/preloader/preloader.css"];

/** Elements styled `outline: none` that are never a Tab stop. */
const CSS_NOT_A_TAB_STOP: ReadonlyArray<{ selector: string; evidence: [string, RegExp] }> = [
  // The skip link's target: <main id="main" tabIndex={-1}> (one-main-landmark.test.tsx).
  { selector: "#main:focus", evidence: ["src/components/layout/AppShell.tsx", /<main[^>]*id="main"[^>]*tabIndex=\{-1\}/] },
  // The tour card, focused from code.
  { selector: ".bcc-tour-pop", evidence: ["src/components/tour/TourLayer.tsx", /tabIndex=\{-1\}\s*className=\{"bcc-tour-pop"/] },
];

describe("every outline: none in CSS has a visible replacement", () => {
  // Per file, so a rule's index is its order in its own file.
  const byFile = CSS_FILES.map((f) => cssRules(read(f)));
  const rules = byFile.flat();
  const suppressing = rules.filter((r) => /(?:^|[;\s])outline:\s*(?:none|0)\s*(?:;|$)/.test(r.body));

  it("finds the suppressing rules", () => {
    expect(suppressing.map((r) => r.selector)).toEqual(
      expect.arrayContaining(["#main:focus", ".bcc-search-input", ".bcc-auth-input", ".bcc-onb-textarea:focus", ".bcc-tour-pop"]),
    );
  });

  it("each draws the ring token on :focus-visible, or is never a Tab stop", () => {
    for (const r of suppressing) {
      const skip = CSS_NOT_A_TAB_STOP.find((x) => x.selector === r.selector);
      if (skip !== undefined) {
        const [file, re] = skip.evidence;
        expect(re.test(read(file)), `${r.selector}: ${file}`).toBe(true);
        continue;
      }
      const base = r.selector.replace(/:focus$/, "");
      const ring = rules.find((x) => x.selector === `${base}:focus-visible`);
      expect(ring?.body, r.selector).toMatch(/outline:\s*2px solid var\(--bcc-focus-ring\);/);
      if (ring === undefined) continue;
      const sameFile = byFile.some((f) => f.includes(ring) && f.includes(r));
      expect(sameFile, `${r.selector}: its ring rule is in another file`).toBe(true);
      expect(overrides(ring, ring.selector, r, r.selector), `${r.selector}: its :focus-visible rule loses to it`).toBe(true);
    }
  });

  it("the order check sees a ring rule that comes too early", () => {
    const tie = cssRules(".x:focus-visible { outline: 2px solid red; }\n.x:focus { outline: none; }");
    const [ring, supp] = [tie[0]!, tie[1]!];
    expect(overrides(ring, ring.selector, supp, supp.selector)).toBe(false);
    const fixed = cssRules(".x:focus { outline: none; }\n.x:focus-visible { outline: 2px solid red; }");
    expect(overrides(fixed[1]!, ".x:focus-visible", fixed[0]!, ".x:focus")).toBe(true);
    // A more specific ring wins wherever it is written.
    const spec = cssRules(".x:focus-visible { outline: 2px solid red; }\n.x { outline: none; }");
    expect(overrides(spec[0]!, ".x:focus-visible", spec[1]!, ".x")).toBe(true);
  });

  it("the order check follows Tailwind's build, not native @layer (SA3, #507)", () => {
    // A layered rule lands before every unlayered one: on a tie it loses.
    const layered = cssRules("@layer components { .x:focus-visible { outline: 2px solid red; } }\n.x:focus { outline: none; }");
    expect(overrides(layered[0]!, ".x:focus-visible", layered[1]!, ".x:focus")).toBe(false);
    // But no layer outranks specificity: native @layer would let the
    // unlayered suppression win here; Tailwind's output doesn't.
    const specific = cssRules("@layer components { .x.y:focus-visible { outline: 2px solid red; } }\n.x:focus { outline: none; }");
    expect(overrides(specific[0]!, ".x.y:focus-visible", specific[1]!, ".x:focus")).toBe(true);
    // Components land after base whatever the source order (native @layer
    // would rank them by first declaration, components first).
    const sections = cssRules("@layer components { .x:focus-visible { outline: 2px solid red; } }\n@layer base { .x:focus { outline: none; } }");
    expect(overrides(sections[0]!, ".x:focus-visible", sections[1]!, ".x:focus")).toBe(true);
    // A layer Tailwind doesn't move can't be ranked: it throws on a tie...
    const unknown = cssRules("@layer vendor { .x:focus { outline: none; } }\n.x:focus-visible { outline: 2px solid red; }");
    expect(() => overrides(unknown[1]!, ".x:focus-visible", unknown[0]!, ".x:focus")).toThrow(/Tailwind 3/);
    // ...and when the specificities differ, on either side (#509 review).
    // Tailwind keeps it as a native layer, so the unlayered suppression on a
    // bare selector would beat the more specific ring there.
    const ringInVendor = cssRules("@layer vendor { .x.y:focus-visible { outline: 2px solid red; } }\n.x { outline: none; }");
    expect(() => overrides(ringInVendor[0]!, ".x.y:focus-visible", ringInVendor[1]!, ".x")).toThrow(/Tailwind 3/);
    const suppressionInVendor = cssRules("@layer vendor { .x { outline: none; } }\n.x:focus-visible { outline: 2px solid red; }");
    expect(() => overrides(suppressionInVendor[1]!, ".x:focus-visible", suppressionInVendor[0]!, ".x")).toThrow(/Tailwind 3/);
  });

  it("globals.css opens with the three @tailwind directives, which that order assumes", () => {
    const head = read("src/app/globals.css").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").trim();
    expect(head.startsWith("@tailwind base;\n@tailwind components;\n@tailwind utilities;")).toBe(true);
  });

  it("the field frame draws the ring token inset while its text box has keyboard focus", () => {
    const frame = rules.find((r) => r.selector === ".bcc-field-frame:has(.bcc-field-frame-input:focus-visible)");
    expect(frame?.body).toMatch(/outline:\s*2px solid var\(--bcc-focus-ring\);/);
    expect(frame?.body).toMatch(/outline-offset:\s*-2px;/);
  });
});
