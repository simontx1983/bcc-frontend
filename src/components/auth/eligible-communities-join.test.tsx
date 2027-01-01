/**
 * "Communities you qualify for" after JOIN: the row stays, says JOINED and
 * leads to the community. It used to disappear, and after the last one the
 * window closed, so nothing said that the member had joined.
 *
 * The real list and join hooks run against a server that moves a joined
 * community out of the eligible list, as the real one does.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BccApiError, type HolderGroupItem } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "a" } }, status: "authenticated" }),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
const api = vi.hoisted(() => ({ list: vi.fn(), join: vi.fn() }));
vi.mock("@/lib/api/holder-groups-endpoints", async (orig) => ({
  ...(await orig<object>()),
  getMyHolderGroups: api.list,
  joinHolderGroup: api.join,
}));

import { ASK_AFTER_MS, EligibleCommunitiesModal } from "@/components/auth/EligibleCommunitiesModal";

const KEY = "bcc.communities.dismissed::a";
const row = (id: number, name: string): HolderGroupItem => ({
  group_id: id,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  member_count: 12,
  collection: { chain: "ethereum", contract: "0xabc", name, image_url: null },
  verification: { kind: "on_chain", label: "On-chain verified" },
  activity: { posts_last_7d: 0, last_activity_at: null, heat: "cold", heat_label: "Quiet" },
});

let eligible: HolderGroupItem[];
let client: QueryClient;
beforeEach(() => {
  window.sessionStorage.clear();
  eligible = [row(1, "Ledger Club"), row(2, "Rivet Yard"), row(3, "Crane Crew")];
  api.list.mockReset().mockImplementation(async () => ({ joined: [], opted_out: [], eligible_to_join: [...eligible] }));
  api.join.mockReset().mockImplementation(async (id: number) => {
    eligible = eligible.filter((g) => g.group_id !== id);
    return { joined: true, group_id: id, code: "ok" };
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(cleanup);

/** The page a few seconds after loading: the server is being asked. */
const load = () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  render(
    <QueryClientProvider client={client}>
      <EligibleCommunitiesModal />
    </QueryClientProvider>,
  );
  act(() => vi.advanceTimersByTime(ASK_AFTER_MS));
  vi.useRealTimers();
};
const show = async () => {
  load();
  await screen.findByRole("dialog");
};
const rows = () => screen.getAllByRole("listitem");
const rowOf = (name: string) => within(rows().find((li) => li.textContent?.includes(name))!);
const names = () => rows().map((li) => /Ledger Club|Rivet Yard|Crane Crew/.exec(li.textContent ?? "")?.[0]);
const join = async (name: string) => {
  const button = rowOf(name).getByRole("button", { name: "JOIN" });
  button.focus();
  const reads = api.list.mock.calls.length;
  fireEvent.click(button);
  await waitFor(() => expect(api.list.mock.calls.length).toBeGreaterThan(reads));
  await act(async () => {});
};
const lede = () => screen.getByText(/^You hold the NFT/).textContent;

describe("after JOIN", () => {
  it("the row keeps its place, says JOINED and takes the focus to OPEN", async () => {
    await show();
    await join("Rivet Yard");
    expect(names()).toEqual(["Ledger Club", "Rivet Yard", "Crane Crew"]);
    const joined = rowOf("Rivet Yard");
    expect(joined.getByRole("status")).toHaveTextContent("JOINED");
    expect(joined.queryByRole("button")).toBeNull();
    const open = joined.getByRole("link", { name: "Open Rivet Yard" });
    expect(open).toHaveAttribute("href", "/communities/rivet-yard");
    await waitFor(() => expect(open).toHaveFocus());
    expect(rowOf("Ledger Club").getByRole("status")).toBeEmptyDOMElement();
  });

  it("leaves the focus where the member has gone in the meantime", async () => {
    let finish: (value: unknown) => void = () => {};
    api.join.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await show();
    fireEvent.click(rowOf("Rivet Yard").getByRole("button", { name: "JOIN" }));
    const other = rowOf("Crane Crew").getByRole("button", { name: "JOIN" });
    other.focus();
    await waitFor(() => expect(api.join).toHaveBeenCalled());
    await act(async () => finish({ joined: true, group_id: 2, code: "ok" }));
    expect(await screen.findByRole("link", { name: "Open Rivet Yard" })).not.toHaveFocus();
    expect(other).toHaveFocus();
  });

  it("a press in the moment the window appears keeps its place", async () => {
    load();
    // Runs as soon as the window is in the page, before anything React has
    // put off until after the paint. A press gives its button the focus.
    const button = await waitFor(() => {
      const found = rowOf("Rivet Yard").getByRole("button", { name: "JOIN" });
      found.focus();
      return found;
    });
    await act(async () => {});
    expect(button).toHaveFocus();
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("link", { name: "Open Rivet Yard" })).toHaveFocus());
  });

  it("the window stays after the last one, until the member closes it", async () => {
    await show();
    expect(screen.getByRole("button", { name: "MAYBE LATER" })).toBeInTheDocument();
    for (const name of ["Ledger Club", "Rivet Yard", "Crane Crew"]) await join(name);
    expect(eligible).toEqual([]);
    expect(screen.getAllByText("JOINED")).toHaveLength(3);
    expect(window.sessionStorage.getItem(KEY)).not.toBe("1");

    expect(screen.queryByRole("button", { name: "MAYBE LATER" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "DONE" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.sessionStorage.getItem(KEY)).toBe("1");
  });

  it("one row, not two, while the list hasn't been read again", async () => {
    await show();
    api.list.mockRejectedValue(new BccApiError("bcc_unavailable", "raw", 503, null));
    await join("Rivet Yard");
    expect(names()).toEqual(["Ledger Club", "Rivet Yard", "Crane Crew"]);
    expect(rowOf("Rivet Yard").getByRole("status")).toHaveTextContent("JOINED");
  });

  it("OPEN closes the window, so it isn't over the community", async () => {
    await show();
    await join("Ledger Club");
    fireEvent.click(rowOf("Ledger Club").getByRole("link", { name: "Open Ledger Club" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a refused join leaves the row as it was, with the reason", async () => {
    api.join.mockRejectedValue(new BccApiError("bcc_permission_denied", "raw", 403, null));
    await show();
    fireEvent.click(rowOf("Ledger Club").getByRole("button", { name: "JOIN" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You don't meet this community's join requirements yet.");
    expect(rowOf("Ledger Club").getByRole("button", { name: "JOIN" })).toBeEnabled();
    expect(screen.queryByText("JOINED")).toBeNull();
  });
});

it("closes by itself when the communities went without a join from here", async () => {
  await show();
  eligible = [];
  await act(() => client.invalidateQueries());
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(window.sessionStorage.getItem(KEY)).toBe("1");
});

it("says so once every row is joined, and not before", async () => {
  await show();
  await join("Ledger Club");
  await join("Rivet Yard");
  expect(lede()).toBe("You hold the NFTs for 3 communities. Join now, or later under Community Access on your profile.");
  await join("Crane Crew");
  expect(lede()).toBe(
    "You hold the NFTs for 3 communities. You've joined them all. You'll find them under Community Access on your profile.",
  );
  expect(screen.getByRole("link", { name: "Community Access on your profile" })).toHaveAttribute("href", "/u/me?tab=communities");

  // A community that turns up afterwards is still to join.
  eligible = [row(4, "Plumb Line")];
  await act(() => client.invalidateQueries());
  await waitFor(() =>
    expect(lede()).toBe("You hold the NFTs for 4 communities. Join now, or later under Community Access on your profile."),
  );
});

it("a community that isn't fully set up says so, not \"Try again\"", async () => {
  api.join.mockRejectedValue(new BccApiError("bcc_gate_not_configured", "raw", 503, null));
  await show();
  fireEvent.click(rowOf("Rivet Yard").getByRole("button", { name: "JOIN" }));
  expect(await rowOf("Rivet Yard").findByRole("alert")).toHaveTextContent(
    "This community isn't fully set up yet, so nobody can join it right now.",
  );
});

it("says it in the singular when there is only one", async () => {
  eligible = [row(1, "Ledger Club")];
  await show();
  expect(lede()).toBe("You hold the NFT for this community. Join now, or later under Community Access on your profile.");
  await join("Ledger Club");
  expect(lede()).toBe("You hold the NFT for this community. You've joined. You'll find it under Community Access on your profile.");
});

it("says where to find them later, for one and for more", async () => {
  await show();
  expect(lede()).toBe("You hold the NFTs for 3 communities. Join now, or later under Community Access on your profile.");
  const later = screen.getByRole("link", { name: "Community Access on your profile" });
  expect(later).toHaveAttribute("href", "/u/me?tab=communities");

  eligible = [row(1, "Ledger Club")];
  await act(() => client.invalidateQueries());
  await waitFor(() =>
    expect(lede()).toBe("You hold the NFT for this community. Join now, or later under Community Access on your profile."),
  );
  fireEvent.click(screen.getByRole("link", { name: "Community Access on your profile" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
