/**
 * An article arrives exactly as its author typed it, so this renderer decides
 * what is markup. Its rules: a typed HTML tag is shown as characters, in a
 * code block too, and a link works only for http, https and mailto (or a path
 * on this site). With the REAL highlighter, whose output is the one piece of
 * HTML the renderer inserts.
 */

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// The renderer may ask where BCC's own uploads live; that setting is not there
// in a test run.
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://cms.example.test" } }));

import { BlogMarkdownRenderer } from "@/components/blog/markdown/BlogMarkdownRenderer";
import { shikiReady } from "@/lib/shiki";

const TYPED = [
  ["a script tag", "<script>window.typedHtmlRan = true</script>"],
  ["an image with an event attribute", '<img src="x" onerror="window.typedHtmlRan = true">'],
  ["an iframe", '<iframe src="https://example.test/"></iframe>'],
  ["a b tag", "<b>bold</b>"],
  ["a style tag", "<style>body{display:none}</style>"],
  ["an svg with an event attribute", '<svg onload="window.typedHtmlRan = true"></svg>'],
  ["a word between brackets", "stake <amount> now"],
] as const;

const TYPED_ELEMENTS = "script, img, iframe, b, style, svg, amount, object, embed";

function show(body: string): HTMLElement {
  return render(<BlogMarkdownRenderer body={body} />).container;
}

function expectOnlyText(container: HTMLElement, typed: string): void {
  expect(container.textContent).toContain(typed);
  expect(container.querySelectorAll(TYPED_ELEMENTS)).toHaveLength(0);
  const attributes = [...container.querySelectorAll("*")].flatMap((el) => el.getAttributeNames());
  expect(attributes.filter((name) => name.startsWith("on"))).toEqual([]);
  expect(window).not.toHaveProperty("typedHtmlRan");
}

beforeAll(async () => {
  expect(await shikiReady).not.toBeNull();
}, 30_000);

afterEach(cleanup);

describe("a typed HTML tag is shown as characters", () => {
  it.each(TYPED)("%s, on a line of its own", (_name, typed) => {
    expectOnlyText(show(`Before.\n\n${typed}\n\nAfter.`), typed);
  });

  it.each(TYPED)("%s, inside a sentence", (_name, typed) => {
    expectOnlyText(show(`Before ${typed} after.`), typed);
  });

  it.each(TYPED)("%s, in inline code", (_name, typed) => {
    expectOnlyText(show(`Before \`${typed}\` after.`), typed);
  });

  it.each(TYPED)("%s, in a highlighted code block", (_name, typed) => {
    // A known language and one the highlighter doesn't have.
    for (const language of ["jsx", "no-such-language"]) {
      const container = show(`\`\`\`${language}\n${typed}\n\`\`\``);
      expect(container.querySelector("pre.shiki")).not.toBeNull();
      expectOnlyText(container, typed);
      cleanup();
    }
  });

  it.each(TYPED)("%s, in a code block without a language", (_name, typed) => {
    const container = show(`\`\`\`\n${typed}\n\`\`\``);
    expect(container.querySelector("pre")).not.toBeNull();
    expectOnlyText(container, typed);
  });

  it("the signs in a comparison stay as typed", () => {
    const typed = "Commission < 10% & uptime > 99%";
    expect(show(typed).textContent).toContain(typed);
  });
});

describe("a link works only for http, https and mailto", () => {
  it.each([
    ["javascript", "[x](javascript:alert(1))"],
    ["javascript in mixed case", "[x](JaVaScRiPt:alert(1))"],
    ["javascript with a coded colon", "[x](javascript&#58;alert(1))"],
    ["javascript as a bare address", "<javascript:alert(1)>"],
    ["javascript as a reference", "[x][ref]\n\n[ref]: javascript:alert(1)"],
    ["data", "[x](data:text/html,hello)"],
    ["vbscript", "[x](vbscript:msgbox)"],
    ["ftp", "[x](ftp://example.test/file)"],
  ])("%s goes nowhere", (_name, body) => {
    const container = show(body);
    expect(container.textContent).not.toBe("");
    for (const link of container.querySelectorAll("a")) {
      expect(link.getAttribute("href") ?? "").toBe("");
    }
  });

  it.each([
    ["https", "[x](https://example.test/a)", "https://example.test/a"],
    ["http", "[x](http://example.test/a)", "http://example.test/a"],
    ["mailto", "[x](mailto:someone@example.test)", "mailto:someone@example.test"],
  ])("%s works", (_name, body, href) => {
    expect(show(body).querySelector("a")?.getAttribute("href")).toBe(href);
  });
});
