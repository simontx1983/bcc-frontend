/** The line that says who runs a Hall: which words, and on which Halls. */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/communities/hall-logos/files", () => ({
  akash: { src: "/logo/akash.png" },
  ethereum: { src: "/logo/ethereum.png" },
  rujira: { src: "/logo/rujira.png" },
}));

import { HallRunBy } from "@/components/halls/HallRunBy";

afterEach(cleanup);

const text = (slug: string, name: string, chain: string | null, showsLogo: boolean) =>
  render(<HallRunBy hall={{ slug, name, chain }} showsLogo={showsLogo} />).container.textContent;

describe("HallRunBy", () => {
  it("with a logo: who runs the Hall, and whose the logo is", () => {
    expect(text("akash-hall", "Akash Hall", "akash", true)).toBe(
      "Blue Collar Crypto runs this Hall, not Akash. The logo belongs to its owner.",
    );
    expect(screen.queryByRole("link")).toBeNull();
  });

  it.each([
    ["cosmos-hub-hall", "Cosmos Hub Hall", "cosmos", "Cosmos Hub"],
    ["bnb-smart-chain-hall", "BNB Smart Chain Hall", "bsc", "BNB Smart Chain"],
  ])("%s has no logo: the first sentence only, with the network's name as the page has it", (slug, name, chain, network) => {
    expect(text(slug, name, chain, false)).toBe(`Blue Collar Crypto runs this Hall, not ${network}.`);
  });

  it("the server's own picture is there instead: nothing about our file", () => {
    expect(text("ethereum-hall", "Ethereum Hall", "ethereum", false)).toBe("Blue Collar Crypto runs this Hall, not Ethereum.");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("Ethereum's licence asks for a credit: both parts are links", () => {
    expect(text("ethereum-hall", "Ethereum Hall", "ethereum", true)).toBe(
      "Blue Collar Crypto runs this Hall, not Ethereum. The logo belongs to its owner.Logo: ethereum.org, CC BY 4.0, resized",
    );
    expect(screen.getByRole("link", { name: "ethereum.org" })).toHaveAttribute("href", "https://ethereum.org/assets/");
    expect(screen.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it.each([null, "", "kujira"])("Rujira's Hall is named by its name, whatever chain the server sends (%s)", (chain) => {
    expect(text("rujira-hall", "Rujira Hall", chain, true)).toBe(
      "Blue Collar Crypto runs this Hall, not Rujira. The logo belongs to its owner.",
    );
  });

  it.each([null, ""])("a topic Hall gets no line (%s)", (chain) => {
    expect(text("defi-hall", "DeFi Hall", chain, false)).toBe("");
  });
});
