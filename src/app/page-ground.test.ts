/**
 * What the browser paints around the page (behind the window's scroll bar,
 * and past the ends when a phone pulls the page) is <html>'s background, or
 * <body>'s when <html> has none. It has to follow the design, light or dark.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

import { stripComments } from "@/app/source-comments.testing";

/** Without its comments. */
const read = (path: string) => stripComments(readFileSync(resolve(process.cwd(), "src/app", path), "utf-8").replace(/\r\n/g, "\n"), path);
const CSS = read("globals.css");

it.each(["layout.tsx", "global-error.tsx"])("%s gives <html> no background", (file) => {
  const tag = /<html\n[\s\S]*?\n {4}>/.exec(read(file))?.[0];
  expect(tag).toContain('lang="en"');
  expect(tag).not.toMatch(/background/i);
});

it("no rule gives <html> or :root a background, and <body> has the page's", () => {
  const rules = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ on: (m[1] ?? "").split(",").map((s) => s.trim()), body: m[2] ?? "" }));
  const forRoot = rules.filter(({ on }) => on.some((s) => /^(html|:root)(\[[^\]]*\]|:[\w-]+(\([^)]*\))?)*$/.test(s)));
  expect(forRoot.length).toBeGreaterThan(2);
  for (const { body } of forRoot) expect(body).not.toMatch(/(^|[;\s])background(-color|-image)?\s*:/);
  expect(rules.find(({ on }) => on.includes("body"))?.body).toContain("background-color: var(--bcc-bg)");
});
