import { describe, expect, it } from "vitest";

import { isNavActive, MENU_FOOT_LINKS, PHONE_BAR_GUEST, PHONE_BAR_SIGNED_IN } from "@/components/layout/nav-items";
import { GUIDE_GROUPS, GUIDE_PATHS, isEducationPath } from "@/lib/education/guides";
import { STAKING_CHAIN_PAGES, STAKING_CHAIN_SLUGS, stakingPagePath } from "@/lib/staking/chain-pages";

describe("the guide list", () => {
  it("lists each guide once, and no group without one", () => {
    expect(new Set(GUIDE_PATHS).size).toBe(GUIDE_PATHS.length);
    for (const group of GUIDE_GROUPS) expect(group.guides.length, group.heading).toBeGreaterThan(0);
  });

  it("has a row for every staking page, so a new one can't go unlisted", () => {
    for (const slug of STAKING_CHAIN_SLUGS) {
      expect(GUIDE_PATHS).toContain(stakingPagePath(STAKING_CHAIN_PAGES[slug]));
    }
  });

  it("puts Solana first among the chains, as approved, and NEAR after Injective", () => {
    const chains = GUIDE_GROUPS.find((group) => group.heading === "Staking on each chain")?.guides.map((g) => g.href) ?? [];
    expect(chains[0]).toBe("/staking/solana");
    expect(chains.slice(-2)).toEqual(["/staking/injective", "/staking/near"]);
  });

  it("marks Education on the page and its guides, and nowhere else", () => {
    for (const path of ["/education", "/what-is-a-validator", "/staking/cosmos", "/staking/akash"]) {
      expect(isEducationPath(path), path).toBe(true);
      expect(isNavActive("/education", path), path).toBe(true);
    }
    // /for-validators keeps its own layout; the others aren't guides.
    for (const path of ["/for-validators", "/staking/xyz", "/education/x", "/explore", "/"]) {
      expect(isEducationPath(path), path).toBe(false);
    }
  });

  it("leaves every other menu item matching as it did", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/", "/explore")).toBe(false);
    expect(isNavActive("/members", "/members/mentors")).toBe(true);
    expect(isNavActive("/communities", "/explore")).toBe(false);
  });
});

describe("Education in the menus", () => {
  it("stays off the phone bar", () => {
    for (const slot of [...PHONE_BAR_GUEST, ...PHONE_BAR_SIGNED_IN]) {
      if (slot.kind === "link") expect(slot.item.label).not.toBe("Education");
    }
  });

  it("puts Who We Are beside the legal links", () => {
    expect(MENU_FOOT_LINKS.map((l) => l.href)).toEqual(["/terms", "/privacy", "/cookies", "/who-we-are"]);
  });
});
