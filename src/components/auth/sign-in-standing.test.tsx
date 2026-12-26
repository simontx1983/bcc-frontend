/**
 * What a page does with a sign-in that has ended or is over, and how a
 * sign-out and a renewal in two tabs get along.
 *
 * The real bridge and the real client, against the stand-in server.
 */

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  session: async (): Promise<unknown> => null,
  current: null as unknown,
  signOut: null as ((url: string) => void | Promise<void>) | null,
}));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));
vi.mock("@/lib/push/revoke", () => ({
  revokePushForSessionEnd: async () => "not-subscribed",
  pushCleanupNeedsWarning: () => false,
  PUSH_SUBSCRIPTION_ID_KEY: "bcc-push-subscription-id",
  rememberPushSubscriptionId: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({
  getSession: () => env.session(),
  signOut: async (opts?: { callbackUrl?: string }) => env.signOut?.(opts?.callbackUrl ?? ""),
  useSession: () => ({
    data: env.current,
    status: env.current === null ? "unauthenticated" : "authenticated",
  }),
}));

import { bccFetchAsClient } from "@/lib/api/client";
import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";
import { __resetSessionBoundaryForTests, endSession } from "@/lib/auth/session-boundary";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";
import { __resetSessionLockForTests, acquireSessionLock } from "@/lib/auth/session-lock";
import { __resetSignInRenewalForTests } from "@/lib/auth/sign-in-renewal";
import { DAY, HOUR, makeToken, sharedLocks, SignInWorld } from "@/test-support/sign-in-world";

let world: SignInWorld;
let reload: ReturnType<typeof vi.fn>;
let listReads = 0;

function List() {
  useQuery({
    queryKey: ["list"],
    queryFn: async () => {
      listReads += 1;
      return listReads;
    },
  });
  return (
    <>
      <input aria-label="Reply" />
      <button type="button" onClick={() => void bccFetchAsClient("groups/1/join", { method: "POST" })}>
        Join
      </button>
    </>
  );
}

const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((done) => setTimeout(done, 0));
  });

/**
 * Open a page: the session it was built with comes along, as on the site.
 * Returns how the page hears of the session as it is by then.
 */
async function openPage(): Promise<() => Promise<void>> {
  env.current = await world.session();
  const client = new QueryClient();
  const page = () => (
    <QueryClientProvider client={client}>
      <SessionBoundaryBridge />
      <List />
    </QueryClientProvider>
  );
  const { rerender } = render(page());
  return async () => {
    env.current = await world.session();
    rerender(page());
  };
}

function signedInFor(age: number): string {
  const token = makeToken(1, Date.now() - age);
  world.signIn(1, token);
  return token;
}

function at(pathname: string, search = ""): void {
  vi.stubGlobal("location", { pathname, search, origin: "http://localhost", href: `http://localhost${pathname}`, reload });
}

beforeEach(() => {
  __resetSessionBoundaryForTests();
  __resetSessionIdentityForTests();
  __resetPendingBearerForTests();
  __resetSignInRenewalForTests();
  __resetSessionLockForTests();
  window.sessionStorage.clear();
  window.localStorage.clear();
  listReads = 0;
  world = new SignInWorld();
  env.session = () => world.session();
  env.signOut = (url) => world.signOut(url);
  reload = vi.fn();
  at("/communities");
  vi.stubGlobal("fetch", world.fetch);
  vi.spyOn(performance, "now").mockReturnValue(2_000);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a page built while the token had ended", () => {
  it("renews at once and is loaded again, once", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    await openPage();
    await settle();
    expect(world.renewedWith).toEqual([old]);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(world.landings).toEqual([]);
  });

  it("never twice in a minute, even if the next page is a guest's again", async () => {
    signedInFor(7 * DAY + HOUR);
    await openPage();
    await settle();
    cleanup();
    __resetSignInRenewalForTests();
    signedInFor(7 * DAY + HOUR);
    await openPage();
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(listReads).toBeGreaterThan(1);
  });

  it.each(["input", "change"] as const)("not after the member entered something (%s)", async (kind) => {
    signedInFor(7 * DAY + HOUR);
    let goOn = (): void => undefined;
    world.duringRenewal = () => new Promise<void>((done) => (goOn = done));
    await openPage();
    await settle();
    fireEvent[kind](screen.getByLabelText("Reply"), { target: { value: "Half a sentence" } });
    const before = listReads;
    goOn();
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Reply")).toHaveValue("Half a sentence");
    expect(listReads).toBe(before + 1);
  });

  it("a button pressed while the renewal runs: it is sent, and the page stays", async () => {
    signedInFor(7 * DAY + HOUR);
    let goOn = (): void => undefined;
    world.duringRenewal = () => new Promise<void>((done) => (goOn = done));
    await openPage();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    await settle();
    expect(world.sent).toEqual([]);
    goOn();
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(world.sent).toEqual([world.cookie?.bccToken]);
  });

  it.each([
    "/reset-password",
    "/verify-email",
    "/signup/complete-profile",
    "/login",
    "/connect/return",
  ])("not %s, which takes something out of its address once", async (path) => {
    at(path, "?key=k");
    const old = signedInFor(7 * DAY + HOUR);
    await openPage();
    await settle();
    expect(world.renewedWith).toEqual([old]);
    expect(reload).not.toHaveBeenCalled();
  });

  it("nor when the new token could not be saved: the next page would be a guest's again", async () => {
    signedInFor(7 * DAY + HOUR);
    world.failWrites = 1_000;
    await openPage();
    await settle();
    expect(world.renewedWith).toHaveLength(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it("another tab renewed it: loaded again too", async () => {
    signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = [() => Promise.reject(new TypeError("offline"))];
    const hear = await openPage();
    await settle();
    expect(reload).not.toHaveBeenCalled();
    signedInFor(0);
    await hear();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("not when the page has been open for a while: its lists are read again", async () => {
    vi.spyOn(performance, "now").mockReturnValue(15_001);
    signedInFor(7 * DAY + HOUR);
    await openPage();
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(listReads).toBe(2);
  });

  it("without session storage it is not loaded again", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    signedInFor(7 * DAY + HOUR);
    await openPage();
    await settle();
    expect(reload).not.toHaveBeenCalled();
  });
});

it("a page built with a working token is never loaded again", async () => {
  signedInFor(2 * DAY);
  await openPage();
  await settle();
  expect(reload).not.toHaveBeenCalled();
  expect(world.landings).toEqual([]);
});

it("a page left open until its token ended renews by itself, and is not loaded again", async () => {
  signedInFor(5 * HOUR);
  const hear = await openPage();
  await settle();
  expect(world.renewedWith).toEqual([]);
  const old = signedInFor(7 * DAY + HOUR);
  await hear();
  await settle();
  expect(world.renewedWith).toEqual([old]);
  expect(reload).not.toHaveBeenCalled();
});

describe("a sign-in that is over", () => {
  it.each([
    ["/communities", "?sort=new", "/communities?sort=new"],
    ["/settings/privacy", "", "/"],
  ])("ends as soon as %s%s is open", async (path, search, landing) => {
    signedInFor(9 * DAY);
    at(path, search);
    await openPage();
    await settle();
    expect(world.landings).toHaveLength(1);
    const to = new URL(world.landings[0] ?? "", "http://localhost");
    expect(world.landings[0]).toContain("signed-out");
    const expected = new URL(landing, "http://localhost");
    expect(to.pathname).toBe(expected.pathname);
    expect(to.searchParams.get("sort")).toBe(expected.searchParams.get("sort"));
  });
});

describe("a sign-in that is over, on a page opened from an email or for signing in", () => {
  it.each(["/reset-password", "/verify-email", "/login/two-factor"])("%s stays as it is", async (path) => {
    signedInFor(9 * DAY);
    at(path, "?key=k");
    await openPage();
    await settle();
    // What else asks the server there goes out as a signed-out visitor's.
    await expect(bccFetchAsClient("me/thing")).resolves.toEqual({ as: "guest" });
    await settle();
    expect(world.landings).toEqual([]);
  });

  it("nor does a refused renewal take them away", async () => {
    signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = Array.from({ length: 5 }, () => () =>
      new Response(JSON.stringify({ error: { code: "bcc_unauthorized" } }), { status: 401 }),
    );
    at("/reset-password", "?key=k");
    await openPage();
    await settle();
    await expect(bccFetchAsClient("me/thing")).resolves.toEqual({ as: "guest" });
    expect(world.landings).toEqual([]);
  });
});

describe("a sign-out while the session is being written", () => {
  /** Another tab is renewing; `answer` lets the server's answer come in. */
  async function renewalInAnotherTab(): Promise<{ old: string; answer: () => void }> {
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { locks: sharedLocks() }));
    const old = signedInFor(2 * DAY);
    await openPage();
    vi.resetModules();
    const otherTab = await import("@/lib/api/client");
    let goOn = (): void => undefined;
    world.duringRenewal = () => new Promise<void>((done) => (goOn = done));
    await otherTab.bccFetchAsClient("me/thing");
    await settle();
    expect(world.renewedWith).toEqual([old]);
    return { old, answer: () => goOn() };
  }

  const signOut = () =>
    act(async () => {
      await endSession("user");
    });

  it("waits for a renewal in another tab, and both tokens are off", async () => {
    const { old, answer } = await renewalInAnotherTab();
    const ended = signOut();
    await settle();
    expect(world.cookie).not.toBeNull();
    answer();
    await ended;
    await settle();
    expect(world.cookie).toBeNull();
    expect(world.writes).toBe(0);
    expect(world.off.has(old)).toBe(true);
    expect(world.off.size).toBe(2);
  });

  it("keeps the lock until the page is gone", async () => {
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { locks: sharedLocks() }));
    signedInFor(HOUR);
    await openPage();
    await signOut();
    expect(world.landings).toHaveLength(1);
    await expect(acquireSessionLock(50)).resolves.toBeNull();
  });

  it("a renewal that answers after the sign-out saves nothing", async () => {
    const { answer } = await renewalInAnotherTab();
    await signOut();
    answer();
    await settle();
    expect(world.cookie).toBeNull();
    expect(world.writes).toBe(0);
    expect(world.off.size).toBe(2);
  }, 20_000);

  it("nor does one that answers just before the cookie goes", async () => {
    const { answer } = await renewalInAnotherTab();
    env.signOut = async (url) => {
      answer();
      await new Promise((done) => setTimeout(done, 100));
      world.signOut(url);
    };
    await signOut();
    await settle();
    expect(world.writes).toBe(0);
    expect(world.cookie).toBeNull();
    expect(world.off.size).toBe(2);
  }, 20_000);

  it("a write that was under way already leaves only a token that is off", async () => {
    const { old, answer } = await renewalInAnotherTab();
    let arrived = (): void => undefined;
    const writing = new Promise<void>((done) => (arrived = done));
    let signedOut = (): void => undefined;
    const gone = new Promise<void>((done) => (signedOut = done));
    // The browser sent the cookie as it was, and the answer comes in last.
    vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
      if (String(input).includes("/api/auth/session") && init?.method === "POST") {
        const before = world.cookie;
        arrived();
        await gone;
        world.cookie = before;
      }
      return world.fetch(input, init);
    });
    answer();
    await writing;
    await signOut();
    signedOut();
    await settle();
    expect(world.cookie).not.toBeNull();
    expect(world.off.has(String(world.cookie?.bccToken))).toBe(true);
    expect(world.off.has(old)).toBe(true);
  }, 20_000);

  it("a renewed token that could not be saved is switched off too", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    vi.spyOn(performance, "now").mockReturnValue(60_000);
    world.failWrites = 1_000;
    await openPage();
    await settle();
    await bccFetchAsClient("me/thing");
    const kept = world.sent.at(-1) ?? "";
    expect(kept).not.toBe(old);
    // The next try to save it has failed as well by now.
    await settle();
    await signOut();
    await settle();
    expect(world.off.has(kept)).toBe(true);
    expect(world.off.has(old)).toBe(true);
  });
});
