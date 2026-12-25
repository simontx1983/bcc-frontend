/**
 * An explainer belongs to a page. A viewer who leaves that page without
 * closing it must not meet it on the next one, whether they follow a link
 * or load the page. It waits, and is there when they come back.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "9001" } }, status: "authenticated" }),
  getSession: async () => ({ user: { id: "9001" } }),
  signOut: vi.fn(),
}));
const nav = vi.hoisted(() => ({ path: "/", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(),
}));
const server = vi.hoisted(() => ({ getToursSeen: vi.fn(), markTourSeen: vi.fn() }));
vi.mock("@/lib/api/tours-endpoints", () => server);

const { TourProvider } = await import("@/components/tour/TourProvider");
const { TourAutoStart } = await import("@/components/tour/TourAutoStart");
const { requestTour, SHOW_ME_AROUND_TOUR } = await import("@/lib/tour/replay");
const { tourRegistry } = await import("@/lib/tour/registry");
const { __resetSessionIdentityForTests } = await import("@/lib/auth/session-identity");
const { __resetViewerScopePurgeForTests } = await import("@/hooks/useViewerScope");

const DISPUTES = tourRegistry["disputes"]!.steps[0]!.title;
const FLOOR = tourRegistry["home-feed"]!.steps.map((step) => step.title);

const room = (
  <>
    <TourAutoStart tourId="disputes" />
    <header data-bcc-tour="disputes.room">Room</header>
  </>
);
const floor = <TourAutoStart tourId="home-feed" />;
const plain = <p>Another page</p>;

let qc: QueryClient;
const site = (page: React.ReactNode) => (
  <QueryClientProvider client={qc}>
    <TourProvider>{page}</TourProvider>
  </QueryClientProvider>
);
/** Everything a tour waits for: the server's answer, the target, the overlay. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 300)));

beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};
  // jsdom has no layout; give the targets a place on the page.
  Element.prototype.getBoundingClientRect = () =>
    ({ left: 20, top: 20, width: 100, height: 40, right: 120, bottom: 60 }) as DOMRect;
});
beforeEach(() => {
  __resetSessionIdentityForTests();
  __resetViewerScopePurgeForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
  nav.path = "/";
  nav.push.mockReset();
  server.getToursSeen.mockReset().mockResolvedValue({ seen: [] });
  server.markTourSeen.mockReset().mockResolvedValue({ seen: [] });
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(cleanup);

describe("the explainer of the dispute room", () => {
  it("doesn't follow a link to another page, and is there again in the room", async () => {
    const view = render(site(room));
    await settle();
    expect(screen.getByText(DISPUTES)).toBeInTheDocument();

    view.rerender(site(plain));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();

    view.rerender(site(room));
    await settle();
    expect(screen.getByText(DISPUTES)).toBeInTheDocument();
    expect(server.markTourSeen).not.toHaveBeenCalled();
  });

  it("doesn't come back on a page that is loaded afresh", async () => {
    render(site(room));
    await settle();
    expect(screen.getByText(DISPUTES)).toBeInTheDocument();
    cleanup();

    render(site(plain));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays away once it is closed", async () => {
    const view = render(site(room));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(server.markTourSeen).toHaveBeenCalledWith("disputes"));
    view.rerender(site(plain));
    view.rerender(site(room));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the Floor's walkthrough", () => {
  it("goes on at the step it was left at, and leaves room for another page's own", async () => {
    const view = render(site(floor));
    await settle();
    expect(screen.getByText(FLOOR[0]!)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(FLOOR[1]!)).toBeInTheDocument();

    view.rerender(site(plain));
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(site(floor));
    await settle();
    expect(screen.getByText(FLOOR[1]!)).toBeInTheDocument();

    view.rerender(site(room));
    await settle();
    expect(screen.getByText(DISPUTES)).toBeInTheDocument();
  });

  it("asked for on another page, starts when the Floor is there", async () => {
    server.getToursSeen.mockResolvedValue({ seen: ["home-feed"] });
    const view = render(site(plain));
    await settle();
    act(() => requestTour(SHOW_ME_AROUND_TOUR));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(site(floor));
    await settle();
    expect(screen.getByText(FLOOR[0]!)).toBeInTheDocument();
  });
});

it("a step that names a route still takes the viewer there, and shows there only", async () => {
  tourRegistry["test-route"] = {
    id: "test-route",
    label: "Test",
    steps: [{ center: true, title: "On the members page", body: "Here.", route: "/members" }],
  };
  try {
    const view = render(site(plain));
    await settle();
    act(() => requestTour("test-route"));
    expect(nav.push).toHaveBeenCalledWith("/members");
    expect(screen.queryByRole("dialog")).toBeNull();
    nav.path = "/members";
    view.rerender(site(<p>Members</p>));
    expect(screen.getByText("On the members page")).toBeInTheDocument();
  } finally {
    delete tourRegistry["test-route"];
  }
});
