/**
 * WebKit (iPhone Safari) stops honouring `backface-visibility: hidden` on an
 * element that has both a border-radius and a box-shadow: after a flip the
 * turned-away face's content showed through the visible one, mirrored. The
 * card faces have both, so the away-facing face is also made invisible, and
 * the swap happens when the card is edge-on. This pins that rule, derives
 * the edge-on moment from the turn's own curve, and pins the things the rule
 * must not break: the flat hovercard, reduced motion, focus on the incoming
 * face, and a flip reversed part-way.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8").replace(/\r\n/g, "\n");

const FRONT_AWAY = ".bcc-card:not(.is-flat).is-flipped > .bcc-card-face:not(.bcc-card-back)";
const BACK_AWAY = ".bcc-card:not(.is-flat):not(.is-flipped) > .bcc-card-back";
const ALL_FACES = ".bcc-card:not(.is-flat) > .bcc-card-face";

/** The declarations of the first rule whose selector list ends with `last`. */
function bodyOf(last: string, from = 0): string {
  const at = css.indexOf(`${last} {`, from);
  expect(at, `${last} {…} not found`).toBeGreaterThan(-1);
  const open = css.indexOf("{", at);
  return css.slice(open + 1, css.indexOf("}", open));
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
  it("the trigger is still on the face (so the guard below stays needed)", () => {
    const face = bodyOf(".bcc-card-face");
    expect(face).toMatch(/backface-visibility:\s*hidden/);
    expect(face).toMatch(/border-radius:/);
    expect(face).toMatch(/box-shadow:/);
  });

  it("makes the away-facing face invisible with opacity, never the facing one", () => {
    expect(bodyOf(FRONT_AWAY)).toMatch(/opacity:\s*0\b/);
    // One selector list: the back only while NOT flipped, the front only
    // while flipped, so one of them is always shown.
    expect(css).toContain(`${BACK_AWAY},\n  ${FRONT_AWAY} {`);
  });

  it("uses opacity, not visibility: the incoming face must take focus at once", () => {
    expect(bodyOf(FRONT_AWAY)).not.toMatch(/visibility/);
    // CardFactory focuses the flip chip of the face now showing, right after the flip.
    const factory = readFileSync(resolve(process.cwd(), "src/components/cards/CardFactory.tsx"), "utf-8");
    expect(factory).toMatch(/\.bcc-card-flip-chip`\)\?\.focus\(\)/);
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

    const media = css.indexOf("@media (prefers-reduced-motion: no-preference) {\n    " + ALL_FACES);
    expect(media, "the delay must sit in a no-preference media block").toBeGreaterThan(-1);
    const t = bodyOf(ALL_FACES, media).match(/transition:\s*opacity 0s linear ([\d.]+)s/);
    expect(t, "faces need a 0s opacity step with a delay").not.toBeNull();
    // Within 5 ms of the true edge-on time: a late swap shows the wrong face.
    expect(Math.abs(Number(t?.[1]) - edgeOn)).toBeLessThan(0.005);
  });

  it("has no delay under reduced motion (no transition outside the no-preference block)", () => {
    const first = css.indexOf(`${BACK_AWAY},`);
    const media = css.indexOf("@media (prefers-reduced-motion: no-preference) {\n    " + ALL_FACES);
    expect(css.slice(first, media)).not.toMatch(/transition:\s*opacity/);
  });
});
