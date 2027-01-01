/**
 * `terms_pending` reaches the session only as `true`, and only from the
 * server: at each way to sign in, and on a re-read the page may ask for but
 * never answer. Absent means nothing to ask, so a re-read without it clears.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret", ANALYTICS_ID_SECRET: null },
}));

const { authOptions } = await import("@/lib/auth");

type Cb = (a: Record<string, unknown>) => Promise<Record<string, unknown>>;
type Authorize = (credentials: Record<string, string>) => Promise<Record<string, unknown>>;
const jwt = authOptions.callbacks?.jwt as unknown as Cb;
const session = authOptions.callbacks?.session as unknown as Cb;
const authorize = (id: string): Authorize =>
  (authOptions.providers.find((p) => (p as unknown as { options?: { id?: string } }).options?.id === id) as unknown as {
    options: { authorize: Authorize };
  }).options.authorize;

const fetchMock = vi.fn();
const reply = (data: Record<string, unknown>) =>
  new Response(JSON.stringify({ data, _meta: { version: "v1" } }), { status: 200 });
const ANSWER = { user_id: 7, handle: "welder", in_good_standing: true, expires_at: Math.floor(Date.now() / 1000) + 3600 };
const TOKEN = { user_id: 7, handle: "welder", token: "tok", expires_in: 3600, token_type: "Bearer", in_good_standing: true };
const SESSION_TOKEN = { id: "7", handle: "welder", bccToken: "tok", bccTokenExpiresAt: Date.now() + 3_600_000 };

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const projected = async (token: Record<string, unknown>) =>
  (await session({ session: { user: {}, expires: "" }, token }))["user"] as Record<string, unknown>;

describe("signing in", () => {
  const ways: [string, (flag: unknown) => Promise<Record<string, unknown>>][] = [
    ["a verified token", async (flag) => {
      fetchMock.mockResolvedValue(reply({ ...ANSWER, terms_pending: flag }));
      return jwt({ token: {}, user: await authorize("bcc-verified")({ token: "tok" }) });
    }],
    ["a wallet", async (flag) => {
      fetchMock.mockResolvedValue(reply({ ...TOKEN, terms_pending: flag }));
      return jwt({ token: {}, user: await authorize("wallet")({ wallet_address: "a", signature: "s", extra: "" }) });
    }],
    ["Google, X or GitHub", async (flag) => {
      fetchMock.mockResolvedValue(reply({ ...TOKEN, terms_pending: flag }));
      const back = {
        user: { id: "x", email: null, name: "W" },
        account: { type: "oauth", provider: "google", providerAccountId: "g-1" },
        profile: {},
      };
      await (authOptions.callbacks?.signIn as unknown as Cb)(back);
      return jwt({ token: {}, ...back });
    }],
  ];

  it.each(ways)("%s: true reaches the session, anything else stays absent", async (_way, signIn) => {
    expect((await projected(await signIn(true)))["termsPending"]).toBe(true);
    for (const flag of [undefined, false, "true", 1]) {
      expect("termsPending" in (await projected(await signIn(flag)))).toBe(false);
    }
  });
});

describe("the re-read", () => {
  const update = (token: Record<string, unknown>, body: Record<string, unknown>) =>
    jwt({ token: { ...token }, trigger: "update", session: body });

  it("the page can't set or clear it", async () => {
    expect("termsPending" in (await update(SESSION_TOKEN, { termsPending: true }))).toBe(false);
    expect((await update({ ...SESSION_TOKEN, termsPending: true }, { termsPending: false }))["termsPending"]).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("the server's answer sets it, and clears it once it is left out", async () => {
    fetchMock.mockResolvedValueOnce(reply({ ...ANSWER, terms_pending: true }));
    const open = await update(SESSION_TOKEN, { refreshStanding: true });
    expect(open["termsPending"]).toBe(true);
    fetchMock.mockResolvedValueOnce(reply(ANSWER));
    expect("termsPending" in (await update(open, { refreshStanding: true }))).toBe(false);
  });

  it.each([
    ["a failed read", () => fetchMock.mockRejectedValue(new Error("offline"))],
    ["another member's answer", () => fetchMock.mockResolvedValue(reply({ ...ANSWER, user_id: 8 }))],
  ])("%s changes nothing", async (_what, given) => {
    given();
    expect((await update({ ...SESSION_TOKEN, termsPending: true }, { refreshStanding: true }))["termsPending"]).toBe(true);
  });
});
