/** How a sign-in stands at each age, and where it leaves the member at its end. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: {},
}));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));
vi.mock("next-auth/react", () => ({ getSession: vi.fn() }));

import { readBearerTimes } from "@/lib/auth/bearer-claims";
import { landingAfterSignInEnded } from "@/lib/auth/sign-in-renewal";
import { STATIC_PATHS } from "@/lib/seo/public-index";
import { readSession } from "@/test-support/real-session";
import { DAY, HOUR, makeToken } from "@/test-support/sign-in-world";

const NOW = Date.UTC(2027, 0, 10, 12);
beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the session says how the sign-in stands", () => {
  it.each([
    [0, "live", true, false],
    [DAY - 1_000, "live", true, false],
    [DAY, "renew-soon", true, false],
    [7 * DAY - 1_000, "renew-soon", true, false],
    [7 * DAY, "renew-now", false, true],
    [8 * DAY - 1_000, "renew-now", false, true],
    [8 * DAY, "over", false, false],
  ] as const)("made %i ms ago: %s", async (age, standing, usable, renewable) => {
    const token = makeToken(1, NOW - age);
    const { session, cookie } = await readSession({ id: "1", bccToken: token, bccTokenExpiresAt: 1 });
    expect(session.bccSignIn).toBe(standing);
    expect(session.bccToken).toBe(usable ? token : "");
    expect(session.bccEndedToken).toBe(renewable ? token : undefined);
    expect(cookie.bccToken).toBe(standing === "over" ? "" : token);
  });

  it("a short life is renewed at half of it", async () => {
    const at = async (age: number) =>
      (await readSession({ id: "1", bccToken: makeToken(1, NOW - age, 0, 10 * HOUR) })).session
        .bccSignIn;
    await expect(at(4 * HOUR)).resolves.toBe("live");
    await expect(at(5 * HOUR)).resolves.toBe("renew-soon");
  });

  it.each([
    ["the stored end, when the token can't be read", NOW + 3 * DAY, "live"],
    ["the stored end, long past", NOW - 2 * DAY, "over"],
    ["neither: over, never usable", undefined, "over"],
  ])("falls back on %s", async (_n, end, standing) => {
    const { session } = await readSession({
      id: "1",
      bccToken: "unreadable",
      ...(end === undefined ? {} : { bccTokenExpiresAt: end }),
    });
    expect(session.bccSignIn).toBe(standing);
  });

  it.each([
    ["later", NOW - 7 * DAY - HOUR, NOW + 5 * DAY, "renew-now"],
    ["earlier", NOW - HOUR, NOW - 2 * DAY, "live"],
  ] as const)("a stored end %s than the token's own doesn't count", async (_n, made, end, standing) => {
    const { session } = await readSession({
      id: "1",
      bccToken: makeToken(1, made),
      bccTokenExpiresAt: end,
    });
    expect(session.bccSignIn).toBe(standing);
  });

  it("an update keeps the token's own end, not the browser's reckoning", async () => {
    const { cookie } = await readSession(
      { id: "1", bccToken: makeToken(1, NOW - 2 * DAY), bccTokenExpiresAt: NOW + 5 * DAY },
      { bccToken: makeToken(1, NOW), bccTokenExpiresAt: NOW + 300 * DAY },
    );
    expect(cookie.bccTokenExpiresAt).toBe(NOW + 7 * DAY);
  });

  it("an ended token is not used to read the member's standing or handle", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    const ended = makeToken(1, NOW - 7 * DAY - HOUR);
    await readSession({ id: "1", bccToken: ended }, { refreshStanding: true, refreshHandle: true });
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("reading a token's times", () => {
  const forged = (claims: unknown) =>
    `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
  it.each([
    ["nothing", ""],
    ["no token at all", undefined],
    ["not a token", "abc"],
    ["no times", forged({})],
    ["an end before its start", forged({ iat: 20, exp: 10 })],
    ["text for a number", forged({ iat: "1", exp: 10 })],
    ["null", forged(null)],
  ])("%s: unreadable", (_n, token) => {
    expect(readBearerTimes(token)).toBeNull();
  });
});

describe("where a member lands when the sign-in is over", () => {
  it.each([
    ["/communities", "?sort=new", "/communities?sort=new"],
    ["/u/someone", "", "/u/someone"],
    ["/v/a-validator", "?tab=reviews", "/v/a-validator?tab=reviews"],
    ["/", "", "/"],
    ["/settings/privacy", "", "/"],
    ["/communities/new", "", "/"],
    ["/u/me", "", "/"],
    ["/u/someone/about/edit", "", "/"],
    ["/messages/3", "?x=1", "/"],
    ["/terms", "", "/terms"],
    ["/onboarding", "", "/"],
    ["/reset-password", "?key=k", null],
    ["/login/two-factor", "", null],
  ])("%s%s → %s", (path, search, landing) => {
    expect(landingAfterSignInEnded(path, search)).toBe(landing);
  });

  it("every fixed public page is one a member can stay on", () => {
    expect(STATIC_PATHS).toContain("/members/mentors");
    expect(STATIC_PATHS.filter((path) => landingAfterSignInEnded(path, "") !== path)).toEqual([]);
  });
});
