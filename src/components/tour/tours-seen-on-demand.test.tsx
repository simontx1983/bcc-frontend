/**
 * `GET /me/tours-seen` is asked only when a mounted tour needs an id the
 * browser's own record doesn't hold, and its answer is saved there.
 *
 * What is pinned, through the real provider and hooks (only the endpoint
 * and the session are stubbed):
 *
 *   - a page with no tour makes no request, and neither does a page whose
 *     tour the local record already answers;
 *   - the server's answer lands in the local record, so the next page load
 *     (a new cache, the same browser) makes no request;
 *   - F-322: a read that was never made is not "ready", so a finished tour
 *     can't open on it;
 *   - the record is one member's own, and sign-out clears it: the next
 *     sign-in asks again and still opens nothing;
 *   - Members' first-visit note declares its own need, on whatever page
 *     mounts it.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { useContext, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" } }));

const session = vi.hoisted(() => ({
  data: null as { user?: { id?: string } } | null,
  status: "authenticated" as "loading" | "authenticated" | "unauthenticated",
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.data, status: session.status }),
  getSession: async () => session.data,
  signOut: vi.fn(),
}));
const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
const api = vi.hoisted(() => ({ getToursSeen: vi.fn(), markTourSeen: vi.fn() }));
vi.mock("@/lib/api/tours-endpoints", () => api);

const { TourProvider } = await import("@/components/tour/TourProvider");
const { TourAutoStart } = await import("@/components/tour/TourAutoStart");
const { TourContext } = await import("@/components/tour/tour-context");
const { RankTrustNote, RANK_TRUST_NOTE_ID } = await import("@/components/members/RankTrustNote");
const { __resetSessionIdentityForTests } = await import("@/lib/auth/session-identity");
const { __resetViewerScopePurgeForTests } = await import("@/hooks/useViewerScope");
const { clearViewerStorage } = await import("@/lib/auth/viewer-storage");
const { addLocalSeen, getLocalSeen } = await import("@/lib/tour/storage");

const TOUR_TITLE = "Welcome to the Floor.";
const NOTE = { name: "Rank and trust" };

const clients: QueryClient[] = [];

function SeenReady() {
  return <span data-testid="ready">{String(useContext(TourContext)?.seenReady)}</span>;
}

function tree(qc: QueryClient, page: ReactNode) {
  return (
    <QueryClientProvider client={qc}>
      <TourProvider>
        {page}
        <SeenReady />
      </TourProvider>
    </QueryClientProvider>
  );
}

/** A full page load: a new query cache, the same browser storage. */
function loadPage(page: ReactNode) {
  cleanup();
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(qc);
  const view = render(tree(qc, page));
  return { rerender: (next: ReactNode) => view.rerender(tree(qc, next)) };
}

function signIn(id: string) {
  session.status = "authenticated";
  session.data = { user: { id } };
}

const settle = () => act(() => new Promise((r) => setTimeout(r, 80)));
const ready = () => screen.getByTestId("ready").textContent;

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

beforeEach(() => {
  vi.clearAllMocks();
  __resetSessionIdentityForTests();
  __resetViewerScopePurgeForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
  nav.pathname = "/";
  signIn("9001");
  api.getToursSeen.mockResolvedValue({ seen: ["home-feed"] });
  api.markTourSeen.mockResolvedValue({ seen: ["home-feed"] });
});

afterEach(() => {
  cleanup();
  for (const qc of clients.splice(0)) qc.clear();
});

describe("the server is asked only when a mounted tour needs it", () => {
  it("a page with no tour makes no request, and does not count as ready (F-322)", async () => {
    nav.pathname = "/v/some-validator";
    loadPage(<p>a validator</p>);
    await settle();
    expect(api.getToursSeen).not.toHaveBeenCalled();
    expect(ready()).toBe("false");
  });

  it("a tour that is switched off makes no request", async () => {
    loadPage(<TourAutoStart tourId="home-feed" enabled={false} />);
    await settle();
    expect(api.getToursSeen).not.toHaveBeenCalled();
  });

  it("a tour the local record holds makes no request and stays closed", async () => {
    addLocalSeen("9001", "home-feed");
    loadPage(<TourAutoStart tourId="home-feed" />);
    await settle();
    expect(api.getToursSeen).not.toHaveBeenCalled();
    expect(screen.queryByText(TOUR_TITLE)).toBeNull();
  });

  it("nor when the session resolves only after the page has mounted", async () => {
    addLocalSeen("9001", "home-feed");
    session.status = "loading";
    session.data = null;
    const view = loadPage(<TourAutoStart tourId="home-feed" />);
    await settle();
    signIn("9001");
    view.rerender(<TourAutoStart tourId="home-feed" />);
    await settle();
    expect(api.getToursSeen).not.toHaveBeenCalled();
    expect(screen.queryByText(TOUR_TITLE)).toBeNull();
  });

  it("control: moving to a page with an unanswered tour asks once, and a new account gets its tour", async () => {
    api.getToursSeen.mockResolvedValue({ seen: [] });
    const view = loadPage(<p>no tour here</p>);
    await settle();
    expect(api.getToursSeen).not.toHaveBeenCalled();
    view.rerender(<TourAutoStart tourId="home-feed" />);
    expect(await screen.findByText(TOUR_TITLE)).toBeInTheDocument();
    expect(api.getToursSeen).toHaveBeenCalledTimes(1);
  });
});

describe("the server's answer is saved in the local record", () => {
  it("a tour finished elsewhere is asked about once, not on every page load", async () => {
    api.getToursSeen.mockResolvedValue({ seen: ["home-feed", "profile"] });
    loadPage(<TourAutoStart tourId="home-feed" />);
    await waitFor(() => expect(getLocalSeen("9001")).toEqual(["home-feed", "profile"]));

    loadPage(<TourAutoStart tourId="home-feed" />);
    await settle();
    loadPage(<TourAutoStart tourId="profile" />);
    await settle();
    expect(api.getToursSeen).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(TOUR_TITLE)).toBeNull();
  });

  it("is that member's own: another member on the same browser is asked about", async () => {
    loadPage(<TourAutoStart tourId="home-feed" />);
    await waitFor(() => expect(getLocalSeen("9001")).toEqual(["home-feed"]));

    api.getToursSeen.mockResolvedValue({ seen: [] });
    __resetSessionIdentityForTests();
    signIn("9002");
    loadPage(<TourAutoStart tourId="home-feed" />);
    expect(await screen.findByText(TOUR_TITLE)).toBeInTheDocument();
    expect(api.getToursSeen).toHaveBeenCalledTimes(2);
    expect(getLocalSeen("9002")).toEqual([]);
  });

  it("sign-out clears it; the next sign-in asks again and opens nothing meanwhile", async () => {
    loadPage(<TourAutoStart tourId="home-feed" />);
    await waitFor(() => expect(getLocalSeen("9001")).toEqual(["home-feed"]));
    cleanup();
    expect(clearViewerStorage("9001")).toBe("cleared");
    expect(getLocalSeen("9001")).toEqual([]);

    let answer!: (v: { seen: string[] }) => void;
    api.getToursSeen.mockReturnValue(new Promise((r) => (answer = r)));
    loadPage(<TourAutoStart tourId="home-feed" />);
    await settle();
    expect(api.getToursSeen).toHaveBeenCalledTimes(2);
    expect(ready()).toBe("false");
    expect(screen.queryByText(TOUR_TITLE)).toBeNull();

    await act(async () => answer({ seen: ["home-feed"] }));
    await settle();
    expect(screen.queryByText(TOUR_TITLE)).toBeNull();
    expect(getLocalSeen("9001")).toEqual(["home-feed"]);
  });
});

describe("Members' first-visit note", () => {
  it.each(["/members", "/some/other/page"])("on %s, still shows for a member who hasn't dismissed it", async (path) => {
    nav.pathname = path;
    api.getToursSeen.mockResolvedValue({ seen: [] });
    loadPage(<RankTrustNote />);
    expect(await screen.findByRole("complementary", NOTE)).toBeInTheDocument();
  });

  it("dismissed on another device: never shown, and asked about once", async () => {
    api.getToursSeen.mockResolvedValue({ seen: [RANK_TRUST_NOTE_ID] });
    loadPage(<RankTrustNote />);
    await waitFor(() => expect(getLocalSeen("9001")).toEqual([RANK_TRUST_NOTE_ID]));
    loadPage(<RankTrustNote />);
    await settle();
    expect(screen.queryByRole("complementary", NOTE)).toBeNull();
    expect(api.getToursSeen).toHaveBeenCalledTimes(1);
  });
});
