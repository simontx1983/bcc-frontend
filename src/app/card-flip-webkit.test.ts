/**
 * WebKit (iPhone Safari) stops honouring `backface-visibility: hidden` on an
 * element that has both a border-radius and a box-shadow: after a flip the
 * turned-away face's content showed through the visible one. The card faces
 * have both, so each away-facing face is also hidden with `visibility`.
 * This pins that rule and the three things it must not break: the flat
 * hovercard, reduced motion, and a quick flip back.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf-8").replace(/\r\n/g, "\n");

const FRONT_AWAY = ".bcc-card:not(.is-flat).is-flipped > .bcc-card-face:not(.bcc-card-back)";
const BACK_AWAY = ".bcc-card:not(.is-flat):not(.is-flipped) > .bcc-card-back";

/** The declarations of the first rule whose selector list ends with `last`. */
function bodyOf(last: string, from = 0): string {
  const at = css.indexOf(`${last} {`, from);
  expect(at, `${last} {…} not found`).toBeGreaterThan(-1);
  const open = css.indexOf("{", at);
  return css.slice(open + 1, css.indexOf("}", open));
}

describe("card faces in WebKit", () => {
  it("the trigger is still on the face (so the guard below stays needed)", () => {
    const face = bodyOf(".bcc-card-face");
    expect(face).toMatch(/backface-visibility:\s*hidden/);
    expect(face).toMatch(/border-radius:/);
    expect(face).toMatch(/box-shadow:/);
  });

  it("hides the away-facing face with visibility, never the facing one", () => {
    expect(bodyOf(FRONT_AWAY)).toMatch(/visibility:\s*hidden/);
    // Both rules share one selector list: the back is hidden only while NOT
    // flipped, the front only while flipped, so one of them is always shown.
    expect(css).toContain(`${BACK_AWAY},\n  ${FRONT_AWAY} {`);
  });

  it("leaves the flat hovercard alone (it cross-fades with opacity)", () => {
    expect(FRONT_AWAY).toContain(":not(.is-flat)");
    expect(BACK_AWAY).toContain(":not(.is-flat)");
  });

  it("delays the hide to the half-turn only when motion is allowed", () => {
    const m = css.indexOf("@media (prefers-reduced-motion: no-preference) {\n    " + BACK_AWAY);
    expect(m, "delay must sit in a no-preference media block").toBeGreaterThan(-1);
    expect(bodyOf(FRONT_AWAY, m)).toMatch(/transition:\s*visibility 0s linear 0\.35s/);
    // Outside that block the rule sets no transition, so reduced motion hides at once.
    const plain = css.indexOf(`${BACK_AWAY},`);
    expect(bodyOf(FRONT_AWAY, plain)).not.toMatch(/transition/);
  });

  it("the delay is shorter than the 0.7s turn, so the swap happens edge-on", () => {
    expect(bodyOf(".bcc-card")).toMatch(/transition:\s*transform 0\.7s/);
  });
});
