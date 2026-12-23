/**
 * source-comments.testing.ts: comment ranges that a regex can't get right.
 * The cases are the ones a `/\/\*[\s\S]*?\*\//` stripper gets wrong (A14
 * review): a `/*` inside a line comment, a string, a template or JSX text.
 */
import { describe, expect, it } from "vitest";

import { commentRanges, removeComments, stripComments } from "@/app/source-comments.testing";
import { sourceFiles } from "@/app/source-tree.testing";

// Walked at collection, outside any test's timer (source-tree.testing.ts).
const FILES = sourceFiles();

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

  it("removing deletes a comment's text but keeps its newlines, so lines still match", () => {
    expect(removeComments("a /* x\ny */ b // z\nc", "x.ts")).toBe("a \n b \nc");
    // A comment between two attributes no longer adds to the distance between them.
    const tag = '<div\n  role="tablist"\n  // a long note about the strip\n  className="flex" />';
    expect(removeComments(tag, "x.tsx")).toBe('<div\n  role="tablist"\n  \n  className="flex" />');
  });

  it("every source scan strips through here: the regex stripper is gone from src", () => {
    const old = ["/\\/\\*", "[\\s\\S]*?", "\\*\\//"].join("");
    const users = FILES
      .filter((f) => f.rel !== "app/source-comments.testing.ts" && f.rel !== "app/source-comments.test.ts")
      .filter((f) => f.code.includes(old))
      .map((f) => f.rel);
    expect(users, "strip comments with stripComments/removeComments from source-comments.testing.ts").toEqual([]);
  });

  it("CSS: block comments only, and not inside strings", () => {
    const css = '.a { content: "/* no */"; } /* yes */ .b { background: url("x//y"); }';
    expect(texts(css, "x.css")).toEqual(["/* yes */"]);
  });
});
