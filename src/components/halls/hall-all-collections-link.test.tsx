/**
 * "All 19 →" on a Hall's NFT Collections tab: the number is the total of the
 * list the link opens, and there is no link when that number can't be had or
 * the list has nothing more than the Hall already shows.
 */
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ANON_SSR_REVALIDATE_SECONDS } from "@/lib/api/cache-policy";

const api = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("@/lib/api/groups-discovery-endpoints", () => ({ getGroupsDiscoveryAnon: api.list }));

const { HallAllCollectionsLink } = await import("@/components/halls/HallAllCollectionsLink");
const { HallCollectionsPanel, HallValidatorsPanel } = await import("@/components/halls/HallChainContent");

const answer = (total: unknown) => ({ items: [], pagination: { page: 1, page_size: 1, total, total_pages: 1 } });

async function renderLink(chain: string | null, shown = 6) {
  const link = (await HallAllCollectionsLink({ chain, shown })) as ReactNode;
  return render(
    <HallCollectionsPanel
      chain={chain}
      collections={[{ id: 1, name: "Bad Kids", image_url: null, contract_address: "abc" }]}
      allLink={link}
    />,
  );
}

beforeEach(() => {
  api.list.mockReset();
});
afterEach(cleanup);

describe("a Hall's way to all of its collections", () => {
  it("states the list's own total and opens that list, on this chain, in the same tab", async () => {
    api.list.mockResolvedValue(answer(19));
    await renderLink("cosmos");
    const link = screen.getByRole("link", { name: "All 19 collections" });
    expect(link).toHaveTextContent("All 19 collections →");
    expect(link).toHaveAttribute("href", "/explore/creators?chain=cosmos");
    expect(link).not.toHaveAttribute("target");
  });

  it("asks for one item only, from the shared guest copy", async () => {
    api.list.mockResolvedValue(answer(19));
    await renderLink("cosmos");
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.list).toHaveBeenCalledWith(
      { kind: "nft", chain: "cosmos", page_size: 1 },
      ANON_SSR_REVALIDATE_SECONDS,
    );
  });

  it("writes thousands with a comma", async () => {
    api.list.mockResolvedValue(answer(4312));
    await renderLink("cosmos");
    expect(screen.getByRole("link", { name: "All 4,312 collections" })).toBeInTheDocument();
  });

  it.each([
    [7, 1],
    [6, 0],
    [3, 0],
    [0, 0],
  ])("a list of %i beside a Hall that shows 6: %i link(s)", async (total, links) => {
    api.list.mockResolvedValue(answer(total));
    await renderLink("cosmos");
    expect(screen.queryAllByRole("link")).toHaveLength(links);
  });

  it.each([
    ["the read fails", () => api.list.mockRejectedValue(new Error("down"))],
    ["the answer has no pagination", () => api.list.mockResolvedValue({ items: [] })],
    ["the total is missing", () => api.list.mockResolvedValue(answer(undefined))],
  ])("no link, and the panel stays, when %s", async (_why, arrange) => {
    arrange();
    await renderLink("cosmos");
    expect(screen.getByRole("heading", { name: "Collections on COSMOS" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  // Explore drops a chain it can't filter by: the link would open every chain's list.
  it.each([["dungeon"], [null], [""]])("no link and no read for the chain %s", async (chain) => {
    api.list.mockResolvedValue(answer(19));
    await renderLink(chain);
    expect(screen.queryByRole("link")).toBeNull();
    expect(api.list).not.toHaveBeenCalled();
  });
});

describe("the same link on the Validators tab", () => {
  it("keeps its number and address", () => {
    render(
      <HallValidatorsPanel
        chain="cosmos"
        validatorCount={1261}
        validators={[
          { id: 1, moniker: "Anvil", logo_url: null, total_stake: null, delegator_count: null, voting_power_rank: 1 },
        ] as unknown as Parameters<typeof HallValidatorsPanel>[0]["validators"]}
      />,
    );
    expect(screen.getByRole("link", { name: "All 1,261 validators" })).toHaveAttribute(
      "href",
      "/explore/validators?chain=cosmos",
    );
  });
});
