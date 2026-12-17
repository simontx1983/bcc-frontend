/**
 * The opening logo animation (UI audit A4, Phillip 2026-12-02): first load of
 * a session only, under a second, never for reduced-motion users, never on
 * sign-in or sign-up. The gate script decides before the first paint; the
 * Preloader unmounts when it skipped.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stripComments } from "@/app/source-comments.testing";
import {
  PRELOADER_GATE_SCRIPT,
  PRELOADER_OPT_OUT_ATTR,
  PRELOADER_SEEN_KEY,
  PRELOADER_SKIP_STYLE_ID,
} from "@/components/preloader/preloader-gate";
import { Preloader, T_EXIT, T_FILL, T_GONE } from "@/components/preloader/Preloader";

function setReducedMotion(reduce: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduce && q.includes("prefers-reduced-motion"),
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function runGate(path = "/") {
  window.history.pushState({}, "", path);
  new Function(PRELOADER_GATE_SCRIPT)();
}

const skipped = () => document.getElementById(PRELOADER_SKIP_STYLE_ID) !== null;

beforeEach(() => {
  window.sessionStorage.clear();
  document.getElementById(PRELOADER_SKIP_STYLE_ID)?.remove();
  setReducedMotion(false);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.pushState({}, "", "/");
});

describe("the gate script (runs before the first paint)", () => {
  it("first load of the session: plays, and marks the session as seen", () => {
    runGate("/");
    expect(skipped()).toBe(false);
    expect(window.sessionStorage.getItem(PRELOADER_SEEN_KEY)).toBe("1");
  });

  it("any later load in the session: skipped, the overlay hidden by a style", () => {
    runGate("/");
    runGate("/explore");
    expect(skipped()).toBe(true);
    expect(document.getElementById(PRELOADER_SKIP_STYLE_ID)?.textContent).toContain(".bcc-preloader{display:none!important}");
  });

  it("reduced motion: never plays, not even on the first load", () => {
    setReducedMotion(true);
    runGate("/");
    expect(skipped()).toBe(true);
  });

  it("sign-in and sign-up (and their sub-paths): never plays", () => {
    for (const path of ["/login", "/signup", "/signup/verify"]) {
      window.sessionStorage.clear();
      document.getElementById(PRELOADER_SKIP_STYLE_ID)?.remove();
      runGate(path);
      expect(skipped(), path).toBe(true);
    }
  });

  it("only those exact routes: a path that merely starts with the letters still plays", () => {
    runGate("/loginhelp");
    expect(skipped()).toBe(false);
  });

  it("no session storage (private mode): does nothing, throws nothing; the animation plays as before", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => runGate("/")).not.toThrow();
    expect(skipped()).toBe(false);
  });
});

describe("the Preloader", () => {
  it("unmounts at once when the gate skipped this load", () => {
    runGate("/login");
    const { container } = render(<Preloader />);
    expect(container.querySelector(".bcc-preloader")).toBeNull();
  });

  it("unmounts at once on a page that opts out (404, error), even on a first visit", () => {
    runGate("/no-such-page");
    const marker = document.createElement("div");
    marker.setAttribute(PRELOADER_OPT_OUT_ATTR, "");
    document.body.appendChild(marker);
    const { container } = render(<Preloader />);
    expect(container.querySelector(".bcc-preloader")).toBeNull();
    marker.remove();
  });

  it("otherwise plays once and is gone in under a second", () => {
    vi.useFakeTimers();
    runGate("/");
    const { container } = render(<Preloader />);
    expect(container.querySelector(".bcc-preloader")).not.toBeNull();
    expect(T_FILL).toBeLessThan(T_EXIT);
    expect(T_EXIT).toBeLessThan(T_GONE);
    expect(T_GONE).toBeLessThan(1000);
    // Still there one millisecond before T_GONE, so the unmount can't come
    // early (a setTimeout(…, 0) would otherwise pass), and gone at T_GONE.
    act(() => {
      vi.advanceTimersByTime(T_GONE - 1);
    });
    expect(container.querySelector(".bcc-preloader")).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(container.querySelector(".bcc-preloader")).toBeNull();
  });
});

/**
 * Credibility audit 2026-12-03, #10: the logo used to wait for hydration, so
 * a slow phone showed a blank screen before the animation began. The run is
 * now CSS timed from the first paint, so the server HTML must already be the
 * whole animation, with nothing for React to switch on.
 */
describe("the run starts at the first paint, not at hydration", () => {
  const css = stripComments(
    readFileSync(resolve(process.cwd(), "src/components/preloader/preloader.css"), "utf-8").replace(/\r\n/g, "\n"),
    "preloader.css",
  );

  it("the server HTML is the plain overlay, with every path measured by pathLength", () => {
    const html = renderToStaticMarkup(<Preloader />);
    expect(html).toMatch(/^<div class="bcc-preloader"/);
    expect(html.match(/pathLength="1"/g)).toHaveLength(3);
  });

  it("no CSS waits on a class that only JavaScript could add", () => {
    expect(css).not.toMatch(/\.bcc-preloader--/);
  });

  // [path, draw delay + duration, fill delay, fill delay + duration], in ms.
  const timings = (id: string) => {
    const block = css.slice(css.indexOf(`.bcc-preloader #${id} {`));
    const rule = block.slice(0, block.indexOf("}"));
    const draw = rule.match(/bcc-draw (\d+)ms \S+(?: \S+)* (\d+)ms forwards/);
    const fill = rule.match(/bcc-fill (\d+)ms \S+ (\d+)ms forwards/);
    if (!draw || !fill) throw new Error(`no draw/fill animation for #${id}`);
    return {
      drawEnd: Number(draw[2]) + Number(draw[1]),
      fillStart: Number(fill[2]),
      fillEnd: Number(fill[2]) + Number(fill[1]),
    };
  };

  for (const id of ["bcc-p0", "bcc-p1", "bcc-p2"]) {
    it(`#${id} is drawn by T_FILL and filled between T_FILL and T_EXIT`, () => {
      const t = timings(id);
      expect(t.drawEnd).toBeLessThanOrEqual(T_FILL);
      expect(t.fillStart).toBeGreaterThanOrEqual(T_FILL);
      expect(t.fillEnd).toBeLessThanOrEqual(T_EXIT);
    });
  }

  it("reduced motion never shows it, even when the gate could not run", () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.bcc-preloader \{\s*display: none !important;\s*\}\s*\}/,
    );
  });
});

describe("wiring", () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

  it("the root layout runs the gate directly before the overlay, with a no-JavaScript fallback", () => {
    const layout = read("src/app/layout.tsx").replace(/\r\n/g, "\n");
    const gate = layout.indexOf("<script dangerouslySetInnerHTML={{ __html: PRELOADER_GATE_SCRIPT }} />");
    const fallback = layout.indexOf("<noscript dangerouslySetInnerHTML={{ __html: `<style>${PRELOADER_HIDE_CSS}</style>` }} />");
    // The element on its own line (the comment above it also says "<Preloader />").
    const overlay = layout.search(/^[ \t]*<Preloader \/>[ \t]*$/m);
    expect(gate).toBeGreaterThan(-1);
    expect(fallback).toBeGreaterThan(gate);
    expect(overlay).toBeGreaterThan(fallback);
    // Only comments and whitespace between the gate and the overlay. Comments
    // are blanked in place, so the offsets above still hold; a JSX comment
    // leaves its empty braces, which go too.
    const between = stripComments(layout, "src/app/layout.tsx")
      .slice(gate, overlay)
      .replace(/<script dangerouslySetInnerHTML=\{\{ __html: PRELOADER_GATE_SCRIPT \}\} \/>/, "")
      .replace(/<noscript dangerouslySetInnerHTML=\{\{ __html: `<style>\$\{PRELOADER_HIDE_CSS\}<\/style>` \}\} \/>/, "")
      .replace(/\{\s*\}/g, "");
    expect(between.trim()).toBe("");
  });

  it("the gate is a plain module (the server layout reads its script as a string)", () => {
    const gate = read("src/components/preloader/preloader-gate.ts");
    expect(gate).not.toMatch(/^"use client"/m);
    expect(gate).not.toMatch(/from "react"/);
  });

  it("the overlay's fade starts at T_EXIT and fits the exit window (T_GONE - T_EXIT)", () => {
    const css = read("src/components/preloader/preloader.css");
    expect(css).toContain(`animation: bcc-preloader-out ${T_GONE - T_EXIT}ms ease ${T_EXIT}ms forwards;`);
  });

  it("the overlay never blocks the pointer, and a page carrying the opt-out marker hides it", () => {
    const css = read("src/components/preloader/preloader.css").replace(/\r\n/g, "\n");
    const overlay = css.slice(css.indexOf(".bcc-preloader {"), css.indexOf("}", css.indexOf(".bcc-preloader {")));
    expect(overlay).toContain("pointer-events: none;");
    expect(css).toMatch(/body:has\(\[data-bcc-no-preloader\]\) \.bcc-preloader \{\s*display: none !important;\s*\}/);
  });

  it("the 404 page, the profile error page and the root error page carry the opt-out marker", () => {
    expect(read("src/components/errors/NotFoundContent.tsx")).toContain('data-bcc-no-preloader=""');
    expect(read("src/app/(main)/(app)/u/[handle]/error.tsx")).toContain('data-bcc-no-preloader=""');
    // app/error.tsx and app/global-error.tsx both render AppErrorPage.
    expect(read("src/components/errors/AppErrorPage.tsx")).toContain('data-bcc-no-preloader=""');
  });

  it("the Cookies page lists the session flag", () => {
    expect(read("src/app/(main)/(app)/(info)/cookies/page.tsx")).toMatch(/name: "Intro animation flag", type: "Session storage"/);
  });
});
