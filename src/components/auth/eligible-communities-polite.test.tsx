/**
 * The "You already qualify" window opens by itself, a few seconds after the
 * page. By then the member may be doing something, and the window mustn't
 * take that from them: it waits until they are done.
 */

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "a" } }, status: "authenticated" }),
}));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => true }));
const list = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/hooks/useHolderGroups", () => ({
  useMyHolderGroups: list.read,
  useJoinHolderGroupMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));

import { ASK_AFTER_MS, EligibleCommunitiesModal } from "@/components/auth/EligibleCommunitiesModal";
import { useArrivalWindowOpen } from "@/lib/arrival-window";

const COMMUNITY = {
  group_id: 7, slug: "blacksmith-holders", name: "Blacksmith Holders", member_count: 12,
  collection: { chain: "ethereum", contract: "0xabc", name: "Blacksmiths", image_url: null },
  verification: { kind: "on_chain", label: "On-chain verified" },
  activity: { posts_last_7d: 9, last_activity_at: null, heat: "hot", heat_label: "Hot" },
};

const Report = () => <p data-testid="report">{useArrivalWindowOpen() ? "open" : "not open"}</p>;
const page = (inUse: React.ReactNode) => (
  <>
    {inUse}
    <Report />
    <EligibleCommunitiesModal />
  </>
);
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const qualifyWindow = () => screen.queryByRole("dialog", { name: "Communities you qualify for" });
const report = () => screen.getByTestId("report").textContent;

beforeEach(() => {
  vi.useFakeTimers();
  window.sessionStorage.clear();
  list.read.mockReset().mockReturnValue({
    data: { joined: [], eligible_to_join: [COMMUNITY] },
    isPending: false, isSuccess: true, isFetchedAfterMount: true, error: null,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("isn't asked for with the page, but a few seconds later", () => {
  render(page(null));
  pass(ASK_AFTER_MS - 1);
  expect(list.read).not.toHaveBeenCalled();
  expect(report()).toBe("not open");
  pass(1);
  expect(list.read).toHaveBeenCalled();
  expect(qualifyWindow()).toBeInTheDocument();
  expect(report()).toBe("open");
});

it("asks nothing when the member leaves the page before that", () => {
  render(page(null)).unmount();
  pass(ASK_AFTER_MS);
  expect(list.read).not.toHaveBeenCalled();
});

describe("while the member is busy", () => {
  it.each([
    ["an input", <input key="i" aria-label="field" />],
    ["a long text", <textarea key="t" aria-label="field" />],
  ])("typing in %s: the window waits, and comes once they have left it", (_case, field) => {
    render(page(field));
    const box = screen.getByLabelText("field");
    box.focus();
    pass(ASK_AFTER_MS + 20_000);
    expect(qualifyWindow()).toBeNull();
    expect(box).toHaveFocus();
    // Not open, so an explainer that starts in between isn't told it is.
    expect(report()).toBe("not open");

    box.blur();
    pass(500);
    expect(qualifyWindow()).toBeInTheDocument();
    expect(report()).toBe("open");
  });

  it.each([
    ["another window", <div key="d" role="dialog" aria-label="Other"><button>Inside</button></div>],
    ["a menu", <div key="m" role="menu"><button>Inside</button></div>],
  ])("%s is open: the window waits until it is closed", (_case, other) => {
    const view = render(page(other));
    const inside = screen.getByRole("button", { name: "Inside" });
    inside.focus();
    pass(ASK_AFTER_MS + 20_000);
    expect(qualifyWindow()).toBeNull();
    expect(inside).toHaveFocus();

    view.rerender(page(null));
    pass(500);
    expect(qualifyWindow()).toBeInTheDocument();
  });

  it("they have written something and are on its POST button: the window waits", () => {
    const view = render(page(<form key="f"><button type="button">POST</button></form>));
    const post = screen.getByRole("button", { name: "POST" });
    post.focus();
    pass(ASK_AFTER_MS + 20_000);
    expect(qualifyWindow()).toBeNull();
    expect(post).toHaveFocus();
    view.rerender(page(null));
    pass(500);
    expect(qualifyWindow()).toBeInTheDocument();
  });

  it("doesn't wait for the closed phone menu, which stays on the page", () => {
    render(page(<div role="dialog" aria-hidden="true" aria-label="Menu" />));
    pass(ASK_AFTER_MS);
    expect(qualifyWindow()).toBeInTheDocument();
  });
});

it("stays open once it is, whatever opens or gets the focus afterwards", () => {
  const view = render(page(null));
  pass(ASK_AFTER_MS);
  view.rerender(page(<div role="menu" />));
  pass(5000);
  expect(qualifyWindow()).toBeInTheDocument();
  expect(report()).toBe("open");
});
