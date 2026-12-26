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
  signOut: null as ((url: string) => void) | null,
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

import { SessionBoundaryBridge } from "@/components/auth/SessionBoundaryBridge";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";
import { __resetSessionBoundaryForTests, endSession } from "@/lib/auth/session-boundary";
import { __resetSessionIdentityForTests } from "@/lib/auth/session-identity";
import { __resetSessionLockForTests } from "@/lib/auth/session-lock";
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
  return <input aria-label="Reply" />;
}

const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((done) => setTimeout(done, 0));
  });

/** Open a page: the session it was built with comes along, as on the site. */
async function openPage(): Promise<void> {
  env.current = await world.session();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionBoundaryBridge />
      <List />
    </QueryClientProvider>,
  );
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

describe("a sign-out in one tab during a renewal in another", () => {
  it("the member stays signed out, and both tokens are off", async () => {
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

    let ended: Promise<unknown> = Promise.resolve();
    act(() => {
      ended = endSession("user");
    });
    await settle();
    expect(world.cookie).not.toBeNull();
    goOn();
    await act(async () => {
      await ended;
    });
    await settle();
    expect(world.cookie).toBeNull();
    // The one the renewal made is the one that was switched off; the old
    // one is retired and lapses by itself.
    expect(world.off.size).toBe(1);
    expect(world.off.has(old)).toBe(false);
    expect(world.retired.has(old)).toBe(true);
  });
});
