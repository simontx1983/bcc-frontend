/**
 * source-comments.testing.ts: comment ranges that a regex can't get right.
 * The cases are the ones a `/\/\*[\s\S]*?\*\//` stripper gets wrong (A14
 * review): a `/*` inside a line comment, a string, a template or JSX text.
 */
import { describe, expect, it } from "vitest";

import { commentRanges, stripComments } from "@/app/source-comments.testing";

const texts = (code: string, file: string) => commentRanges(code, file).map(([s, e]) => code.slice(s, e));

describe("comment ranges from the TypeScript compiler", () => {
  it("finds line, block and JSX comments", () => {
    const code = [
      "// one",
      "/* two */ const a = 1; // three",
      "const b = <div>{/* four */}</div>;",
      "/** five */",
      "export const c = 2;",
    ].join("\n");
    expect(texts(code, "x.tsx")).toEqual(["// one", "/* two */", "// three", "/* four */", "/** five */"]);
  });

  it("a '/*' in a line comment, a string, a template, a regex or JSX text opens nothing", () => {
    const code = [
      "// the /settings/* routes",
      'const s = "/* not a comment";',
      "const t = `a // b /* c ${x} d */`;",
      "const r = /\\/\\*/;",
      "const j = <p>// text /* text */</p>;",
      "const after = 1; // real",
    ].join("\n");
    expect(texts(code, "x.tsx")).toEqual(["// the /settings/* routes", "// real"]);
  });

  it("stripping keeps offsets and lines, so positions still match the file", () => {
    const code = "a /* x\ny */ b // z\nc";
    const out = stripComments(code, "x.ts");
    expect(out).toHaveLength(code.length);
    expect(out.split("\n")).toHaveLength(3);
    expect(out.replace(/\s+/g, " ").trim()).toBe("a b c");
  });

  it("CSS: block comments only, and not inside strings", () => {
    const css = '.a { content: "/* no */"; } /* yes */ .b { background: url("x//y"); }';
    expect(texts(css, "x.css")).toEqual(["/* yes */"]);
  });
});
