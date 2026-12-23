/**
 * WebKit (iPhone Safari) stops honouring `backface-visibility: hidden` on an
 * element that has both a border-radius and a box-shadow: after a flip the
 * turned-away face's content showed through the visible one, mirrored. The
 * card faces have both, so the away-facing face is also made invisible, and
 * the swap happens when the card is edge-on. This pins that rule, derives
 * the edge-on moment from the turn's own curve, and pins the things the rule
 * must not break: the flat hovercard and reduced motion, and that Blink,
 * which hides a turned-away face itself, is left out of it.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8")
  .replace(/\r\n/g, "\n")
  // One space between tokens: nesting changes the indentation, not the rule.
  .replace(/\s+/g, " ");

const FRONT_AWAY = ".bcc-card:not(.is-flat).is-flipped > .bcc-card-face:not(.bcc-card-back)";
const BACK_AWAY = ".bcc-card:not(.is-flat):not(.is-flipped) > .bcc-card-back";
const ALL_FACES = ".bcc-card:not(.is-flat) > .bcc-card-face";
const GATE = "@supports not (-webkit-app-region: drag) {";
const NO_PREFERENCE = "@media (prefers-reduced-motion: no-preference) {";

/** What sits between the `{` that ends `header` and its matching `}`. */
function blockOf(source: string, header: string, from = 0): string {
  const at = source.indexOf(header, from);
  expect(at, `${header} … not found`).toBeGreaterThan(-1);
  let depth = 1;
  const start = at + header.length;
  for (let i = start; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(start, i);
  }
  throw new Error(`${header} … never closes`);
}

/** The declarations of the first rule whose selector list ends with `last`. */
function bodyOf(last: string, source = css): string {
  const at = source.indexOf(`${last} {`);
  expect(at, `${last} {…} not found`).toBeGreaterThan(-1);
  return source.slice(source.indexOf("{", at) + 1, source.indexOf("}", at));
}

/** Seconds into a `duration` turn at which a cubic-bezier reaches `progress`. */
function timeAtProgress(x1: number, y1: number, x2: number, y2: number, duration: number, progress: number): number {
  const at = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid, y1, y2) < progress) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2, x1, x2) * duration;
}

describe("card faces in WebKit", () => {
  const gated = blockOf(css, GATE);

  it("the trigger is still on the face (so the guard below stays needed)", () => {
    const face = bodyOf(".bcc-card-face");
    expect(face).toMatch(/backface-visibility:\s*hidden/);
    expect(face).toMatch(/border-radius:/);
    expect(face).toMatch(/box-shadow:/);
  });

  it("is gated on an engine without -webkit-app-region (Blink hides a turned-away face itself), and only there", () => {
    // Every use of the two selectors sits inside the gate, none outside it.
    const outside = css.replace(`${GATE}${gated}}`, "");
    expect(outside).not.toContain(`${BACK_AWAY},`);
    expect(outside).not.toContain(`${FRONT_AWAY} {`);
    expect(outside).not.toContain(`${ALL_FACES} {`);
    expect(gated).toContain(`${BACK_AWAY},`);
    expect(gated).toContain(`${ALL_FACES} {`);
  });

  it("makes the away-facing face invisible with opacity, never the facing one", () => {
    expect(bodyOf(FRONT_AWAY, gated)).toMatch(/opacity:\s*0\b/);
    // One selector list: the back only while NOT flipped, the front only
    // while flipped, so one of them is always shown.
    expect(gated).toContain(`${BACK_AWAY}, ${FRONT_AWAY} {`);
  });

  it("uses opacity, not visibility: the incoming face must take focus at once", () => {
    // A hidden element cannot be focused, and CardFactory moves focus to the
    // flip chip of the face now showing, right after a flip. That focus move
    // is a behaviour test in src/app/hidden-tab-stops.test.tsx; jsdom cannot
    // tell opacity from visibility for focus, so what is pinned here is the
    // declaration itself.
    expect(bodyOf(FRONT_AWAY, gated)).not.toMatch(/visibility|display/);
    expect(bodyOf(ALL_FACES, blockOf(gated, NO_PREFERENCE))).not.toMatch(/visibility|display/);
  });

  it("leaves the flat hovercard alone (it cross-fades with opacity)", () => {
    expect(FRONT_AWAY).toContain(":not(.is-flat)");
    expect(BACK_AWAY).toContain(":not(.is-flat)");
    expect(ALL_FACES).toContain(":not(.is-flat)");
  });

  it("swaps both faces together at the edge-on moment, derived from the curve", () => {
    const card = bodyOf(".bcc-card");
    const m = card.match(/transition:\s*transform\s+([\d.]+)s\s+cubic-bezier\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)\s*\)/);
    expect(m, ".bcc-card transform transition not found").not.toBeNull();
    const [duration, x1, y1, x2, y2] = (m ?? []).slice(1).map(Number) as [number, number, number, number, number];
    // 90 degrees of a 180 degree turn is progress 0.5.
    const edgeOn = timeAtProgress(x1, y1, x2, y2, duration, 0.5);
    expect(edgeOn).toBeGreaterThan(0.05);
    expect(edgeOn).toBeLessThan(0.15);

    const t = bodyOf(ALL_FACES, blockOf(gated, NO_PREFERENCE)).match(/transition:\s*opacity 0s linear ([\d.]+)s/);
    expect(t, "faces need a 0s opacity step with a delay, inside a no-preference media block").not.toBeNull();
    // Within 5 ms of the true edge-on time: a late swap shows the wrong face.
    expect(Math.abs(Number(t?.[1]) - edgeOn)).toBeLessThan(0.005);
  });

  it("has no delay under reduced motion (no transition outside the no-preference block)", () => {
    const withoutMedia = gated.replace(`${NO_PREFERENCE}${blockOf(gated, NO_PREFERENCE)}}`, "");
    expect(withoutMedia).toContain(`${BACK_AWAY}, ${FRONT_AWAY} {`);
    expect(withoutMedia).not.toMatch(/transition/);
  });
});
