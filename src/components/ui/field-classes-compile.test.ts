/**
 * Every class in the shared form-field list must compile to CSS under the
 * repo's own Tailwind config. A class Tailwind doesn't know (a variant that
 * isn't built in, a typo'd token) is dropped silently: the string looks right
 * in the source and nothing renders. `aria-invalid:border-bcc-danger` was
 * exactly that: Tailwind 3.4 has no bare `aria-invalid:` variant.
 *
 * Compiles through PostCSS with the real `tailwind.config.ts`, with the class
 * list as the only content, so a miss can't be hidden by the same class
 * appearing elsewhere in the tree.
 */
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { describe, expect, it } from "vitest";

import config from "../../../tailwind.config";
import {
  FIELD_INPUT_CLASS,
  FIELD_SELECT_CLASS,
  FIELD_TEXTAREA_CLASS,
} from "@/components/ui/field-classes";

async function compile(classes: string): Promise<string> {
  const result = await postcss([
    tailwindcss({ ...config, content: [{ raw: classes, extension: "html" }] }),
  ]).process("@tailwind utilities;", { from: undefined });
  return result.css;
}

describe("field classes compile under the repo's Tailwind config", () => {
  const all = {
    input: FIELD_INPUT_CLASS,
    textarea: FIELD_TEXTAREA_CLASS,
    select: FIELD_SELECT_CLASS,
  } as const;

  for (const [kind, cls] of Object.entries(all)) {
    it(`${kind}: every class produces a rule`, async () => {
      const css = await compile(cls);
      const missing = cls
        .split(/\s+/)
        .filter((c) => c !== "")
        // Tailwind escapes `: [ ] = ( )` etc. with a backslash in a selector.
        .filter((c) => !css.includes(`.${c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)}`));
      expect(missing).toEqual([]);
    }, 20_000);
  }

  it("the invalid-state border is keyed on aria-invalid=true", async () => {
    const css = await compile(FIELD_INPUT_CLASS);
    expect(css).toMatch(/\[aria-invalid="true"\]\s*\{\s*border-color:\s*var\(--bcc-danger\)/);
  });
});
