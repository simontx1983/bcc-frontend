/**
 * The auto-join toggle (AutoJoinPreference) mounts only once the holder
 * list has answered, so its preference read used to start a whole round
 * trip after the list's. CommunitiesList now starts that read alongside the
 * list, with the toggle's own query options: one shared read, and the
 * toggle shows the answer already in hand. The early start is a prefetch,
 * not an unread useQuery, so a preference change never re-renders the
 * three lists.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { HolderGroupItem, MyHolderGroupsResponse } from "@/lib/api/types";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
}));

const api = vi.hoisted(() => ({
  getMyHolderGroups: vi.fn(),
  getHolderGroupPreferences: vi.fn(),
}));

vi.mock("@/lib/api/holder-groups-endpoints", () => ({
  getMyHolderGroups: () => api.getMyHolderGroups(),
  getHolderGroupPreferences: () => api.getHolderGroupPreferences(),
  joinHolderGroup: vi.fn(),
  leaveHolderGroup: vi.fn(),
  updateHolderGroupPreferences: vi.fn(),
}));

/** Counts row renders: every list row renders one badge. */
const badgeRenders = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/components/groups/VerificationBadge", () => ({
  VerificationBadge: ({ label }: { label: string }) => {
    badgeRenders.count += 1;
    return <span>{label}</span>;
  },
}));

const { CommunitiesList } = await import("@/components/settings/CommunitiesList");
const { HOLDER_GROUPS_PREFS_QUERY_KEY } = await import("@/hooks/useHolderGroups");

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  badgeRenders.count = 0;
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});

function withClient(ui: ReactNode) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const row = (id: number, name: string) =>
  ({
    group_id: id,
    slug: name.toLowerCase(),
    name,
    member_count: 5,
    collection: { chain: "ethereum", contract: "0xabc", name, image_url: null },
    verification: { label: "Verified" },
    activity: { heat: "warm", heat_label: "Warm", posts_last_7d: 1 },
  }) as unknown as HolderGroupItem;

const LIST: MyHolderGroupsResponse = {
  joined: [row(1, "Alpha")],
  eligible_to_join: [row(2, "Bravo")],
  opted_out: [],
} as unknown as MyHolderGroupsResponse;

/** A list read that answers only when the test says so. */
function holdList() {
  let answer: (value: MyHolderGroupsResponse) => void = () => {};
  api.getMyHolderGroups.mockImplementation(
    () => new Promise<MyHolderGroupsResponse>((resolve) => (answer = resolve)),
  );
  return (value: MyHolderGroupsResponse) => answer(value);
}

describe("CommunitiesList reads the auto-join preference alongside the list", () => {
  it("asks for the preference while the list is still loading", async () => {
    holdList();
    api.getHolderGroupPreferences.mockResolvedValue({ auto_join: false });
    withClient(<CommunitiesList />);

    expect(screen.getByText("Loading communities…")).toBeTruthy();
    await waitFor(() => expect(api.getHolderGroupPreferences).toHaveBeenCalledTimes(1));
    expect(api.getMyHolderGroups).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Loading communities…")).toBeTruthy();
  });

  it("reads it once: the toggle shows the answer already in hand", async () => {
    const answerList = holdList();
    api.getHolderGroupPreferences.mockResolvedValue({ auto_join: true });
    withClient(<CommunitiesList />);
    await waitFor(() => expect(api.getHolderGroupPreferences).toHaveBeenCalledTimes(1));

    await act(async () => {
      answerList(LIST);
    });

    expect(await screen.findByText("Auto-join is ON")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Auto-join eligible communities" })).toBeTruthy();
    expect(api.getHolderGroupPreferences).toHaveBeenCalledTimes(1);
  });

  it("says neither ON nor OFF while the preference loads", async () => {
    api.getMyHolderGroups.mockResolvedValue(LIST);
    api.getHolderGroupPreferences.mockReturnValue(new Promise(() => {}));
    withClient(<CommunitiesList />);

    expect(await screen.findByText("Join eligible communities automatically")).toBeTruthy();
    expect(screen.queryByText(/Auto-join is/)).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the preference couldn't be read, and Retry reads it again", async () => {
    api.getMyHolderGroups.mockResolvedValue(LIST);
    api.getHolderGroupPreferences.mockRejectedValue(new Error("down"));
    withClient(<CommunitiesList />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Couldn't load this preference. Try again in a moment.");
    expect(screen.queryByText(/Auto-join is/)).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    // The lists below are untouched.
    expect(screen.getByText("Alpha")).toBeTruthy();

    api.getHolderGroupPreferences.mockResolvedValue({ auto_join: true });
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByText("Auto-join is ON")).toBeTruthy();
  });

  it("does not re-render the lists when the preference changes", async () => {
    const answerList = holdList();
    api.getHolderGroupPreferences.mockResolvedValue({ auto_join: false });
    withClient(<CommunitiesList />);
    await act(async () => {
      answerList(LIST);
    });
    await screen.findByText("Auto-join is OFF");
    const settled = badgeRenders.count;
    expect(settled).toBeGreaterThan(0);

    // What a toggle's optimistic update does to the cache.
    act(() => {
      client.setQueryData(HOLDER_GROUPS_PREFS_QUERY_KEY, { auto_join: true });
    });

    expect(await screen.findByText("Auto-join is ON")).toBeTruthy();
    expect(badgeRenders.count).toBe(settled);
  });
});
