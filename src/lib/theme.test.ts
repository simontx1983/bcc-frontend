/** The theme on a browser that blocks site data, and on an ordinary one. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import { applyTheme, getStoredAccent, getStoredTheme, THEME_SCRIPT } from "@/lib/theme";
import { blockSiteData } from "@/test-support/blocked-storage";

const shown = () => [
  document.documentElement.getAttribute("data-theme"),
  document.documentElement.getAttribute("data-accent"),
];

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  applyTheme("dark", "primary"); // a save that works ends the fallback
  vi.unstubAllGlobals();
});

/** The page as the server sends it, then the script in it. */
function load() {
  document.documentElement.setAttribute("data-theme", "dark");
  document.documentElement.setAttribute("data-accent", "primary");
  new Function(THEME_SCRIPT)();
}

describe("the script before the first paint", () => {
  const save = (theme: string | null, accent: string | null) => {
    if (theme !== null) window.localStorage.setItem("bcc-theme", theme);
    if (accent !== null) window.localStorage.setItem("bcc-accent", accent);
  };

  it.each([
    ["light", "secondary", true, ["light", "secondary"]],
    ["dark", "primary", false, ["dark", "primary"]],
    [null, null, false, ["light", "primary"]],
    [null, null, true, ["dark", "primary"]],
    // Only the exact words count.
    ["Light", "third", true, ["dark", "primary"]],
    ['light" onload="x', '"><b>', false, ["light", "primary"]],
    ["", "", false, ["light", "primary"]],
  ])("saved %j and %j, system dark %j: %j, as the page's own code decides", (theme, accent, systemDark, expected) => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: systemDark && query === "(prefers-color-scheme: dark)" }));
    save(theme, accent);
    load();
    expect(shown()).toEqual(expected);
    expect([getStoredTheme(), getStoredAccent()]).toEqual(expected);
    expect([window.localStorage.getItem("bcc-theme"), window.localStorage.getItem("bcc-accent")]).toEqual([theme, accent]);
  });

  it("site data blocked: the system's setting", () => {
    blockSiteData();
    load();
    expect(shown()).toEqual(["light", "primary"]);
  });

  it("nothing to ask: the page stays as sent, without an error", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(load).not.toThrow();
    expect(shown()).toEqual(["dark", "primary"]);
  });

  // In the <body> the browser could paint before the script runs, because a
  // script waits for the style sheets above it.
  it("stands in the root layout's <head>, on an <html> that may differ from the server's", () => {
    const layout = stripComments(readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf-8").replace(/\r\n/g, "\n"), "layout.tsx");
    const html = layout.slice(layout.indexOf("<html\n"), layout.indexOf("<body>"));
    expect(html).toContain("suppressHydrationWarning");
    expect(html).toMatch(/<head>\s*<script dangerouslySetInnerHTML=\{\{ __html: THEME_SCRIPT \}\} \/>\s*<\/head>/);
  });

  // The same text for everybody. Changing it changes the hash a policy needs.
  it("is this text", () => {
    expect(THEME_SCRIPT).toBe(
      `(function(){var t,a;try{t=localStorage.getItem("bcc-theme");a=localStorage.getItem("bcc-accent")}catch(e){}try{var h=document.documentElement;if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";h.setAttribute("data-theme",t);h.setAttribute("data-accent",a==="secondary"?a:"primary")}catch(e){}})();`,
    );
  });
});

describe("site data blocked", () => {
  it("starts from the system's setting and the first accent", () => {
    blockSiteData();
    expect(getStoredTheme()).toBe("light");
    expect(getStoredAccent()).toBe("primary");
  });

  it("still changes the page, and keeps the choice until it is left", () => {
    blockSiteData();
    applyTheme("dark", "secondary");
    expect(shown()).toEqual(["dark", "secondary"]);
    expect(getStoredTheme()).toBe("dark");
    expect(getStoredAccent()).toBe("secondary");
  });
});

describe("an ordinary browser", () => {
  it("reads what it saved, also a change from another tab", () => {
    applyTheme("dark", "secondary");
    expect([getStoredTheme(), getStoredAccent()]).toEqual(["dark", "secondary"]);
    window.localStorage.setItem("bcc-theme", "light");
    expect(getStoredTheme()).toBe("light");
  });

  it("a save that fails keeps the choice; the next one that works is stored again", () => {
    applyTheme("light", "primary");
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    applyTheme("dark", "primary");
    expect(getStoredTheme()).toBe("dark");
    applyTheme("dark", "secondary");
    window.localStorage.setItem("bcc-theme", "light");
    expect(getStoredTheme()).toBe("light");
  });
});
