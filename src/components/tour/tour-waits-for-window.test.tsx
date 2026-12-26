/**
 * Two things open by themselves after a page load: the "You already qualify"
 * window and a page's explainer. The window goes first, and the explainer is
 * for the next visit to its page. They are never on screen together.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "9001" } }, status: "authenticated" }),
  getSession: async () => ({ user: { id: "9001" } }),
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
const server = vi.hoisted(() => ({ getToursSeen: vi.fn(), markTourSeen: vi.fn(), getMyHolderGroups: vi.fn() }));
vi.mock("@/lib/api/tours-endpoints", () => ({ getToursSeen: server.getToursSeen, markTourSeen: server.markTourSeen }));
vi.mock("@/lib/api/holder-groups-endpoints", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  getMyHolderGroups: server.getMyHolderGroups,
}));

const { EligibleCommunitiesModal } = await import("@/components/auth/EligibleCommunitiesModal");
const { TourProvider } = await import("@/components/tour/TourProvider");
const { TourAutoStart } = await import("@/components/tour/TourAutoStart");
const { ArrivalWindowPending } = await import("@/lib/arrival-window");
const { requestTour, SHOW_ME_AROUND_TOUR } = await import("@/lib/tour/replay");
const { tourRegistry } = await import("@/lib/tour/registry");
const { __resetSessionIdentityForTests } = await import("@/lib/auth/session-identity");
const { __resetViewerScopePurgeForTests } = await import("@/hooks/useViewerScope");

const FLOOR = tourRegistry["home-feed"]!.steps.map((step) => step.title);
const community = {
  group_id: 7, slug: "blacksmith-holders", name: "Blacksmith Holders", member_count: 12,
  collection: { chain: "ethereum", contract: "0xabc", name: "Blacksmiths", image_url: null },
  verification: { kind: "on_chain", label: "On-chain verified" },
  activity: { posts_last_7d: 9, last_activity_at: null, heat: "hot", heat_label: "Hot" },
};
const QUALIFIES = { joined: [], eligible_to_join: [community] };
const NOTHING = { joined: [], eligible_to_join: [] };

const floor = <TourAutoStart tourId="home-feed" />;
const plain = <p>Another page</p>;
let qc: QueryClient;
/** `loaded`: the window's own code has arrived. Until then providers.tsx draws the stand-in. */
const site = (page: React.ReactNode, loaded = true) => (
  <QueryClientProvider client={qc}>
    <TourProvider>{page}</TourProvider>
    {loaded ? <EligibleCommunitiesModal /> : <ArrivalWindowPending />}
  </QueryClientProvider>
);
const pass = (ms = 300) => act(() => vi.advanceTimersByTimeAsync(ms));
const qualifyWindow = () => screen.queryByRole("dialog", { name: "Communities you qualify for" });
const explainer = (step = 0) => screen.queryByText(FLOOR[step]!);

/** The server's answer about communities, given when the test says so. */
let answer: (value: unknown) => void;
let refuse: (reason: unknown) => void;

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => {
  vi.useFakeTimers();
  __resetSessionIdentityForTests();
  __resetViewerScopePurgeForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
  server.getToursSeen.mockReset().mockResolvedValue({ seen: [] });
  server.markTourSeen.mockReset().mockResolvedValue({ seen: [] });
  server.getMyHolderGroups.mockReset().mockReturnValue(
    new Promise((resolve, reject) => { answer = resolve; refuse = reject; }),
  );
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a member who qualifies for a community", () => {
  it("sees the window first, and the explainer on the next visit to its page", async () => {
    const view = render(site(floor));
    await pass(1500);
    expect(explainer()).toBeNull();

    await act(async () => answer(QUALIFIES));
    await pass();
    expect(qualifyWindow()).toBeInTheDocument();
    expect(explainer()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    await pass(6000);
    expect(qualifyWindow()).toBeNull();
    expect(explainer()).toBeNull();
    expect(server.markTourSeen).not.toHaveBeenCalled();
    // It never began, not even for a moment behind the window.
    expect(Object.keys(window.sessionStorage).filter((key) => key.includes("tour"))).toEqual([]);

    view.rerender(site(plain));
    view.rerender(site(floor));
    await pass();
    expect(explainer()).toBeInTheDocument();
  });

  it("sees the window first too when its code loads late", async () => {
    const view = render(site(floor, false));
    await pass(1500);
    expect(explainer()).toBeNull();
    view.rerender(site(floor));
    await pass(1000);
    expect(explainer()).toBeNull();
    await act(async () => answer(QUALIFIES));
    await pass();
    expect(qualifyWindow()).toBeInTheDocument();
    expect(Object.keys(window.sessionStorage).filter((key) => key.includes("tour"))).toEqual([]);
  });

  it("sees the explainer step aside when a slow answer opens the window over it, and finds it at the same step", async () => {
    const view = render(site(floor));
    await pass(4300);
    expect(explainer()).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(explainer(1)).toBeInTheDocument();

    await act(async () => answer(QUALIFIES));
    await pass();
    expect(screen.getAllByRole("dialog")).toEqual([qualifyWindow()]);
    expect(qualifyWindow()).toContainElement(document.activeElement as HTMLElement);

    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    await pass(6000);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.markTourSeen).not.toHaveBeenCalled();

    view.rerender(site(plain));
    view.rerender(site(floor));
    await pass();
    expect(explainer(1)).toBeInTheDocument();
  });

  it("gets the explainer at once when they ask for it after closing the window", async () => {
    render(site(floor));
    await pass(4300);
    await act(async () => answer(QUALIFIES));
    await pass();
    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    await pass();
    expect(explainer()).toBeNull();
    act(() => requestTour(SHOW_ME_AROUND_TOUR));
    expect(explainer()).toBeInTheDocument();
  });
});

describe("a member without that window", () => {
  it.each([
    ["qualifies for nothing", () => answer(NOTHING)],
    ["can't be checked", () => refuse(new Error("network"))],
  ])("gets the explainer as soon as the server has answered: %s", async (_case, reply) => {
    render(site(floor));
    await pass(1500);
    expect(explainer()).toBeNull();
    await act(async () => reply());
    await pass();
    expect(explainer()).toBeInTheDocument();
    expect(qualifyWindow()).toBeNull();
  });

  it("gets it after a few seconds when the window's code never loads", async () => {
    render(site(floor, false));
    await pass(3500);
    expect(explainer()).toBeNull();
    await pass(1000);
    expect(explainer()).toBeInTheDocument();
  });

  it("gets it without a wait when the window was closed earlier in this session", async () => {
    const view = render(site(plain));
    await act(async () => answer(QUALIFIES));
    await pass();
    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    view.unmount();

    server.getMyHolderGroups.mockClear();
    render(site(floor));
    await pass();
    expect(explainer()).toBeInTheDocument();
    expect(server.getMyHolderGroups).not.toHaveBeenCalled();
  });
});
