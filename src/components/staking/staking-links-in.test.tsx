/**
 * The links into the staking pages from the Hall's chain profile and the
 * explore chain view (the validator page's is in
 * entity-profile-unclaimed-validator.test.tsx). A chain with no page gets
 * no link.
 */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const explore = vi.hoisted(() => ({
  params: new URLSearchParams(),
  router: { replace: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/explore",
  useSearchParams: () => explore.params,
  useRouter: () => explore.router,
}));
vi.mock("@/components/directory/DirectoryResults", () => ({ DirectoryResults: () => <h3>Example card</h3> }));

const { HallChainProfile } = await import("@/components/halls/HallChainProfile");
const { ValidatorDirectoryPage } = await import("@/app/(main)/(app)/explore/ValidatorDirectoryPage");
import type { ChainProfile } from "@/lib/api/types";

afterEach(cleanup);

const profile = (slug: string, name: string): ChainProfile => ({
  slug,
  name,
  native_token: null,
  chain_type: "cosmos",
  explorer_url: null,
  icon_url: null,
  color: null,
  description: null,
});

const staking = () => screen.queryByRole("link", { name: /^Staking on/ });

describe("the Hall's chain profile", () => {
  it.each([
    ["cosmos", "Cosmos Hub", "/staking/cosmos"],
    ["osmosis", "Osmosis", "/staking/osmosis"],
    ["akash", "Akash", "/staking/akash"],
  ])("links %s to its staking page", (slug, name, href) => {
    render(<HallChainProfile chainProfile={profile(slug, name)} />);
    expect(screen.getByRole("link", { name: `Staking on ${name}` })).toHaveAttribute("href", href);
  });

  it("has no link for a chain without a page", () => {
    render(<HallChainProfile chainProfile={profile("juno", "Juno")} />);
    expect(staking()).toBeNull();
  });
});

describe("the explore chain view", () => {
  it.each([
    ["cosmos", "Staking on Cosmos Hub"],
    ["osmosis", "Staking on Osmosis"],
    ["akash", "Staking on Akash"],
  ])("links ?chain=%s to its staking page", (slug, name) => {
    explore.params = new URLSearchParams({ chain: slug });
    render(<ValidatorDirectoryPage />);
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/staking/${slug}`);
  });

  it.each([["juno"], [""]])("has none for chain %j", (slug) => {
    explore.params = slug === "" ? new URLSearchParams() : new URLSearchParams({ chain: slug });
    render(<ValidatorDirectoryPage />);
    expect(staking()).toBeNull();
  });
});
