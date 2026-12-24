/**
 * /members: "Filter by role" shows only when there is something to choose.
 *
 * The roles and their counts come from the server (`type_counts`). A role
 * nobody holds has no chip, so with every count at 0 the control was the
 * single chip ALL. It now needs a second choice before it appears.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ search: "" }));
const getMembers = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(state.search),
  usePathname: () => "/members",
}));
vi.mock("@/lib/api/members-endpoints", () => ({ getMembers }));
vi.mock("@/components/cards/CardGrid", () => ({
  CardGrid: ({ cards }: { cards: unknown[] }) => <p>{cards.length} cards</p>,
}));

import MembersPage from "@/app/(main)/(app)/members/page";

const NONE = { validator: 0, project: 0, nft: 0, dao: 0 };

beforeEach(() => {
  state.search = "";
  getMembers.mockReset();
});
afterEach(cleanup);

async function show(counts: typeof NONE, search = "") {
  state.search = search;
  getMembers.mockResolvedValue({
    items: [{ id: 1 }],
    pagination: { page: 1, per_page: 24, total: 1, total_pages: 1 },
    type_counts: counts,
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MembersPage />
    </QueryClientProvider>,
  );
  await screen.findByText("1 cards");
}

const roleChips = () =>
  within(screen.getByRole("group", { name: "FILTER BY ROLE" }))
    .getAllByRole("button")
    .map((chip) => chip.textContent);

describe("/members role filter", () => {
  it("is absent, label included, when no role has members; the other filters stay", async () => {
    await show(NONE);
    expect(screen.queryByText("FILTER BY ROLE")).toBeNull();
    expect(screen.queryByRole("button", { name: "ALL" })).toBeNull();
    expect(screen.getByRole("button", { name: "WALLET VERIFIED" })).toBeInTheDocument();
  });

  it("shows ALL and each role the server counts members for", async () => {
    await show({ ...NONE, validator: 2 });
    expect(roleChips()).toEqual(["ALL", "VALIDATORS · 2"]);
  });

  it("stays while a role is selected, even at 0, so it can be cleared", async () => {
    await show(NONE, "type=dao");
    expect(roleChips()).toEqual(["ALL", "DAOS · 0"]);
  });
});
