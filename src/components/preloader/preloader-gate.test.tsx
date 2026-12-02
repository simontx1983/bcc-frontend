/**
 * The opening logo animation (UI audit A4, Phillip 2026-12-02): first load of
 * a session only, under a second, never for reduced-motion users, never on
 * sign-in or sign-up. The gate script decides before the first paint; the
 * Preloader unmounts when it skipped.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
    act(() => {
      vi.advanceTimersByTime(T_GONE);
    });
    expect(container.querySelector(".bcc-preloader")).toBeNull();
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
    // Only comments and whitespace between the gate and the overlay.
    const between = layout
      .slice(gate, overlay)
      .replace(/<script dangerouslySetInnerHTML=\{\{ __html: PRELOADER_GATE_SCRIPT \}\} \/>/, "")
      .replace(/<noscript dangerouslySetInnerHTML=\{\{ __html: `<style>\$\{PRELOADER_HIDE_CSS\}<\/style>` \}\} \/>/, "")
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    expect(between.trim()).toBe("");
  });

  it("the gate is a plain module (the server layout reads its script as a string)", () => {
    const gate = read("src/components/preloader/preloader-gate.ts");
    expect(gate).not.toMatch(/^"use client"/m);
    expect(gate).not.toMatch(/from "react"/);
  });

  it("the overlay's fade fits the exit window (T_GONE - T_EXIT)", () => {
    const css = read("src/components/preloader/preloader.css");
    expect(css).toContain(`transition: opacity ${T_GONE - T_EXIT}ms ease, visibility ${T_GONE - T_EXIT}ms ease;`);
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
    expect(read("src/app/(legal)/cookies/page.tsx")).toMatch(/name: "Intro animation flag", type: "Session storage"/);
  });
});
