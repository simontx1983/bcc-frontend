import { describe, expect, it } from "vitest";

import { isTestFile, sourceFiles } from "@/app/source-tree.testing";

// A bad find-and-replace once turned `divide-bcc-border rounded-sm border` into
// `divide-bcc-rounded-bcc-lg border border`: a class that does not exist, and a
// doubled one. The page looked almost right, so nothing failed. These scans
// make that class of slip fail loudly.

const files = sourceFiles().filter((f) => f.rel.endsWith(".tsx") && !isTestFile(f.rel));

// A quoted run of class-like tokens: three or more, no spaces inside a token.
const CLASS_RUN = /["'`]([\w\-[\]:/.%()#,&>=~!@*]+(?: +[\w\-[\]:/.%()#,&>=~!@*]+){2,})["'`]/g;

// A bare layout or border word is allowed to appear once per string only.
const CHECKED_DUPLICATES = /^(?:[a-z0-9-]+:)*(?:border|rounded|flex|grid|block|hidden|inline-flex|relative|absolute|fixed|italic|underline|uppercase|truncate|transition|shrink-0|bcc-mono|bcc-stencil|bcc-panel|bcc-btn)(?:-[\w[\]/.%()#]+)?$/;

describe("class strings are not mangled", () => {
  it("has no token that glues one utility onto another (`divide-bcc-rounded-…`)", () => {
    const bad: string[] = [];
    for (const f of files) {
      // `rounded-bcc-md` and its variants (`md:rounded-full`) have `:` or a
      // space before `rounded`; a glued one has a `-`.
      for (const m of f.code.matchAll(/[\w:-]*-(?:bcc-)?rounded-[\w-]+/g)) {
        bad.push(`${f.rel}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("has no class string that repeats a border, radius or layout token", () => {
    const bad: string[] = [];
    for (const f of files) {
      for (const m of f.code.matchAll(CLASS_RUN)) {
        const tokens = (m[1] ?? "").split(/ +/);
        const seen = new Set<string>();
        for (const t of tokens) {
          if (!CHECKED_DUPLICATES.test(t)) continue;
          if (seen.has(t)) bad.push(`${f.rel}: "${t}" twice in "${(m[1] ?? "").slice(0, 80)}"`);
          seen.add(t);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("would catch the slip it exists for", () => {
    const slip = "flex flex-col divide-y divide-bcc-rounded-bcc-lg border border border-bcc-border";
    expect(slip.match(/[\w:-]*-(?:bcc-)?rounded-[\w-]+/g)).toEqual(["divide-bcc-rounded-bcc-lg"]);
    const dup = (slip.match(CLASS_RUN) ?? []).length;
    expect(dup).toBe(0); // unquoted: the scan only reads quoted runs
    const quoted = `"${slip}"`;
    const tokens = (quoted.match(CLASS_RUN) ?? []).length;
    expect(tokens).toBe(1);
  });
});
