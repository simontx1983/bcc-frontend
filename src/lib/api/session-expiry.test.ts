/**
 * Which 401s end a session, and which must not.
 *
 * The defect this pins: `tryRefresh` used to `return null` on ANY
 * non-ok response, so a 429, a 500, an offline blip and a definitive
 * "token cannot be refreshed" were indistinguishable — and every one of
 * them signed the viewer out. A flaky network looked like a logout.
 *
 * The real codes from POST /auth/refresh (SessionController.php:154-192):
 *   401 bcc_unauthorized  "Token cannot be refreshed."
 *   403 bcc_forbidden     "Account is not in good standing."
 *   429 bcc_rate_limited  "Too many refresh attempts."
 *
 * Also pinned: a protected request is never retried with a token the
 * server has already refused.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Same convention as the sibling client tests — lib/env throws on a
// missing NEXT_PUBLIC_BCC_API_URL, which vitest has no reason to supply.
vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));

const getSession = vi.fn();
vi.mock("next-auth/react", () => ({
  getSession: () => getSession(),
  signOut: vi.fn(),
}));

const endSession = vi.fn();
let epoch = 0;
vi.mock("@/lib/auth/session-boundary", () => ({
  endSession: (reason: string, opts?: unknown) => {
    endSession(reason, opts);
    return Promise.resolve({});
  },
  currentViewerEpoch: () => epoch,
  isStaleEpoch: (e: number) => e !== epoch,
}));

import { bccFetchAsClient, StaleViewerError } from "@/lib/api/client";
import { BccApiError } from "@/lib/api/types";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";
import { __resetSignInRenewalForTests } from "@/lib/auth/sign-in-renewal";
import { sessionFromCookie } from "@/test-support/real-session";

const LIVE_TOKEN = "live-token";

/**
 * Both sessions come out of the REAL callbacks in lib/auth. A hand-made one
 * can hold combinations the real code never hands out.
 */
const cookie = (msToEnd: number) => ({
  id: "1",
  handle: "a",
  inGoodStanding: true,
  bccToken: LIVE_TOKEN,
  bccTokenExpiresAt: Date.now() + msToEnd,
});
/** The bearer has just ended; the server would still exchange it. */
const endedSession = () => sessionFromCookie(cookie(-1_000));
/** A bearer with days to go. */
const liveSession = () => sessionFromCookie(cookie(6 * 24 * 60 * 60 * 1000));

/** Bodies keyed by URL fragment, so order of calls doesn't matter. */
function routeFetch(routes: {
  refresh: () => Response | Promise<Response>;
  protectedCall?: (authHeader: string | null) => Response | Promise<Response>;
}) {
  let written: unknown = {};
  return vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = typeof input === "string" ? input : String(input);
    if (url.includes("/auth/refresh")) {
      return routes.refresh();
    }
    if (url.includes("/api/auth/csrf")) {
      return new Response(JSON.stringify({ csrfToken: "c" }), { status: 200 });
    }
    if (url.includes("/api/auth/session")) {
      // A write is echoed, and a read after it finds it.
      if (init?.method === "POST") {
        written = (JSON.parse(String(init.body)) as { data: unknown }).data;
      }
      return new Response(JSON.stringify(written), { status: 200 });
    }
    const headers = new Headers(init?.headers ?? {});
    const auth = headers.get("Authorization");
    if (routes.protectedCall !== undefined) {
      return routes.protectedCall(auth);
    }
    return new Response(JSON.stringify({ data: { ok: true } }), { status: 200 });
  });
}

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const unauthorized = () =>
  json(
    { error: { code: "bcc_unauthorized", message: "Unauthorized", status: 401 } },
    401,
  );

beforeEach(() => {
  epoch = 0;
  endSession.mockClear();
  getSession.mockReset();
  vi.stubGlobal("fetch", vi.fn());
  __resetPendingBearerForTests();
  __resetSignInRenewalForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ─────────────────────────────────────────────────────────────────────
// The taxonomy
// ─────────────────────────────────────────────────────────────────────

describe("a definitive rejection ends the session", () => {
  it("401 from /auth/refresh after a 401 on the call → endSession('expired')", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({ refresh: () => unauthorized(), protectedCall: () => unauthorized() }),
    );

    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).toHaveBeenCalledWith("expired", { notice: "signed-out" });
  });
});

describe("a transient refresh failure RETAINS the session", () => {
  it("429 rate limit does not sign the viewer out", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () =>
          json({ error: { code: "bcc_rate_limited", status: 429 } }, 429),
        protectedCall: () => unauthorized(),
      }),
    );

    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });

  it("500 from the refresh endpoint does not sign the viewer out", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => new Response("boom", { status: 500 }),
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });

  it("a network failure reaching /auth/refresh does not sign the viewer out", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => {
          throw new TypeError("Failed to fetch");
        },
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });

  it("a 200 refresh with an unusable body does not sign the viewer out", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({ data: { nothing: true }, _meta: { version: "v1" } }, 200),
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });
});

describe("a VERIFIED standing refusal ends the session", () => {
  it("403 bcc_forbidden signs the viewer out, carrying an explanatory slug", async () => {
    // The backend refuses to refresh a suspended account precisely so the
    // viewer is pushed through sign-out and re-login, where the suspension
    // is surfaced (SessionController.php:180-182). Honour that, and carry
    // a notice slug so the explanation survives the navigation.
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () =>
          json(
            { error: { code: "bcc_forbidden", message: "Account is not in good standing.", status: 403 } },
            403,
          ),
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).toHaveBeenCalledWith("expired", { notice: "standing" });
  });

  it("does NOT reuse the refused token on the protected request", async () => {
    getSession.mockResolvedValue(await endedSession());
    const seen: (string | null)[] = [];
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({ error: { code: "bcc_forbidden" } }, 403),
        protectedCall: (auth) => {
          seen.push(auth);
          return json({ data: { ok: true }, _meta: { version: "v1" } }, 200);
        },
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toMatchObject({ status: 401 });
    // Not sent at all: without a bearer it would be answered as a guest's.
    expect(seen).toEqual([]);
  });
});

describe("an ARBITRARY 403 is not a session event", () => {
  it("a 403 with a different code retains the session", async () => {
    // A proxy, a WAF, or some future unrelated refusal. Only the verified
    // standing-refusal code may end a session.
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () =>
          json({ error: { code: "bcc_rate_limited", status: 403 } }, 403),
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });

  it("a 403 with no parseable body retains the session", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => new Response("<html>Forbidden</html>", { status: 403 }),
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });

  it("a 403 with an empty JSON object retains the session", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({}, 403),
        protectedCall: () => unauthorized(),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
  });
});

describe("an ANONYMOUS 401 is an endpoint denial, never a session event", () => {
  it("does not refresh and does not sign out", async () => {
    getSession.mockResolvedValue(null);
    const f = routeFetch({
      refresh: () => unauthorized(),
      protectedCall: () => unauthorized(),
    });
    vi.stubGlobal("fetch", f);

    await expect(bccFetchAsClient("me/tours-seen")).rejects.toBeInstanceOf(BccApiError);
    expect(endSession).not.toHaveBeenCalled();
    const refreshCalls = f.mock.calls.filter((c) =>
      String(c[0]).includes("/auth/refresh"),
    );
    expect(refreshCalls).toHaveLength(0);
  });
});

// ─────────────────────────────────────────────────────────────────────
// Never retry with a refused token
// ─────────────────────────────────────────────────────────────────────

describe("a refused token is never reused on a protected request", () => {
  it("renewal of an ended bearer refused → the request is not sent, the session ends", async () => {
    getSession.mockResolvedValue(await endedSession());
    const seen: (string | null)[] = [];
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => unauthorized(),
        protectedCall: (auth) => {
          seen.push(auth);
          return json({ data: { ok: true }, _meta: { version: "v1" } }, 200);
        },
      }),
    );

    await expect(bccFetchAsClient("me/thing")).rejects.toMatchObject({ status: 401 });
    expect(seen).toEqual([]);
    expect(endSession).toHaveBeenCalledWith("expired", { notice: "signed-out" });
  });

  it("renewal of an ended bearer rate-limited → not sent as a guest, and session retained", async () => {
    getSession.mockResolvedValue(await endedSession());
    const seen: (string | null)[] = [];
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({ error: { code: "bcc_rate_limited" } }, 429),
        protectedCall: (auth) => {
          seen.push(auth);
          return json({ data: { ok: true }, _meta: { version: "v1" } }, 200);
        },
      }),
    );

    await expect(bccFetchAsClient("me/thing")).rejects.toMatchObject({
      code: "bcc_unavailable",
      status: 503,
    });
    expect(seen).toEqual([]);
    expect(endSession).not.toHaveBeenCalled();
  });

  it("a successful refresh DOES retry, with the new token", async () => {
    getSession.mockResolvedValue(await liveSession());
    const seen: (string | null)[] = [];
    let call = 0;
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({ data: { token: "fresh", expires_in: 604800 }, _meta: { version: "v1" } }, 200),
        protectedCall: (auth) => {
          seen.push(auth);
          call += 1;
          return call === 1 ? unauthorized() : json({ data: { ok: true }, _meta: { version: "v1" } }, 200);
        },
      }),
    );

    await expect(bccFetchAsClient("me/thing")).resolves.toBeDefined();
    expect(seen).toEqual([`Bearer ${LIVE_TOKEN}`, "Bearer fresh"]);
    expect(endSession).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────
// Late responses
// ─────────────────────────────────────────────────────────────────────

describe("late responses cannot reach the caller", () => {
  it("an authed read that resolves after the boundary throws StaleViewerError", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => unauthorized(),
        protectedCall: () => {
          // The boundary moves while this request is in flight — exactly
          // the viewer-A-payload-arrives-after-sign-out case.
          epoch += 1;
          return json({ data: { secret: "viewer A private" }, _meta: { version: "v1" } }, 200);
        },
      }),
    );

    await expect(bccFetchAsClient("me/private")).rejects.toBeInstanceOf(
      StaleViewerError,
    );
  });

  it("an ANONYMOUS read is not discarded by a boundary move", async () => {
    // Anonymous data belongs to nobody; discarding it would break
    // legitimate public reads that happen to straddle a sign-out.
    getSession.mockResolvedValue(null);
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => unauthorized(),
        protectedCall: () => {
          epoch += 1;
          return json({ data: { public: true }, _meta: { version: "v1" } }, 200);
        },
      }),
    );
    await expect(bccFetchAsClient("cards/public")).resolves.toBeDefined();
  });

  it("an authed read that resolves BEFORE any boundary move is returned", async () => {
    getSession.mockResolvedValue(await liveSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => unauthorized(),
        protectedCall: () => json({ data: { ok: true }, _meta: { version: "v1" } }, 200),
      }),
    );
    await expect(bccFetchAsClient("me/thing")).resolves.toBeDefined();
  });
});

describe("the PRE-EMPTIVE path classifies the same way", () => {
  // These exercise the branch taken when NextAuth already believes the
  // bearer is past expiry, so the refresh happens BEFORE the request. A
  // mutation run found this path untested for the notice slug.
  it("a verified standing refusal ends the session with the standing notice", async () => {
    getSession.mockResolvedValue(await endedSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({ error: { code: "bcc_forbidden" } }, 403),
        protectedCall: () => json({ data: { ok: true }, _meta: { version: "v1" } }, 200),
      }),
    );
    await bccFetchAsClient("me/thing").catch(() => undefined);
    expect(endSession).toHaveBeenCalledWith("expired", { notice: "standing" });
  });

  it("a definitive rejection ends the session with the signed-out notice", async () => {
    getSession.mockResolvedValue(await endedSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => unauthorized(),
        protectedCall: () => json({ data: { ok: true }, _meta: { version: "v1" } }, 200),
      }),
    );
    await bccFetchAsClient("me/thing").catch(() => undefined);
    expect(endSession).toHaveBeenCalledWith("expired", { notice: "signed-out" });
  });

  it("an arbitrary 403 on the pre-emptive path retains the session", async () => {
    getSession.mockResolvedValue(await endedSession());
    vi.stubGlobal(
      "fetch",
      routeFetch({
        refresh: () => json({ error: { code: "bcc_rate_limited" } }, 403),
        protectedCall: () => json({ data: { ok: true }, _meta: { version: "v1" } }, 200),
      }),
    );
    await bccFetchAsClient("me/thing").catch(() => undefined);
    expect(endSession).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────
// One refresh attempt per call, even across the two paths
// ─────────────────────────────────────────────────────────────────────

describe("a call spends at most ONE refresh attempt", () => {
  it("does not ask again with the token the refresh endpoint just refused", async () => {
    // The reactive path fell back to `sessionToken` when the pre-emptive
    // refresh had set effectiveToken to null. That is the token /auth/refresh
    // had already refused, so the same bearer was sent twice to a
    // rate-limited endpoint — able to turn one 429 into two.
    getSession.mockResolvedValue(await endedSession());
    const f = routeFetch({
      refresh: () => json({ error: { code: "bcc_rate_limited" } }, 429),
      protectedCall: () => unauthorized(),
    });
    vi.stubGlobal("fetch", f);

    await bccFetchAsClient("me/thing").catch(() => undefined);

    const refreshCalls = f.mock.calls.filter((c) =>
      String(c[0]).includes("/auth/refresh"),
    );
    expect(refreshCalls).toHaveLength(1);
    // And the session survives a 429, as before.
    expect(endSession).not.toHaveBeenCalled();
  });

  it("still refreshes once on the reactive path when no pre-emptive attempt ran", async () => {
    // Guards the fix from over-reaching: an unexpired bearer that gets a
    // 401 must still get its one attempt.
    getSession.mockResolvedValue(await liveSession());
    const f = routeFetch({
      refresh: () => json({ error: { code: "bcc_rate_limited" } }, 429),
      protectedCall: () => unauthorized(),
    });
    vi.stubGlobal("fetch", f);

    await bccFetchAsClient("me/thing").catch(() => undefined);

    const refreshCalls = f.mock.calls.filter((c) =>
      String(c[0]).includes("/auth/refresh"),
    );
    expect(refreshCalls).toHaveLength(1);
  });
});

describe("one refresh attempt even when the pre-emptive one SUCCEEDED", () => {
  it("does not refresh again after a successful pre-emptive mint", async () => {
    // The earlier flag only guarded the `?? sessionToken` fallback, so a
    // successful pre-emptive refresh left effectiveToken set and this
    // refreshed a second time in the same call. With retry: 1 on queries
    // that is up to four /auth/refresh POSTs for one read.
    getSession.mockResolvedValue(await endedSession());
    let refreshes = 0;
    const f = routeFetch({
      refresh: () => {
        refreshes += 1;
        return json(
          { data: { token: "fresh-token", expires_in: 3600 }, _meta: { version: "v1" } },
          200,
        );
      },
      // The brand-new bearer is refused too.
      protectedCall: () => unauthorized(),
    });
    vi.stubGlobal("fetch", f);

    await bccFetchAsClient("me/thing").catch(() => undefined);

    expect(refreshes).toBe(1);
  });
});
