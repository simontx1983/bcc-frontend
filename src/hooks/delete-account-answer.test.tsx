/**
 * The server ends the account's sign-ins before it answers the deletion.
 * Another request of the page can be refused in between and start the
 * sign-out. The deletion's own answer must still count, or the member reads
 * that their session ended and is asked to sign in again.
 *
 * Real requests, real renewal, real sign-out; only the network and next-auth
 * are faked.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const next = vi.hoisted(() => ({ session: null as unknown, signOut: vi.fn() }));
vi.mock("@/lib/env", () => ({ clientEnv: { BCC_API_URL: "https://wp.example" }, serverEnv: {} }));
vi.mock("@/lib/analytics/analytics-id", () => ({ analyticsIdFor: () => null }));
vi.mock("next-auth/react", () => ({ getSession: async () => next.session, signOut: next.signOut }));

import { useDeleteAccount } from "@/hooks/useAccount";
import { bccFetchAsClient } from "@/lib/api/client";
import { __resetPendingBearerForTests } from "@/lib/auth/current-bearer";
import {
  __resetSessionBoundaryForTests,
  endSession,
  pendingAuthNotice,
  registerSessionTeardown,
} from "@/lib/auth/session-boundary";
import { __resetSignInRenewalForTests } from "@/lib/auth/sign-in-renewal";
import { sessionFromCookie } from "@/test-support/real-session";

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const refused = () => json({ error: { code: "bcc_unauthorized", message: "x", status: 401 }, _meta: {} }, 401);

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

let answer: ReturnType<typeof deferred<Response>>;
/** The sign-out's first step, held open so the deletion can answer during it. */
let push: ReturnType<typeof deferred<"not-subscribed">>;
let sent: { url: string; method: string; auth: string | null; body: unknown }[];

beforeEach(() => {
  __resetSessionBoundaryForTests();
  __resetPendingBearerForTests();
  __resetSignInRenewalForTests();
  next.session = sessionFromCookie({
    id: "7",
    handle: "ada",
    inGoodStanding: true,
    bccToken: "live-token",
    bccTokenExpiresAt: Date.now() + 6 * 24 * 60 * 60 * 1000,
  });
  next.signOut.mockReset().mockResolvedValue(undefined);
  answer = deferred();
  push = deferred();
  sent = [];
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "DELETE") {
      sent.push({ url, method, auth: new Headers(init?.headers).get("Authorization"), body: JSON.parse(String(init?.body)) });
      return answer.promise;
    }
    if (url.includes("/api/auth/")) return json({}, 200);
    return refused();
  });
  registerSessionTeardown({
    purgeArrivalStorage: () => "cleared",
    invalidateQueryCache: () => undefined,
    purgeQueryCache: () => undefined,
    purgeViewerStorage: () => "cleared",
    revokePush: () => push.promise,
    signOut: next.signOut,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  __resetSessionBoundaryForTests();
});

function deletion() {
  const client = new QueryClient();
  const said = { onSuccess: vi.fn(() => void endSession("user")), onError: vi.fn() };
  const { result } = renderHook(() => useDeleteAccount(said), {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  act(() => result.current.mutate({ current_password: "hunter2hunter2", confirm: "DELETE" }));
  return said;
}

it("another request refused before the answer: the sign-out still says goodbye", async () => {
  const said = deletion();
  await waitFor(() => expect(sent).toHaveLength(1));
  await expect(bccFetchAsClient("me/badges")).rejects.toMatchObject({ status: 401 });
  // The sign-out has begun, and nothing is said yet: the server hasn't answered.
  expect(pendingAuthNotice()).toBeNull();

  await act(async () => answer.resolve(json({ data: { deleted: true, logout_url: "https://wp.example/" }, _meta: {} }, 200)));
  await waitFor(() => expect(said.onSuccess).toHaveBeenCalledOnce());
  expect(said.onError).not.toHaveBeenCalled();

  await act(async () => push.resolve("not-subscribed"));
  await waitFor(() => expect(next.signOut).toHaveBeenCalledExactlyOnceWith("/?authNotice=account-deleted"));
});

it("a deletion refused while the sign-in ends says the general sentence, not goodbye", async () => {
  const said = deletion();
  await waitFor(() => expect(sent).toHaveLength(1));
  await expect(bccFetchAsClient("me/badges")).rejects.toMatchObject({ status: 401 });

  await act(async () => answer.resolve(refused()));
  await waitFor(() => expect(said.onError).toHaveBeenCalledOnce());
  await act(async () => push.resolve("not-subscribed"));
  await waitFor(() => expect(next.signOut).toHaveBeenCalledExactlyOnceWith("/?authNotice=signed-out"));
  expect(sent).toHaveLength(1);
});

it("is sent once, with the member's sign-in and what they confirmed", async () => {
  const said = deletion();
  await act(async () => answer.resolve(json({ data: { deleted: true, logout_url: "https://wp.example/" }, _meta: {} }, 200)));
  await waitFor(() => expect(said.onSuccess).toHaveBeenCalledOnce());
  expect(sent).toEqual([
    {
      url: "https://wp.example/wp-json/bcc/v1/me/account",
      method: "DELETE",
      auth: "Bearer live-token",
      body: { current_password: "hunter2hunter2", confirm: "DELETE" },
    },
  ]);
  push.resolve("not-subscribed");
});
