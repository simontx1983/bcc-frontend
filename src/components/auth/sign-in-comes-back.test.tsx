/**
 * A short network drop with two tabs open, with the real next-auth.
 *
 * This tab's read of the session fails and next-auth says "signed out". The
 * bridge asks again by itself. Meanwhile the other tab's notice makes
 * next-auth read the session once more, and this time it works.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("@/lib/auth/revoke-token", () => ({
  revokeTokenForSessionEnd: async () => true,
}));
vi.mock("@/lib/push/revoke", () => ({
  revokePushForSessionEnd: async () => "not-subscribed" as const,
}));

import { PrivateRenderGate } from "@/components/auth/PrivateRenderGate";
import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import {
  __resetSessionBoundaryForTests,
  isSessionUnknown,
} from "@/lib/auth/session-boundary";

const sessionOf = (id: string) =>
  ({ user: { id }, expires: "2099-01-01" }) as unknown as Session;

/** What each of the two readers of /api/auth/session gets. `null`: no network. */
const answers: { nextAuth: object | null; bridge: object | null } = {
  nextAuth: null,
  bridge: null,
};
const reload = vi.fn();
const realLocation = window.location;

beforeEach(() => {
  vi.useFakeTimers();
  __resetSessionBoundaryForTests();
  window.localStorage.clear();
  window.sessionStorage.clear();
  answers.nextAuth = null;
  answers.bridge = null;
  reload.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.defineProperty(window, "location", {
    value: { reload, assign: vi.fn(), href: "http://localhost/", pathname: "/" },
    writable: true,
    configurable: true,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      // next-auth reports its own failures here and waits for no answer.
      if (url.endsWith("/_log")) return new Response(null, { status: 200 });
      // Only the bridge's own read asks for "no-store".
      const body = init?.cache === "no-store" ? answers.bridge : answers.nextAuth;
      if (body === null) throw new TypeError("Failed to fetch");
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
});

afterEach(() => {
  cleanup();
  __resetSessionBoundaryForTests();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.defineProperty(window, "location", {
    value: realLocation,
    writable: true,
    configurable: true,
  });
});

const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

/** Back to this tab: next-auth reads the session again. */
const returnToTab = () => {
  document.dispatchEvent(new Event("visibilitychange"));
  return wait(100);
};

/** The other tab read the session and tells this one. */
const otherTabSpeaks = () => {
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "nextauth.message",
      newValue: JSON.stringify({ event: "session", data: { trigger: "getSession" } }),
    }),
  );
  return wait(100);
};

const covered = () => screen.queryByText(/Can’t confirm you’re still signed in/) !== null;
const draft = () => screen.getByRole("textbox", { hidden: true });

function open() {
  render(
    <SessionProvider session={sessionOf("a")}>
      <QueryClientProvider client={new QueryClient()}>
        <SessionBoundaryBridge />
        <PrivateRenderGate>
          <input aria-label="draft" />
        </PrivateRenderGate>
      </QueryClientProvider>
    </SessionProvider>,
  );
  fireEvent.change(draft(), { target: { value: "half a post" } });
}

describe("the same member's sign-in comes back by itself", () => {
  it("while the bridge is still asking: the page is never covered", async () => {
    open();
    await returnToTab();
    answers.nextAuth = sessionOf("a");
    answers.bridge = sessionOf("a");
    await otherTabSpeaks();
    await wait(30_000);

    expect(covered()).toBe(false);
    expect(draft()).toHaveValue("half a post");
    expect(reload).not.toHaveBeenCalled();
  });

  it("while the page is covered: the cover comes off, whatever our own read says", async () => {
    open();
    await returnToTab();
    await wait(30_000);
    expect(covered()).toBe(true);

    answers.nextAuth = sessionOf("a");
    await otherTabSpeaks();
    expect(covered()).toBe(false);
    await wait(30_000);
    expect(covered()).toBe(false);
    expect(draft()).toHaveValue("half a post");
    expect(reload).not.toHaveBeenCalled();
  });

  it("and is lost again: the page is covered as before", async () => {
    open();
    await returnToTab();
    answers.nextAuth = sessionOf("a");
    await otherTabSpeaks();
    await wait(30_000);

    answers.nextAuth = null;
    await otherTabSpeaks();
    await wait(30_000);
    expect(covered()).toBe(true);
  });
});

describe("anything else stays as strict as it was", () => {
  it.each([["while the bridge is still asking", 100], ["while the page is covered", 30_000]])(
    "somebody else signs in %s: nothing is shown, and the page loads again",
    async (_when, ms) => {
      open();
      await returnToTab();
      await wait(ms);
      answers.nextAuth = sessionOf("b");
      await otherTabSpeaks();
      await wait(30_000);

      expect(screen.queryByRole("textbox", { hidden: true })).toBeNull();
      expect(reload).toHaveBeenCalledOnce();
      expect(isSessionUnknown()).toBe(true);
    },
  );

  it("nobody can say who is signed in: the page stays covered", async () => {
    open();
    await returnToTab();
    await wait(30_000);
    await otherTabSpeaks();
    await wait(30_000);

    expect(covered()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });
});
