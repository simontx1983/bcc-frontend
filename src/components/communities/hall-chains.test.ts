/** The chain filter on Explore's Chain Halls offers the chains the Halls themselves carry. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getHalls = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/halls-endpoints", () => ({ getHalls }));
vi.mock("@/components/communities/CommunityCardGrid", () => ({ CommunityCardGrid: () => null }));

const { loadHallChains } = await import("@/components/communities/HallsTabPanel");

beforeEach(() => { getHalls.mockReset(); });

describe("loadHallChains", () => {
  it("lists each Hall's chain once, without topic Halls, from the shared guest copy", async () => {
    getHalls.mockResolvedValue({ items: [{ chain: "akash" }, { chain: null }, { chain: "near" }, { chain: "akash" }] });
    expect(await loadHallChains()).toEqual(["akash", "near"]);
    expect(getHalls).toHaveBeenCalledWith({ page_size: 50 }, null, { revalidate: 60 });
  });

  it("is empty when the Halls can't be read, so the page still renders", async () => {
    getHalls.mockRejectedValue(new Error("down"));
    expect(await loadHallChains()).toEqual([]);
  });
});
