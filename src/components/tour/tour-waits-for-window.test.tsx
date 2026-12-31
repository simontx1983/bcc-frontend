/**
 * Two things open by themselves after a page load: a page's explainer, and a
 * few seconds later the "You already qualify" window. The explainer isn't
 * held up. The window waits until it is closed, and no explainer starts over
 * the window. They are never on screen together. Neither covers a
 * celebration, which is there for a moment and is shown once.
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
const server = vi.hoisted(() => ({ getToursSeen: vi.fn(), markTourSeen: vi.fn(), getMyHolderGroups: vi.fn(), joinHolderGroup: vi.fn() }));
vi.mock("@/lib/api/tours-endpoints", () => ({ getToursSeen: server.getToursSeen, markTourSeen: server.markTourSeen }));
vi.mock("@/lib/api/holder-groups-endpoints", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  getMyHolderGroups: server.getMyHolderGroups,
  joinHolderGroup: server.joinHolderGroup,
}));

const { ASK_AFTER_MS, EligibleCommunitiesModal } = await import("@/components/auth/EligibleCommunitiesModal");
const { CelebrationToast } = await import("@/components/celebration/CelebrationToast");
const { TourProvider } = await import("@/components/tour/TourProvider");
const { TourAutoStart } = await import("@/components/tour/TourAutoStart");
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

const floor = <TourAutoStart tourId="home-feed" />;
const plain = <p>Another page</p>;
let qc: QueryClient;
const rankUp = { id: "c-1", kind: "rank_up" as const, label: "You're a Journeyman", icon: "rank" };
const site = (page: React.ReactNode, celebrates = false) => (
  <QueryClientProvider client={qc}>
    <TourProvider>{page}</TourProvider>
    <EligibleCommunitiesModal />
    {celebrates && <CelebrationToast celebration={rankUp} onComplete={() => {}} />}
  </QueryClientProvider>
);
const pass = (ms = 300) => act(() => vi.advanceTimersByTimeAsync(ms));
const qualifyWindow = () => screen.queryByRole("dialog", { name: "Communities you qualify for" });
const explainer = (step = 0) => screen.queryByText(FLOOR[step]!);

/** The server's answer about communities, given when the test says so. */
let answer: (value: unknown) => void;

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
    new Promise((resolve) => { answer = resolve; }),
  );
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Never both. Asked after every step of a test. */
const onScreen = () => {
  const shown = [qualifyWindow() !== null && "window", FLOOR.some((title) => screen.queryByText(title) !== null) && "explainer"].filter(Boolean);
  expect(shown.length).toBeLessThan(2);
  return shown[0] ?? "neither";
};

describe("the explainer", () => {
  it("starts with the page, before anybody has asked about communities", async () => {
    render(site(floor));
    await pass();
    expect(onScreen()).toBe("explainer");
    expect(server.getMyHolderGroups).not.toHaveBeenCalled();
  });

  it("keeps its place, also at its next steps: the window comes once it is closed", async () => {
    render(site(floor));
    await pass(ASK_AFTER_MS);
    await act(async () => answer(QUALIFIES));
    await pass(6000);
    expect(onScreen()).toBe("explainer");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await pass(6000);
    expect(explainer(1)).toBeInTheDocument();
    expect(onScreen()).toBe("explainer");

    fireEvent.keyDown(document, { key: "Escape" });
    await pass(1000);
    expect(onScreen()).toBe("window");
    expect(qualifyWindow()).toContainElement(document.activeElement as HTMLElement);
  });
});

describe("a celebration", () => {
  const celebration = () => screen.queryByRole("heading", { name: rankUp.label });

  it("isn't covered by an explainer, which comes right after it", async () => {
    const view = render(site(floor, true));
    await pass(1400);
    expect(celebration()).toBeInTheDocument();
    expect(onScreen()).toBe("neither");

    view.rerender(site(floor));
    await pass();
    expect(onScreen()).toBe("explainer");
    expect(explainer(0)).toBeInTheDocument();
  });

  it("that starts in the same moment as an explainer has the screen to itself", async () => {
    const view = render(site(floor));
    await pass();
    expect(onScreen()).toBe("explainer");
    view.rerender(site(floor, true));
    expect(onScreen()).toBe("neither");
    view.rerender(site(floor));
    expect(onScreen()).toBe("explainer");
    expect(server.markTourSeen).not.toHaveBeenCalled();
  });

  it("isn't covered by the window, which comes right after it", async () => {
    const view = render(site(plain, true));
    await pass(ASK_AFTER_MS);
    await act(async () => answer(QUALIFIES));
    await pass(1000);
    expect(onScreen()).toBe("neither");

    view.rerender(site(plain));
    await pass(600);
    expect(onScreen()).toBe("window");
  });
});

describe("the window, once it is open", () => {
  async function openWindow(page: React.ReactNode) {
    const view = render(site(page));
    await pass(ASK_AFTER_MS);
    await act(async () => answer(QUALIFIES));
    await pass();
    expect(onScreen()).toBe("window");
    return view;
  }

  it("has no explainer start over it; that is for the next visit to its page", async () => {
    const view = await openWindow(plain);
    view.rerender(site(floor));
    await pass(6000);
    expect(onScreen()).toBe("window");
    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    await pass(6000);
    expect(onScreen()).toBe("neither");
    expect(server.markTourSeen).not.toHaveBeenCalled();
    // It never began, not even for a moment behind the window.
    expect(Object.keys(window.sessionStorage).filter((key) => key.includes("tour"))).toEqual([]);

    view.rerender(site(plain));
    view.rerender(site(floor));
    await pass();
    expect(onScreen()).toBe("explainer");
  });

  it("has none that was left halfway go on over it; it goes on at the same step on the next visit", async () => {
    const view = render(site(floor));
    await pass();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    view.rerender(site(plain));
    await pass(ASK_AFTER_MS);
    await act(async () => answer(QUALIFIES));
    await pass();
    expect(onScreen()).toBe("window");

    view.rerender(site(floor));
    await pass();
    expect(onScreen()).toBe("window");
    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    await pass(1000);
    expect(onScreen()).toBe("neither");

    view.rerender(site(plain));
    view.rerender(site(floor));
    await pass();
    expect(explainer(1)).toBeInTheDocument();
  });

  it("still has none start over it once the last community is joined", async () => {
    const view = await openWindow(plain);
    server.getMyHolderGroups.mockResolvedValue({ joined: [community], opted_out: [], eligible_to_join: [] });
    server.joinHolderGroup.mockResolvedValue({ joined: true, group_id: 7, code: "ok" });
    fireEvent.click(screen.getByRole("button", { name: /JOIN/ }));
    await pass(1000);
    expect(screen.getByText("JOINED")).toBeInTheDocument();
    expect(onScreen()).toBe("window");

    view.rerender(site(floor));
    await pass(6000);
    expect(onScreen()).toBe("window");
  });

  it("closed, doesn't stand in the way of an explainer the member asks for", async () => {
    const view = await openWindow(plain);
    view.rerender(site(floor));
    await pass();
    fireEvent.click(screen.getByRole("button", { name: "MAYBE LATER" }));
    await pass();
    expect(onScreen()).toBe("neither");
    act(() => requestTour(SHOW_ME_AROUND_TOUR));
    expect(onScreen()).toBe("explainer");
  });
});
