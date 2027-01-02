/**
 * A wallet sign-in signs a text that belongs to its own request. Its code
 * travels in request bodies only, and a server that doesn't have such texts
 * yet is asked the older way.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  clientEnv: { BCC_API_URL: "https://wp.example" },
  serverEnv: { BCC_OAUTH_BRIDGE_SECRET: "test-secret", ANALYTICS_ID_SECRET: null },
}));
vi.mock("next-auth/react", () => ({ getSession: async () => null, signOut: async () => undefined }));

const { getPublicWalletNonce } = await import("@/lib/api/auth-endpoints");
const { authOptions } = await import("@/lib/auth");

const ASK = { chain_slug: "cosmos", wallet_address: "cosmos1abc" };
const TEXT = { ...ASK, nonce: "the-code", message: "Sign this", chain_id: 1, expires_at: "" };

const fetchMock = vi.fn();
const ok = (data: unknown) => new Response(JSON.stringify({ data, _meta: { version: "v1" } }), { status: 200 });
const refused = (code: string, status: number) =>
  new Response(JSON.stringify({ error: { code, message: "raw", status }, _meta: { version: "v1" } }), { status });
const call = (i: number) => {
  const [url, init] = fetchMock.mock.calls[i] as [string, RequestInit];
  return { url: String(url), method: init.method, body: init.body };
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("asking for the text", () => {
  it("asks for one of its own, with the address in the body", async () => {
    fetchMock.mockResolvedValue(ok(TEXT));

    expect(await getPublicWalletNonce(ASK)).toEqual({ message: "Sign this", nonce: "the-code" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(call(0)).toMatchObject({ method: "POST", body: JSON.stringify(ASK) });
    expect(call(0).url).toMatch(/\/auth\/wallet-nonce$/);
  });

  it("a server without the POST is asked with the GET, and no code is kept", async () => {
    fetchMock.mockResolvedValueOnce(refused("rest_no_route", 404)).mockResolvedValueOnce(ok(TEXT));

    expect(await getPublicWalletNonce(ASK)).toEqual({ message: "Sign this", nonce: null });
    expect(call(1)).toMatchObject({ method: "GET" });
    expect(call(1).url).toMatch(/\/auth\/wallet-nonce\?chain_slug=cosmos&wallet_address=cosmos1abc&_t=\d+$/);
  });

  it.each([["bcc_rate_limited", 429], ["bcc_unavailable", 503], ["bcc_invalid_request", 400]])(
    "%s is the answer: no second way is tried",
    async (code, status) => {
      fetchMock.mockResolvedValue(refused(code, status));

      await expect(getPublicWalletNonce(ASK)).rejects.toMatchObject({ code, status });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("no answer at all: no second way either", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(getPublicWalletNonce(ASK)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("the wallet sign-in hands the code on", () => {
  const signIn = (credentials: Record<string, string>) => {
    const provider = authOptions.providers.find(
      (p) => (p as unknown as { options?: { id?: string } }).options?.id === "wallet",
    ) as unknown as { options: { authorize: (c: Record<string, string>) => Promise<unknown> } };
    return provider.options.authorize({ wallet_address: "cosmos1abc", signature: "sig", extra: "", ...credentials });
  };
  const sent = async (credentials: Record<string, string>) => {
    fetchMock.mockResolvedValue(
      ok({ user_id: 7, handle: "welder", token: "tok", expires_in: 3600, token_type: "Bearer", in_good_standing: true }),
    );
    await signIn(credentials);
    expect(call(0).url).toMatch(/\/auth\/wallet-login$/);
    return JSON.parse(String(call(0).body)) as Record<string, unknown>;
  };

  it("in the body", async () => {
    expect(await sent({ nonce: "the-code" })).toEqual({ wallet_address: "cosmos1abc", signature: "sig", nonce: "the-code", extra: {} });
  });

  it("an empty one stays empty, so the server refuses it", async () => {
    expect(await sent({ nonce: "" })).toHaveProperty("nonce", "");
  });

  it("none sent: none passed on", async () => {
    expect(await sent({})).not.toHaveProperty("nonce");
  });
});
