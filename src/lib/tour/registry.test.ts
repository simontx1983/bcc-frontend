/**
 * The welcome tour and the sign-up demo say only what the site does: a post
 * can be deleted, the rank chip explains ranks and colors (not who vouched),
 * and the box on the Floor posts updates, not reviews or disputes. The
 * sentences are approved wording, so they're pinned word for word.
 */

import { describe, expect, it } from "vitest";

import { REPUTATION_DEMO_COMBOS } from "@/components/onboarding/reputation-demo/combos";
import { tourRegistry } from "@/lib/tour/registry";

function stepAt(target: string) {
  return tourRegistry["home-feed"]?.steps.find(
    (step) => "target" in step && step.target === `[data-bcc-tour="${target}"]`,
  );
}

describe("the welcome tour", () => {
  it.each([
    ["feed.item", "Reviews, articles, and posts all land here."],
    ["rankchip.trigger", "Tap any rank chip to see what the ranks and the trust colors mean."],
    [
      "composer.box",
      "Post an update from here. To review somebody, open their page. Your record starts with your first move.",
    ],
  ])("%s", (target, words) => {
    expect(stepAt(target)?.body).toBe(words);
  });

  it("names the feed by what members share there, not as a permanent record", () => {
    expect(stepAt("feed.item")?.title).toBe("This is what members share.");
  });
});

it("the sign-up demo says how a newcomer earns trust", () => {
  expect(REPUTATION_DEMO_COMBOS.find((combo) => combo.id === "trusted-apprentice")?.caption).toBe(
    "New to the floor, but already vouched for by people with a track record of their own. Trust isn't locked to seniority. A newcomer can earn it when established members vouch for them.",
  );
});
