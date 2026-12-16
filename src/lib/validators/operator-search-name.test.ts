/**
 * An operator's slogan stays out of our search text; their name, and any
 * warning they wrote, stays in. The names are real on-chain ones.
 */

import { describe, expect, it } from "vitest";

import { operatorSearchName } from "@/lib/validators/operator-search-name";

const name = (raw: string) => operatorSearchName(raw).name;

describe("operatorSearchName", () => {
  it.each([
    ["Cosmic Validator | 100% Uptime & Auto-compound", "Cosmic Validator"],
    ["BlueStake 🚀 | 100% insurance", "BlueStake"],
    ["🇪🇺 Europa - Lowest Commission", "Europa"],
    ["Nansen | Stake to Stack Points", "Nansen"],
    ["HighStakes.ch | Daily Airdrops", "HighStakes.ch"],
    ["Atlas Staking (Auto-compound rewards with REStake)", "Atlas Staking"],
    ["BackBone Labs | Delegate for $SOUL Claim Drop", "BackBone Labs"],
    ["Stakewolle.com |100% Insurance", "Stakewolle.com"],
    // An emoji separates too.
    ["SmartNodes 🛡️ Slash Protected", "SmartNodes"],
    ["🔥STAVR🔥 REStake ON✅", "STAVR"],
    // The claim comes first, and the name last.
    ["NO! Fee to 2025 💸 | melea.xyz", "melea.xyz"],
    ["*% Fee - Mpress 🚀", "Mpress"],
  ])("drops the part that makes a claim: %s", (raw, expected) => {
    expect(operatorSearchName(raw)).toEqual({ name: expected, isNotice: false });
  });

  it.each([
    ["ByteBoosters lowest fee🇪🇺", "ByteBoosters"],
    ["Bro_n_Bro 100% Slash-protected", "Bro_n_Bro"],
    ["Cashback to delegators SurfCrypto 🌊", "SurfCrypto"],
    ["Raul-node minimal commission", "Raul-node"],
  ])("drops a claim with nothing between it and the name: %s", (raw, expected) => {
    expect(name(raw)).toBe(expected);
  });

  it("keeps every part that isn't a claim, so different validators keep different names", () => {
    expect(name("GalaxyStaking - Neptune 🌑")).toBe("GalaxyStaking - Neptune");
    expect(name("GalaxyStaking - Saturn 🌑")).toBe("GalaxyStaking - Saturn");
    expect(name("bitszn | valopers.com")).toBe("bitszn | valopers.com");
    expect(name("🧊 Iceberg Nodes 🧊/DN1")).toBe("Iceberg Nodes/DN1");
    expect(name("Solva (CryptoCrew)")).toBe("Solva (CryptoCrew)");
  });

  it.each([
    "Shutting down - REDELEGATE ASAP",
    "Old EthicalNode - please redelegate to EthicalNode (new)",
    "Shutting Down | Haan Node",
    "Kiln (legacy - shutdown 30/04)",
    "Retiring_Redelegate",
    "--RedeligateNow--",
    "DO NOT DELEGATE",
  ])("keeps a warning whole, and says it is one: %s", (raw) => {
    expect(operatorSearchName(raw)).toEqual({ name: raw, isNotice: true });
  });

  it.each(["Everstake", "P2P.org", "Restake", "PRO Delegators", "5.0 Validator", "zero_commission_validator", "greennode.pt Rewards", "DRAGONSTAKE/01", "8o8wWC...fe5i", "."])(
    "leaves a name with nothing to cut, or nothing left after a cut, as it is: %s",
    (raw) => {
      expect(operatorSearchName(raw)).toEqual({ name: raw, isNotice: false });
    },
  );

  it("is never empty for a name that has anything in it", () => {
    expect(name("🚀🚀")).toBe("🚀🚀");
    expect(name("100% uptime")).toBe("100% uptime");
    expect(name("🅲🅾🆆 🅻🅴🆅🅴🅻 🐮")).not.toBe("");
  });
});
