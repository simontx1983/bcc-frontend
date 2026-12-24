/**
 * R6: iOS Safari zooms the page into any focused field whose text is under
 * 16px, and leaves it zoomed. One rule in globals.css gives every field 16px
 * where touch is the main pointer; computers keep each field's own size.
 *
 * jsdom does no layout, so this reads the source. It holds the three things
 * that could quietly break the rule:
 *   1. it is there, for all three kinds of field, on touch devices only;
 *   2. nothing in globals.css that makes a field's text smaller beats it, and
 *      no field carries a size that would (`!text-…`, an inline size);
 *   3. it doesn't shrink a field that is meant to be larger.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { cssRules, overrides, specificity, type CssRule } from "@/app/css-rules.testing";
import { stripComments } from "@/app/source-comments.testing";
import { SRC_ROOT, sourceFiles } from "@/app/source-tree.testing";
import { openTagAt } from "@/app/tap-target-scan.testing";

const RULES = cssRules(readFileSync(resolve(SRC_ROOT, "app/globals.css"), "utf8"));
const KINDS = ["input", "select", "textarea"] as const;

const touchRules = RULES.filter(
  (r) => r.media === "(pointer: coarse)" && r.selectors.some((s) => /^(?:input|select|textarea)\b/.test(s)),
);
const rule = touchRules[0] as CssRule;

/** px of a `font-size: 14px` / `0.8rem` declaration, or null when it can't be read. */
function sizePx(value: string): number | null {
  const m = /^([\d.]+)(px|rem)$/.exec(value.trim());
  return m === null ? null : Number(m[1]) * (m[2] === "rem" ? 16 : 1);
}

/** Every text field tag in the source, with its file. */
const FIELDS: Array<{ at: string; tag: string }> = [];
for (const f of sourceFiles()) {
  if (!f.rel.endsWith(".tsx") || f.rel.endsWith(".test.tsx")) continue;
  const code = stripComments(f.code, f.rel);
  for (const m of code.matchAll(/<(?:input|select|textarea|OneTimeCodeInput|SyncedInput|AutoSubmitSelect)\s/g)) {
    let tag: string;
    try {
      tag = openTagAt(code, m.index);
    } catch {
      continue; // a `<` that opens no tag
    }
    if (/\btype="(?:checkbox|radio|hidden|file|range|color)"/.test(tag)) continue;
    FIELDS.push({ at: `${f.rel}:${code.slice(0, m.index).split("\n").length}`, tag });
  }
}

describe("fields have 16px text on touch devices", () => {
  it("one rule, for input, select and textarea, touch only", () => {
    expect(touchRules).toHaveLength(1);
    expect(rule.selectors.map((s) => /^[a-z]+/.exec(s)?.[0])).toEqual([...KINDS]);
    expect(rule.body.replace(/\s+/g, " ").trim()).toBe("font-size: 16px;");
    // `any-pointer` would also match a computer with a touch screen.
    expect(rule.media).not.toMatch(/any-pointer/);
  });

  it("it beats a size class: more specific than one class, in any order", () => {
    for (const s of rule.selectors) {
      // specificity() doesn't weigh the arguments of :not(); the browser
      // counts them, one class. Without the :not() it would be one type.
      const not = /^[a-z]+:not\((\.[\w-]+(?:, \.[\w-]+)*)\)$/.exec(s);
      expect(not, s).not.toBeNull();
      expect(specificity(s)).toEqual([0, 1, 1]);
    }
  });

  it("no rule in globals.css that a field can match makes its text smaller again", () => {
    const smaller = RULES.flatMap((r) => {
      const size = /(?:^|[;\s])font-size:\s*([^;]+)/.exec(r.body)?.[1];
      if (size === undefined || r === rule) return [];
      const px = sizePx(size);
      if (px !== null && px >= 16) return [];
      return r.selectors
        .filter((s) => !/::(?:placeholder|before|after|file-selector-button)/.test(s))
        .filter((s) => /(?:^|[\s>+~])(?:input|select|textarea)\b[^\s>+~]*$|(?:input|select|textarea|field)[\w-]*$/.test(s))
        .filter((s) => !/\[type="(?:checkbox|radio|file)"\]/.test(s))
        .filter((s) => !rule.selectors.every((mine) => overrides(rule, mine, r, s)))
        .map((s) => `${s} { font-size: ${size} }`);
    });
    expect(smaller).toEqual([]);
  });

  it("a field may shrink in its row, and any width class still decides", () => {
    // In the GIF picker at 320px the bigger text pushed the close button off
    // the screen. :where() weighs nothing, so `min-w-…` classes win; a
    // checkbox isn't in it, because it would be squeezed beside long text.
    const shrink = RULES.filter((r) => r.media === rule.media && /min-width:\s*0;/.test(r.body));
    expect(shrink.map((r) => r.selector)).toEqual([
      ':where(input:not([type="checkbox"], [type="radio"]), select, textarea)',
    ]);
  });

  it("the header search's filter leaves room to type", () => {
    const filter = RULES.filter((r) => r.media === rule.media && r.selector === ".bcc-search select");
    expect(filter.map((r) => r.body.trim())).toEqual(["max-width: 132px;"]);
  });

  it("from 768px the filter is as wide as its choice, so no choice is cut off", () => {
    // At 16px "Validators", "Communities" and "NFT Collections" need more
    // than 132px. Only where the browser can size a select to its choice:
    // elsewhere it would always be as wide as the longest one.
    const wide = RULES.filter((r) => r.selector === ".bcc-search select" && r.media !== rule.media);
    expect(wide).toHaveLength(1);
    expect(wide[0]?.media).toContain("(pointer: coarse)");
    expect(wide[0]?.media).toContain("(min-width: 768px)");
    expect(wide[0]?.body.replace(/\s+/g, " ").trim()).toBe("field-sizing: content; max-width: none;");
    expect(RULES.indexOf(wide[0] as CssRule)).toBeGreaterThan(
      RULES.findIndex((r) => r.selector === ".bcc-search select"),
    );
  });

  it("the scan sees the fields", () => {
    expect(FIELDS.length).toBeGreaterThan(80);
  });

  it("no field forces its own size: no important size class, no inline size under 16px", () => {
    const forced = FIELDS.filter(({ tag }) => {
      if (/!text-(?:xs|sm|base|\[\d)/.test(tag)) return true;
      const inline = /fontSize:\s*(?:"([^"]+)"|(\d+))/.exec(tag);
      if (inline === null) return false;
      const px = inline[2] !== undefined ? Number(inline[2]) : sizePx(inline[1] ?? "");
      return px === null || px < 16;
    });
    expect(forced.map((f) => f.at)).toEqual([]);
  });

  it("a field meant to be larger is left alone", () => {
    const larger = new Set<string>();
    for (const { tag } of FIELDS) {
      for (const m of tag.matchAll(/(?<![\w:-])text-(?:lg|xl|\dxl|\[(\d+)px\])/g)) {
        if (m[1] !== undefined && Number(m[1]) <= 16) continue;
        larger.add(`.${m[0]}`);
      }
    }
    expect([...larger]).toContain(".text-2xl"); // the title and name fields
    for (const s of rule.selectors) {
      const left = (/:not\(([^)]*)\)/.exec(s)?.[1] ?? "").split(", ");
      expect(left).toEqual(expect.arrayContaining([...larger]));
    }
  });
});
