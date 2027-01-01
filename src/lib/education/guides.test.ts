import { describe, expect, it } from "vitest";

import { isNavActive, MENU_FOOT_LINKS, PHONE_BAR_GUEST, PHONE_BAR_SIGNED_IN } from "@/components/layout/nav-items";
import { landingAfterSignInEnded } from "@/lib/auth/sign-in-renewal";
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

  it("lets a member whose sign-in ends on a guide stay on it, as every guide is open to everyone", () => {
    for (const path of GUIDE_PATHS) expect(landingAfterSignInEnded(path, ""), path).toBe(path);
  });

  it("starts with what staking is, then what a validator is", () => {
    expect(GUIDE_GROUPS[0]?.guides.map((g) => g.href)).toEqual([
      "/what-is-staking",
      "/what-is-a-validator",
      "/how-to-choose-a-validator",
    ]);
  });

  it("puts the wallet guides second, as approved", () => {
    expect(GUIDE_GROUPS[1]?.heading).toBe("Wallets");
    expect(GUIDE_GROUPS[1]?.guides.map((g) => g.href)).toEqual([
      "/what-is-a-crypto-wallet",
      "/keep-your-wallet-safe",
      "/what-your-wallet-asks",
      "/which-wallet-for-which-chain",
    ]);
  });

  it("puts Solana first among the chains, as approved, and NEAR after Injective", () => {
    const chains = GUIDE_GROUPS.find((group) => group.heading === "Staking on each chain")?.guides.map((g) => g.href) ?? [];
    expect(chains[0]).toBe("/staking/solana");
    expect(chains.slice(-2)).toEqual(["/staking/injective", "/staking/near"]);
  });

  it("marks Education on the page and its guides, and nowhere else", () => {
    for (const path of ["/education", "/what-is-staking", "/what-is-a-validator", "/keep-your-wallet-safe", "/staking/cosmos", "/staking/akash", "/for-validators"]) {
      expect(isEducationPath(path), path).toBe(true);
      expect(isNavActive("/education", path), path).toBe(true);
    }
    for (const path of ["/who-we-are", "/terms", "/staking/xyz", "/education/x", "/explore", "/"]) {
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
    expect(MENU_FOOT_LINKS.map((l) => l.href)).toEqual(["/terms", "/privacy", "/cookies", "/contact", "/who-we-are"]);
  });
});
