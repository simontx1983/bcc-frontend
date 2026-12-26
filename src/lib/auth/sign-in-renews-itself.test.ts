/**
 * A sign-in renews itself while in use.
 *
 * The real API client, the real session callbacks and the real renewal,
 * against a stand-in server that follows the same rules for tokens. Every
 * test opens its own tab: a fresh copy of the client's modules.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ session: async (): Promise<unknown> => null }));

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));
vi.mock("next-auth/react", () => ({ getSession: () => env.session(), signOut: vi.fn() }));

import { DAY, HOUR, makeToken, sharedLocks, SignInWorld } from "@/test-support/sign-in-world";

const START = Date.UTC(2027, 0, 10, 12);
let world: SignInWorld;

/** A tab: its own copy of the client, with a sign-out that empties the shared cookie. */
async function openTab() {
  vi.resetModules();
  const client = await import("@/lib/api/client");
  const trust = await import("@/lib/api/bcc-trust-client");
  const update = await import("@/lib/auth/session-update");
  const boundary = await import("@/lib/auth/session-boundary");
  const lock = await import("@/lib/auth/session-lock");
  const { revokeTokenForSessionEnd } = await import("@/lib/auth/revoke-token");
  boundary.registerSessionTeardown({
    purgeArrivalStorage: () => "cleared",
    invalidateQueryCache: () => undefined,
    purgeQueryCache: () => undefined,
    purgeViewerStorage: () => "cleared",
    revokePush: async () => "not-subscribed",
    revokeToken: revokeTokenForSessionEnd,
    signOut: async (callbackUrl) => world.signOut(callbackUrl),
  });
  return {
    read: () => client.bccFetchAsClient<{ as: unknown }>("me/thing"),
    search: () => client.bccSearchFetchAsClient<unknown>("search/thing"),
    trust: () => trust.bccTrustFetch<unknown>("/thing"),
    boundary,
    update,
    lock,
  };
}

/** Let everything that does not wait for a clock finish. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 30; i += 1) await vi.advanceTimersByTimeAsync(0);
};

/** Signed in as `member` with a token made `age` ago. */
function signedInFor(age: number, member = 1): string {
  const token = makeToken(member, START - age);
  world.signIn(member, token);
  return token;
}

const cookieToken = (): unknown => world.cookie?.bccToken;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: START });
  window.localStorage.clear();
  world = new SignInWorld();
  env.session = () => world.session();
  vi.stubGlobal("fetch", world.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("while the token still works", () => {
  it("a token of a few hours is used and left alone", async () => {
    const token = signedInFor(5 * HOUR);
    const tab = await openTab();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    await settle();
    expect(world.sent).toEqual([token]);
    expect(world.renewedWith).toEqual([]);
  });

  it("a token of two days is used at once and renewed behind it", async () => {
    const token = signedInFor(2 * DAY);
    const tab = await openTab();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    await settle();
    expect(world.sent).toEqual([token]);
    expect(world.renewedWith).toEqual([token]);
    expect(cookieToken()).not.toBe(token);
    // Rounded to whole seconds in the token.
    expect(world.cookie?.bccTokenExpiresAt).toBe(START + 7 * DAY);

    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.sent[1]).toBe(cookieToken());
    expect(world.renewedWith).toHaveLength(1);
  });

  it("a member who comes once a week never meets the end", async () => {
    signedInFor(0);
    for (let week = 1; week <= 6; week += 1) {
      vi.setSystemTime(START + week * 7 * DAY - HOUR * week);
      const tab = await openTab();
      await expect(tab.read()).resolves.toEqual({ as: 1 });
      await settle();
    }
    expect(world.landings).toEqual([]);
    expect(world.renewedWith).toHaveLength(6);
  });

  it("no answer to the renewal changes nothing for the member", async () => {
    const token = signedInFor(2 * DAY);
    world.renewalAnswers = [() => Promise.reject(new TypeError("offline"))];
    const tab = await openTab();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    await settle();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.sent).toEqual([token, token]);
    expect(world.landings).toEqual([]);
  });
});

describe("in the day after its end", () => {
  it("one renewal, then the call with the new token", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.renewedWith).toEqual([old]);
    expect(world.sent).toEqual([cookieToken()]);
    expect(world.sent).not.toContain(old);
    expect(world.landings).toEqual([]);
  });

  it.each(["search", "trust"] as const)("the %s client does the same", async (which) => {
    const old = signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    await tab[which]();
    expect(world.renewedWith).toEqual([old]);
    expect(world.sent).toEqual([cookieToken()]);
  });

  it("nine calls at once share one renewal", async () => {
    signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    const answers = await Promise.all(Array.from({ length: 9 }, () => tab.read()));
    expect(answers.every((a) => a.as === 1)).toBe(true);
    expect(world.renewedWith).toHaveLength(1);
  });

  it.each(["read", "trust"] as const)("a call refused with the new token too is not renewed twice (%s)", async (which) => {
    signedInFor(7 * DAY + HOUR);
    world.refuseAll = true;
    const tab = await openTab();
    await expect(tab[which]()).rejects.toMatchObject({ status: 401 });
    await settle();
    expect(world.renewedWith).toHaveLength(1);
    expect(world.landings).toEqual([]);
  });

  it("two tabs share one renewal: the second takes over the new token", async () => {
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { locks: sharedLocks() }));
    signedInFor(7 * DAY + HOUR);
    const [one, two] = [await openTab(), await openTab()];
    await expect(Promise.all([one.read(), two.read()])).resolves.toEqual([{ as: 1 }, { as: 1 }]);
    expect(world.renewedWith).toHaveLength(1);
    expect(new Set(world.sent)).toEqual(new Set([cookieToken()]));
  });
});

describe("nine refused calls at once", () => {
  it("share one renewal and are all sent again", async () => {
    const token = signedInFor(HOUR);
    world.refusedTokens.add(token);
    const tab = await openTab();
    await Promise.all(Array.from({ length: 9 }, () => tab.read()));
    expect(world.renewedWith).toEqual([token]);
    expect(world.landings).toEqual([]);
  });
});

describe("no answer from the server after the end", () => {
  const nothing: [string, () => Response | Promise<Response>][] = [
    ["offline", () => Promise.reject(new TypeError("offline"))],
    ["429", () => new Response("{}", { status: 429 })],
    ["500", () => new Response("{}", { status: 500 })],
    ["503", () => new Response("{}", { status: 503 })],
    ["an unreadable page", () => new Response("<html>", { status: 200 })],
    ["a 403 from something in between", () => new Response("no", { status: 403 })],
  ];

  it.each(nothing)("%s: not signed out, and nothing goes out as a guest's", async (_n, answer) => {
    const old = signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = [answer];
    const tab = await openTab();
    await expect(tab.read()).rejects.toMatchObject({ code: "bcc_unavailable", status: 503 });
    await expect(tab.search()).rejects.toMatchObject({ status: 503 });
    await expect(tab.trust()).rejects.toMatchObject({ status: 503 });
    expect(world.sent).toEqual([]);
    expect(world.renewedWith).toEqual([old]);
    expect(world.landings).toEqual([]);
    expect(cookieToken()).toBe(old);
  });

  it("nine calls at once ask only once", async () => {
    signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = Array.from({ length: 9 }, () => () => new Response("{}", { status: 500 }));
    const tab = await openTab();
    await Promise.allSettled(Array.from({ length: 9 }, () => tab.read()));
    expect(world.renewedWith).toHaveLength(1);
  });

  it("tries again by itself after 10, 30 and 60 seconds", async () => {
    signedInFor(7 * DAY + HOUR);
    const down = (): Response => new Response("{}", { status: 500 });
    world.renewalAnswers = [down, down, down];
    const tab = await openTab();
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    const tries: number[] = [];
    for (const wait of [9_999, 1, 29_999, 1, 59_999, 1]) {
      await vi.advanceTimersByTimeAsync(wait);
      await settle();
      tries.push(world.renewedWith.length);
    }
    expect(tries).toEqual([1, 2, 2, 3, 3, 4]);
    await expect(tab.read()).resolves.toEqual({ as: 1 });
  });

  it("after 'too many' it waits a full minute", async () => {
    signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = [() => new Response("{}", { status: 429 })];
    const tab = await openTab();
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    await vi.advanceTimersByTimeAsync(59_000);
    await settle();
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    expect(world.renewedWith).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_000);
    await settle();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.renewedWith).toHaveLength(2);
  });

  it("an answer lost after the old token was retired: the next try still works", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = [
      async () => {
        await world.serverRenews(old);
        throw new TypeError("connection lost");
      },
    ];
    const tab = await openTab();
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    expect(world.retired.has(old)).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.landings).toEqual([]);
  });

  it("a long run without answers ends with the notice, not silently", async () => {
    signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    for (let hour = 0; hour < 24; hour += 6) {
      world.renewalAnswers = Array.from({ length: 9 }, () => () => new Response("{}", { status: 500 }));
      vi.setSystemTime(START + hour * HOUR);
      await expect(tab.read()).rejects.toMatchObject({ status: hour < 23 ? 503 : 401 });
    }
    expect(world.landings).toEqual([]);
    vi.setSystemTime(START + 23 * HOUR);
    await expect(tab.read()).rejects.toMatchObject({ status: 401 });
    await settle();
    expect(world.landings).toHaveLength(1);
    expect(world.landings[0]).toContain("signed-out");
    expect(world.sent).toEqual([]);
  });
});

describe("over", () => {
  it.each([
    ["more than a day after the end", () => void signedInFor(8 * DAY + HOUR)],
    [
      "a cookie whose token is gone already",
      () => {
        signedInFor(9 * DAY);
        world.cookie = { ...world.cookie, bccToken: "" };
      },
    ],
  ])("%s: ended once, with the notice, and nothing is sent", async (_n, arrange) => {
    arrange();
    const tab = await openTab();
    const calls = await Promise.allSettled([tab.read(), tab.search(), tab.trust(), tab.read()]);
    expect(calls.every((c) => c.status === "rejected")).toBe(true);
    await settle();
    expect(world.landings).toHaveLength(1);
    expect(world.landings[0]).toContain("signed-out");
    expect(world.sent).toEqual([]);
    expect(world.renewedWith).toEqual([]);
  });

  it.each([
    ["refused", 401, "bcc_unauthorized", "signed-out"],
    ["no token without signing in again", 409, "bcc_invalid_state", "signed-out"],
    ["suspended", 403, "bcc_forbidden", "standing"],
  ])("%s: the session ends with the right notice", async (_n, status, code, notice) => {
    signedInFor(7 * DAY + HOUR);
    world.renewalAnswers = [
      () => new Response(JSON.stringify({ error: { code } }), { status }),
    ];
    const tab = await openTab();
    await expect(tab.read()).rejects.toMatchObject({ status: 401 });
    await settle();
    expect(world.landings).toHaveLength(1);
    expect(world.landings[0]).toContain(notice);
    expect(world.sent).toEqual([]);
  });

  it("refused, but another tab has renewed meanwhile: carry on with its token", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    const theirs = makeToken(1, START);
    world.renewalAnswers = [
      () => {
        world.signIn(1, theirs);
        return new Response(JSON.stringify({ error: { code: "bcc_unauthorized" } }), { status: 401 });
      },
    ];
    const tab = await openTab();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.renewedWith).toEqual([old]);
    expect(world.sent).toEqual([theirs]);
    expect(world.landings).toEqual([]);
  });
});

describe("somebody else writes the session", () => {
  it("a sign-out during the renewal wins, and both tokens are off", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    world.duringRenewal = async () => {
      await tab.boundary.endSession("user");
    };
    await expect(tab.read()).rejects.toThrow();
    await settle();
    expect(world.cookie).toBeNull();
    expect(world.writes).toBe(0);
    expect(world.sent).toEqual([]);
    expect(world.off.has(old)).toBe(true);
    expect(world.off.size).toBe(2);
  });

  it("a member who has just left: nothing is renewed for them", async () => {
    signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    let reads = 0;
    env.session = () => {
      reads += 1;
      if (reads === 2) tab.boundary.purgeViewerState();
      return world.session();
    };
    await expect(tab.read()).rejects.toThrow();
    expect(world.renewedWith).toEqual([]);
  });

  it("a member who leaves while the session is read: nothing is sent for them", async () => {
    signedInFor(HOUR);
    const tab = await openTab();
    env.session = () => {
      tab.boundary.purgeViewerState();
      return world.session();
    };
    await expect(tab.read()).rejects.toThrow();
    expect(world.sent).toEqual([]);
  });

  it("somebody else signs in while the new token cannot be saved: it is given up", async () => {
    signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    const theirs = makeToken(2, START);
    world.failWrites = 2;
    vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
      const answer = await world.fetch(input, init);
      if (world.writes === 2 && world.cookie?.id === "1") world.signIn(2, theirs);
      return answer;
    });
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    expect(world.sent).toEqual([]);
    expect(world.off.size).toBe(1);
    expect(cookieToken()).toBe(theirs);
  });

  it("somebody holds the session for more than 10 seconds: no renewal, no sign-out", async () => {
    signedInFor(7 * DAY + HOUR);
    const tab = await openTab();
    await tab.lock.acquireSessionLock(100);
    const call = tab.read();
    const refused = expect(call).rejects.toMatchObject({ status: 503 });
    await vi.advanceTimersByTimeAsync(10_000);
    await refused;
    expect(world.renewedWith).toEqual([]);
    expect(world.landings).toEqual([]);
  });

  it("a new password's token waits for the other writer, but not for ever", async () => {
    signedInFor(HOUR);
    const tab = await openTab();
    await tab.lock.acquireSessionLock(100);
    const token = makeToken(1, START, 1);
    const saved = tab.update.updateSessionBearer({ token, expiresIn: 7 * 24 * 3600 });
    await vi.advanceTimersByTimeAsync(2_999);
    expect(world.writes).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    await expect(saved).resolves.toBe(true);
    expect(cookieToken()).toBe(token);
  });

  it.each([
    ["before it was saved", 0],
    ["while it was being saved", 1],
  ])("a sign-out in another tab, %s: a new password's token is given up", async (_n, writes) => {
    signedInFor(HOUR);
    const tab = await openTab();
    const release = await tab.lock.acquireSessionLock(100);
    const token = makeToken(1, START, 1);
    vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
      if (writes === 1 && init?.method === "POST" && String(input).includes("/api/auth/session")) {
        tab.lock.noteSignOutStarted();
      }
      return world.fetch(input, init);
    });
    const saved = tab.update.updateSessionBearer({ token, expiresIn: 7 * 24 * 3600 });
    if (writes === 0) tab.lock.noteSignOutStarted();
    release?.();
    await expect(saved).resolves.toBe(false);
    expect(world.writes).toBe(writes);
    expect(world.off.has(token)).toBe(true);
  });

  it("a sign-out that begins while a renewal reads the session: nothing is saved", async () => {
    const old = signedInFor(2 * DAY);
    const tab = await openTab();
    let reads = 0;
    env.session = async () => {
      reads += 1;
      if (reads === 2) {
        // Under the lock, before the renewal is sent.
        tab.lock.noteSignOutStarted();
        await new Promise((done) => setTimeout(done, 50));
      }
      return world.session();
    };
    await tab.read();
    await vi.advanceTimersByTimeAsync(100);
    await settle();
    expect(reads).toBeGreaterThan(1);
    expect(world.writes).toBe(0);
    expect(cookieToken()).toBe(old);
    // The one it was given is switched off.
    expect(world.off.size).toBe(world.renewedWith.length);
  });

  it("the session holds another ended token by now: the next call renews that one", async () => {
    signedInFor(7 * DAY + 2 * HOUR);
    const tab = await openTab();
    const other = makeToken(1, START - 7 * DAY - HOUR);
    let reads = 0;
    env.session = () => {
      reads += 1;
      if (reads === 2) world.signIn(1, other);
      return world.session();
    };
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    expect(world.sent).toEqual([]);
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.renewedWith).toEqual([other]);
  });

  it("another member's sign-in is never replaced, ended or used", async () => {
    signedInFor(7 * DAY + HOUR, 1);
    const tab = await openTab();
    const theirs = makeToken(2, START);
    let reads = 0;
    env.session = () => {
      reads += 1;
      if (reads === 2) world.signIn(2, theirs);
      return world.session();
    };
    await expect(tab.read()).rejects.toMatchObject({ status: 503 });
    expect(world.renewedWith).toEqual([]);
    expect(world.sent).toEqual([]);
    expect(cookieToken()).toBe(theirs);
    expect(world.landings).toEqual([]);
  });

  it("a password changed during the renewal: its token stays", async () => {
    signedInFor(2 * DAY);
    const tab = await openTab();
    let password: Promise<boolean> | null = null;
    let fromPassword = "";
    world.duringRenewal = () => {
      world.versions.set(1, 1);
      fromPassword = makeToken(1, START, 1);
      password = tab.update.updateSessionBearer({ token: fromPassword, expiresIn: 7 * 24 * 3600 });
    };
    await tab.read();
    await settle();
    await expect(password).resolves.toBe(true);
    expect(cookieToken()).toBe(fromPassword);
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(world.landings).toEqual([]);
  });

  it("a new token that could not be saved is used, and saved with the next call", async () => {
    const old = signedInFor(7 * DAY + HOUR);
    world.failWrites = 2;
    const tab = await openTab();
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    expect(cookieToken()).toBe(old);
    // Longer than the old token works beside the new one.
    vi.setSystemTime(START + 10 * 60_000);
    await expect(tab.read()).resolves.toEqual({ as: 1 });
    await settle();
    expect(world.renewedWith).toEqual([old]);
    expect(world.sent[0]).toBe(world.sent[1]);
    expect(cookieToken()).toBe(world.sent[0]);
  });
});

it("a new token that could not be saved, and that the server then refuses: the sign-in ends", async () => {
  signedInFor(2 * DAY);
  world.failWrites = 1_000;
  const tab = await openTab();
  await tab.read();
  await settle();
  await expect(tab.read()).resolves.toEqual({ as: 1 });
  await settle();
  // Another device changed the password. The old one is retired by now too.
  world.versions.set(1, 1);
  vi.setSystemTime(START + 200_000);
  await expect(tab.read()).rejects.toMatchObject({ status: 401 });
  await settle();
  expect(world.landings).toHaveLength(1);
  expect(world.landings[0]).toContain("signed-out");
});

describe("a browser with a wrong clock", () => {
  it.each([10, -10])("%i days off changes nothing", async (days) => {
    const token = signedInFor(5 * HOUR);
    env.session = async () => {
      const here = Date.now();
      vi.setSystemTime(START);
      const session = await world.session();
      vi.setSystemTime(here);
      return session;
    };
    const tab = await openTab();
    vi.setSystemTime(START + days * DAY);
    await tab.read().catch(() => undefined);
    expect(world.sent[0]).toBe(token);
    expect(world.landings).toEqual([]);
  });
});
