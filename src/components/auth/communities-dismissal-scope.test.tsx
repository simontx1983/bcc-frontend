/**
 * "Communities you qualify for" is dismissed per VIEWER, not per browser.
 *
 * The dismissal flag used to be the shared `bcc.communities.dismissed`, so
 * the first person to press Skip suppressed the activation prompt for
 * everyone who used the browser afterwards — each of whom qualifies for a
 * different set of communities, and none of whom chose to skip it.
 *
 * The same key also remembers "checked, nothing to offer" (`none:<time>`)
 * for 30 minutes, so a hard load in that window doesn't ask
 * /me/holder-groups again. A Skip ("1") never expires.
 *
 * Fixtures only: a mocked session and a mocked holder-groups response.
 * `holder.reads` counts mounts of the holder-groups read: one per load that
 * asks the server. `holder.cached` makes later mounts use the cached answer
 * instead, as after an account switch without a page load.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HolderGroupItem } from "@/lib/api/types";

const sessionState = vi.hoisted(() => ({
  data: null as { user?: { id?: string } } | null,
  status: "loading" as "loading" | "authenticated" | "unauthenticated",
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: sessionState.data, status: sessionState.status }),
}));

// jsdom has no matchMedia; the Dialog's reduced-motion hook calls it.
vi.mock("@/hooks/usePrefersReducedMotion", () => ({
  usePrefersReducedMotion: () => true,
}));

const eligible: HolderGroupItem[] = [
  {
    group_id: 7,
    slug: "blacksmith-holders",
    name: "Blacksmith Holders",
    member_count: 12,
    collection: {
      chain: "ethereum",
      contract: "0xabc",
      name: "Blacksmiths",
      image_url: null,
    },
    verification: { kind: "on_chain", label: "On-chain verified" },
    activity: {
      posts_last_7d: 9,
      last_activity_at: null,
      heat: "hot",
      heat_label: "Hot",
    },
  },
];

const holder = vi.hoisted(() => ({
  eligible: null as unknown[] | null,
  isSuccess: true,
  reads: 0,
  /**
   * A mount from now on is served the answer already in the cache and
   * doesn't read, as a fresh query would be. The list's key isn't split by
   * viewer, so after an account switch that answer is the previous viewer's.
   */
  cached: false,
}));

vi.mock("@/hooks/useHolderGroups", async () => {
  const { useEffect, useState } = await import("react");
  return {
    useMyHolderGroups: () => {
      // Decided at mount, like React Query's `isFetchedAfterMount`.
      const [fromCache] = useState(() => holder.cached);
      useEffect(() => {
        if (!fromCache) holder.reads += 1;
      }, [fromCache]);
      return {
        data: holder.isSuccess ? { joined: [], eligible_to_join: holder.eligible ?? eligible } : undefined,
        isLoading: false,
        isSuccess: holder.isSuccess,
        isFetchedAfterMount: !fromCache,
        error: null,
      };
    },
    useJoinHolderGroupMutation: () => ({
      mutate: vi.fn(),
      isPending: false,
      error: null,
    }),
  };
});

import { ASK_AFTER_MS, EligibleCommunitiesModal } from "@/components/auth/EligibleCommunitiesModal";
import { useArrivalWindowOpen } from "@/lib/arrival-window";

const DISMISS_KEY = (scope: string) => `bcc.communities.dismissed::${scope}`;

function signedIn(id: string): void {
  sessionState.data = { user: { id } };
  sessionState.status = "authenticated";
}

const prompt = () => screen.queryByText(/you already qualify/i);
/** The server is asked a few seconds after the page. */
const askTime = () => act(() => vi.advanceTimersByTime(ASK_AFTER_MS));
const page = () => {
  const view = render(<EligibleCommunitiesModal />);
  askTime();
  return view;
};
const skip = () => screen.getByRole("button", { name: /skip|maybe later/i });

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
  sessionState.data = null;
  sessionState.status = "loading";
  holder.eligible = null;
  holder.isSuccess = true;
  holder.reads = 0;
  holder.cached = false;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the activation prompt is dismissed per viewer", () => {
  it("asks the second viewer even though the first skipped", () => {
    signedIn("a");
    const view = page();
    expect(prompt()).not.toBeNull();
    fireEvent.click(skip());
    expect(prompt()).toBeNull();
    expect(window.sessionStorage.getItem(DISMISS_KEY("a"))).toBe("1");

    signedIn("b");
    view.rerender(<EligibleCommunitiesModal />);
    askTime();
    expect(prompt()).not.toBeNull();
  });

  it("keeps the first viewer's dismissal when they come back", () => {
    signedIn("a");
    const view = page();
    fireEvent.click(skip());
    signedIn("b");
    view.rerender(<EligibleCommunitiesModal />);
    askTime();
    signedIn("a");
    view.rerender(<EligibleCommunitiesModal />);
    askTime();
    expect(prompt()).toBeNull();
  });

  it("stays shut while the session is still loading", () => {
    page();
    expect(prompt()).toBeNull();
  });

  it("never tells the explainers that it is open when nobody is signed in", () => {
    const told: boolean[] = [];
    const Told = () => {
      told.push(useArrivalWindowOpen());
      return null;
    };
    const site = () => (<><Told /><EligibleCommunitiesModal /></>);
    sessionState.status = "unauthenticated";
    const view = render(site());
    view.rerender(site());
    askTime();
    expect(new Set(told)).toEqual(new Set([false]));
    expect(holder.reads).toBe(0);
    // The same probe does hear it for a member who qualifies.
    view.unmount();
    signedIn("a");
    render(site());
    askTime();
    expect(told).toContain(true);
  });

  it("stays shut for an authenticated session with no usable viewer id", () => {
    // Opening here would be unrecordable — the dismissal write is dropped
    // with an unknown scope, so Skip would not stick and the prompt would
    // re-open on every navigation. The session is "authenticated", so the
    // status gate alone does not catch this.
    sessionState.data = { user: {} };
    sessionState.status = "authenticated";
    page();
    expect(prompt()).toBeNull();
  });

  it("ignores a LEGACY unscoped dismissal rather than honouring it", () => {
    // Someone else's skip, from before scoping. Honouring it would suppress
    // this viewer's activation moment on a choice they never made.
    window.sessionStorage.setItem("bcc.communities.dismissed", "1");
    signedIn("a");
    page();
    expect(prompt()).not.toBeNull();
  });
});

describe("an empty answer is remembered for 30 minutes, per viewer", () => {
  const MINUTE = 60_000;
  const T0 = Date.UTC(2026, 11, 18, 12, 0, 0);
  /** When a page loaded at T0 has asked. */
  const ASKED = T0 + ASK_AFTER_MS;

  function at(ms: number): void {
    vi.setSystemTime(ms);
  }

  /** A hard load: a fresh mount of the prompt. */
  function load(): void {
    cleanup();
    page();
  }

  it("records it, and a later load in the window doesn't ask the server", () => {
    at(T0);
    holder.eligible = [];
    signedIn("a");
    load();
    expect(holder.reads).toBe(1);
    expect(window.sessionStorage.getItem(DISMISS_KEY("a"))).toBe(`none:${ASKED}`);

    at(T0 + 29 * MINUTE);
    load();
    expect(holder.reads).toBe(1);
  });

  it("asks again once the window has passed (an expired 'none' re-checks)", () => {
    window.sessionStorage.setItem(DISMISS_KEY("a"), `none:${T0}`);
    at(T0 + 30 * MINUTE);
    signedIn("a");
    load();
    expect(holder.reads).toBe(1);
    expect(prompt()).not.toBeNull();
  });

  it("never asks again after a Skip ('1'), however much later", () => {
    window.sessionStorage.setItem(DISMISS_KEY("a"), "1");
    at(T0 + 24 * 60 * MINUTE);
    signedIn("a");
    load();
    expect(holder.reads).toBe(0);
    expect(prompt()).toBeNull();
  });

  it("an empty answer never replaces a dismissal: joining the last one closes it for the session", () => {
    at(T0);
    signedIn("a");
    const view = page();
    expect(prompt()).not.toBeNull();
    // The member joins the last one: the bucket drains while the prompt is
    // open, and the auto-close records a dismissal, not a 30-minute window.
    holder.eligible = [];
    view.rerender(<EligibleCommunitiesModal />);
    askTime();
    expect(prompt()).toBeNull();
    expect(window.sessionStorage.getItem(DISMISS_KEY("a"))).toBe("1");
  });

  it("asks again for a time in the future (the clock moved back) or one that doesn't parse", () => {
    signedIn("a");
    at(T0);
    window.sessionStorage.setItem(DISMISS_KEY("a"), `none:${T0 + MINUTE}`);
    load();
    expect(holder.reads).toBe(1);
    window.sessionStorage.setItem(DISMISS_KEY("a"), "none:soon");
    load();
    expect(holder.reads).toBe(2);
  });

  it("is one viewer's: another viewer on this browser is still asked", () => {
    at(T0);
    holder.eligible = [];
    signedIn("a");
    load();
    expect(holder.reads).toBe(1);
    at(T0);
    signedIn("b");
    load();
    expect(holder.reads).toBe(2);
    expect(window.sessionStorage.getItem(DISMISS_KEY("b"))).toBe(`none:${ASKED}`);
  });

  it("an account switch without a page load doesn't file the first viewer's answer under the second", () => {
    at(T0);
    holder.eligible = [];
    signedIn("a");
    const view = page();
    expect(window.sessionStorage.getItem(DISMISS_KEY("a"))).toBe(`none:${ASKED}`);

    // In place: no page load, so the second viewer's reader is first served
    // the cached answer, which is the first viewer's.
    holder.cached = true;
    signedIn("b");
    view.rerender(<EligibleCommunitiesModal />);
    askTime();
    expect(window.sessionStorage.getItem(DISMISS_KEY("b"))).toBeNull();

    // Their own answer, on their next load, is recorded as usual.
    holder.cached = false;
    at(T0);
    load();
    expect(window.sessionStorage.getItem(DISMISS_KEY("b"))).toBe(`none:${ASKED}`);
  });

  it("records nothing when the read fails, so the next load asks again", () => {
    at(T0);
    holder.isSuccess = false;
    signedIn("a");
    load();
    expect(window.sessionStorage.getItem(DISMISS_KEY("a"))).toBeNull();
    load();
    expect(holder.reads).toBe(2);
  });

  it("still opens within the same page when the list later has one (a join elsewhere refreshed it)", () => {
    at(T0);
    holder.eligible = [];
    signedIn("a");
    const view = page();
    expect(prompt()).toBeNull();
    holder.eligible = eligible;
    view.rerender(<EligibleCommunitiesModal />);
    askTime();
    expect(prompt()).not.toBeNull();
  });
});
